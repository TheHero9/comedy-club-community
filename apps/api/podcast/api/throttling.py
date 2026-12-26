"""🔒 Rate limiting for write endpoints.

CLAUDE.md § Security: "Rate-limit every write endpoint (ratings, comments, topics,
moments, reports). ~1k users can still spam." Everything written through this API
is user-generated content that ends up rendered publicly, so an unbounded write
path is a spam path.

ONE throttle is attached to the whole `NinjaAPI` in `config/api.py`, which is why
adding a new write endpoint cannot accidentally ship unthrottled.

Design notes:
- 🔑 The bucket key is the ACTOR (`request.auth`, set only by an auth backend), never
  anything the client sent. Two users can never share a bucket.
- 📖 Safe methods are deliberately NOT throttled. This is a content site whose read
  traffic (including crawlers) is the product.
- ⚙️ The rate is re-read from settings on every request instead of being frozen at
  import time, so `API_WRITE_RATE_LIMIT` is a real knob and a test can turn it down
  without rebuilding the router tree.
"""

from __future__ import annotations

import ipaddress
import logging
import math

from django.conf import settings
from ninja.throttling import SimpleRateThrottle

logger = logging.getLogger("podcast")

# GET/HEAD/OPTIONS never mutate anything, and throttling them would penalise the
# public browse pages this site exists to serve.
SAFE_METHODS = frozenset({"GET", "HEAD", "OPTIONS", "TRACE"})

DEFAULT_WRITE_RATE = "60/min"


class WriteThrottle(SimpleRateThrottle):
    """Per-actor limit on unsafe HTTP methods.

    - Authenticated: keyed on the user id behind the verified token.
    - Anonymous: keyed on IP, so an unauthenticated flood is not free either.
    """

    scope = "write"
    # v2: the value is a counter now. Ninja's own format holds a list, and
    # incrementing one of those left over from before a deploy would fail.
    cache_format = "throttle2_%(scope)s_%(ident)s"

    def __init__(self, rate: str | None = None):
        super().__init__(rate=rate or self._configured_rate() or DEFAULT_WRITE_RATE)
        self._explicit_rate = rate

    @staticmethod
    def _configured_rate() -> str | None:
        """The configured rate, or None when limiting is switched off."""
        return getattr(settings, "API_WRITE_RATE_LIMIT", DEFAULT_WRITE_RATE) or None

    def allow_request(self, request) -> bool:
        self.rate = self._explicit_rate or self._configured_rate()
        self.num_requests, self.duration = self.parse_rate(self.rate)
        if self.num_requests is None:
            return True

        try:
            return self._count(request)
        except Exception:
            # ⚠️ Fail OPEN. The counters live in the cache; a Redis outage must not
            # turn the entire site read-only. Logged loudly rather than hidden.
            logger.warning(
                "Rate limiter unavailable, allowing the request through", exc_info=True
            )
            return True

    def _count(self, request) -> bool:
        """🔒 One ATOMIC increment per request.

        Ninja's version reads a list, appends to it and writes it back, so
        requests sent in PARALLEL overwrite each other's entry and most are never
        counted. Measured on production 2026-12-26: 66 calls over 3 connections
        against a 60/min limit, none refused; one after another it did refuse.
        A script floods in parallel, so that was the case that mattered.
        """
        key = self.get_cache_key(request)
        if key is None:
            return True
        # `add` only creates a missing key, so the window starts at the first
        # request and `incr` keeps its expiry.
        self.cache.add(key, 0, timeout=self.duration)
        try:
            count = self.cache.incr(key)
        except ValueError:  # it expired between the two calls: a new window
            self.cache.set(key, 1, timeout=self.duration)
            count = 1
        return count <= self.num_requests

    def wait(self) -> float | None:
        """`Retry-After`: at most one whole window."""
        return float(math.ceil(self.duration)) if self.duration else None

    def get_ident(self, request) -> str | None:
        """🔒 The caller's address: Railway's `X-Real-IP`, not `X-Forwarded-For`.

        Ninja uses the whole forwarded list as the key, and on Railway that list
        differs from one connection to the next. Measured 2026-12-26: one
        connection was refused at call 61, 75 calls on new connections never.
        """
        try:
            address = ipaddress.ip_address(request.META.get("HTTP_X_REAL_IP", "").strip())
        except ValueError:  # local dev, or no proxy in front
            return super().get_ident(request)
        if address.version == 6:
            if address.ipv4_mapped:
                return str(address.ipv4_mapped)
            # One home connection owns a whole /64, so a single address is free
            # to change on every request.
            return str(ipaddress.ip_network((address, 64), strict=False))
        return str(address)

    def get_cache_key(self, request) -> str | None:
        # None means "do not throttle this request" (ninja's contract).
        if request.method in SAFE_METHODS:
            return None

        actor = getattr(request, "auth", None)
        actor_id = getattr(actor, "pk", None)
        ident = f"user:{actor_id}" if actor_id else f"ip:{self.get_ident(request)}"
        return self.cache_format % {"scope": self.scope, "ident": ident}


class AnonymousReportThrottle(WriteThrottle):
    """🔒 A tighter, separate bucket for signed-out reports (DSA Art. 16).

    Anyone may report without an account, so this endpoint is the one write
    path with no identity behind it at all. It keeps its own scope, so a flood
    of fake notices cannot also eat the visitor's general write budget, and a
    rate low enough that an inbox stays readable.
    """

    scope = "anon_report"

    def __init__(self, rate: str = "10/hour"):
        super().__init__(rate=rate)

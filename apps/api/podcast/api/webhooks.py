"""Clerk webhooks (legal audit 2026-12-23, finding 3).

🚨 `CLERK_WEBHOOK_SECRET` was configured for a webhook route that never existed,
so deleting a user in Clerk (the owner in the dashboard, or the member through
Clerk's own account screen) left their Django account and everything in it.
This route is the backstop: Clerk says `user.deleted`, the local half goes too.

🔒 Every request is verified with the Svix signature scheme Clerk uses, by hand
with the standard library (no new dependency):
    signed = f"{svix-id}.{svix-timestamp}.{raw body}"
    expected = base64(HMAC-SHA256(base64decode(secret without "whsec_"), signed))
and `svix-signature` carries one or more `v1,<signature>` entries. The timestamp
must be within five minutes, so a captured request cannot be replayed later.

Clerk dashboard setup (owner, manual): Webhooks -> Add endpoint
`https://api.comedycommunity.club/api/webhooks/clerk`, event `user.deleted`,
then put the endpoint's signing secret in Railway as `CLERK_WEBHOOK_SECRET`.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import logging
import time

from django.conf import settings
from ninja import Router
from ninja.errors import HttpError

from .schemas import MessageOut

logger = logging.getLogger("podcast")

router = Router(tags=["webhooks"], auth=None)

#: How old a signed request may be, in seconds, either way.
TOLERANCE_SECONDS = 5 * 60


def _secret_bytes(secret: str) -> bytes:
    value = secret.strip()
    if value.startswith("whsec_"):
        value = value[len("whsec_"):]
    return base64.b64decode(value)


def verify_svix_signature(
    *, secret: str, msg_id: str, timestamp: str, body: bytes, signatures: str, now=None
) -> bool:
    """True when one of the `v1` signatures matches. Never raises."""
    if not (secret and msg_id and timestamp and signatures):
        return False
    try:
        sent_at = int(timestamp)
        key = _secret_bytes(secret)
    except (ValueError, TypeError):
        return False

    current = int(now if now is not None else time.time())
    if abs(current - sent_at) > TOLERANCE_SECONDS:
        return False

    signed = f"{msg_id}.{timestamp}.".encode() + body
    expected = base64.b64encode(hmac.new(key, signed, hashlib.sha256).digest()).decode()

    for entry in signatures.split():
        version, _, signature = entry.partition(",")
        if version == "v1" and hmac.compare_digest(signature, expected):
            return True
    return False


@router.post("/webhooks/clerk", response=MessageOut)
def clerk_webhook(request):
    secret = getattr(settings, "CLERK_WEBHOOK_SECRET", "") or ""
    if not secret:
        # Not configured: refuse rather than accept unsigned calls. Clerk
        # retries, so nothing is lost once the secret is set.
        raise HttpError(503, "Webhook not configured")

    if not verify_svix_signature(
        secret=secret,
        msg_id=request.headers.get("svix-id", ""),
        timestamp=request.headers.get("svix-timestamp", ""),
        body=request.body,
        signatures=request.headers.get("svix-signature", ""),
    ):
        raise HttpError(401, "Invalid signature")

    try:
        event = json.loads(request.body or b"{}")
    except ValueError as exc:
        raise HttpError(400, "Invalid JSON") from exc

    event_type = event.get("type") if isinstance(event, dict) else None
    if event_type == "user.deleted":
        external_id = (event.get("data") or {}).get("id") or ""
        if external_id:
            from podcast.services.accounts import delete_account_by_external_id

            deleted = delete_account_by_external_id(external_id)
            logger.info(
                "Clerk user.deleted for %s: %s",
                external_id,
                "local account deleted" if deleted else "no local account",
            )
        return {"detail": "ok"}

    # Every other event is acknowledged and ignored, so Clerk does not retry it.
    return {"detail": "ignored"}

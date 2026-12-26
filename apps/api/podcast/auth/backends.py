"""Pluggable authentication backends.

Both backends resolve a request to `request.auth = User` with a `.profile`. Routers
never care which one is active.
"""

from __future__ import annotations

import hashlib
import logging
import re

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.db import IntegrityError, transaction
from ninja.security import HttpBearer

from podcast.auth import clerk_api
from podcast.models import UserProfile

logger = logging.getLogger("podcast")

User = get_user_model()

# Clerk ids look like `user_33KqZ...`; the dev backend mints `dev_<name>`.
_EXTERNAL_ID_RE = re.compile(r"^(user|org|dev)_[A-Za-z0-9]+$")


def looks_like_external_id(value: str) -> bool:
    """Is this an identity-provider id rather than something a human picked?

    🚨 Load-bearing. Such a value is a fine Django username (internal, unique,
    stable) and a terrible display name. Greeting someone as `user_33Kq...` is
    exactly what shipped, so anything user-visible is checked against this.
    """
    return bool(_EXTERNAL_ID_RE.match((value or "").strip()))


def humanize(*candidates: str) -> str:
    """First candidate that a person would recognise as their own name.

    🚨 An EMAIL IS NEVER A CANDIDATE, and an email-shaped string is rejected
    outright rather than reduced to its local part.

    It used to fall back to the local part, on the theory that "ivan.petrov" is
    at least recognisable. In practice the owner signed in with Google, Clerk
    returned no name, and the profile greeted them with what they read as their
    own email address. Worse, the same value is `author_name` on every public
    comment - so a fallback nobody chose would have published the local part of
    real people's addresses site-wide.

    Returning "" is the honest answer: we do not know this person's name. The UI
    renders a neutral placeholder and invites them to set one.
    """
    for candidate in candidates:
        value = (candidate or "").strip()
        if not value or looks_like_external_id(value):
            continue
        if "@" in value:
            continue
        return value[:100]
    return ""


def neutral_display_name(external_id: str) -> str:
    """A public name for someone whose identity provider gave us none.

    🚨 Legal audit 2026-12-23, finding 4. An email + password sign-up in Clerk
    has no first or last name, and the old fallback made the Django username
    from the email's local part and then published THAT as the display name:
    `ivan.petrov@gmail.com` signed up and `ivan.petrov` appeared under every
    moment they wrote. A name derived from an email is personal data the person
    never chose to publish.

    So the fallback is a neutral, stable handle derived from the provider id
    (`member-3f9a1c`), never from anything the person typed. It is not secret
    and not reversible to an email; it is only there so a moment has an author
    line. The member can rename themselves on /me, which is what the "shown
    publicly" notice next to every composer invites them to do.
    """
    digest = hashlib.sha256((external_id or "").encode("utf-8")).hexdigest()[:6]
    return f"member-{digest}"


# ---------------------------------------------------------------------------
# Shared provisioning
# ---------------------------------------------------------------------------


@transaction.atomic
def provision_user(
    *,
    external_id: str,
    email: str = "",
    username: str = "",
    display_name: str = "",
    avatar_url: str = "",
) -> User:
    """Find or create the local User + UserProfile for an external identity.

    Keyed on `UserProfile.clerk_user_id`, never on email - an email can change and
    is not a stable identity. Idempotent: repeated calls return the same row.
    """
    # ⚠️ Identity-provider values are unbounded; the columns are not. An 120-char
    # display name from Clerk must become a truncated profile, not a DataError 500
    # on the very first authenticated request.
    #
    # 🚨 `humanize` also refuses to let the external id become a display name.
    # Without it the fallback chain below ends at `external_id`, and that is what
    # put `user_33Kq...` on the profile page as both the name and the handle.
    display_name = humanize(display_name, username, email)
    avatar_url = (avatar_url or "")[:200]

    profile = UserProfile.objects.select_related("user").filter(
        clerk_user_id=external_id
    ).first()

    if profile:
        # Refresh mutable fields the identity provider owns.
        changed = []
        # 🚨 `display_name_is_custom` is checked FIRST and is absolute. This
        # block runs on every authenticated request, so without it a name the
        # member typed is overwritten by Clerk's within a second of being saved
        # - which is exactly what shipped, and read as "the save button does
        # nothing". Once a member has named themselves, the provider no longer
        # owns this field.
        #
        # The second clause REPAIRS a row provisioned before this guard existed:
        # such a profile has the raw Clerk id sitting in display_name, and it
        # would otherwise stay there forever because the first clause only ever
        # overwrites a value that differs, not one that is wrong.
        if not profile.display_name_is_custom and display_name and (
            profile.display_name != display_name
            or looks_like_external_id(profile.display_name)
        ):
            profile.display_name = display_name
            changed.append("display_name")
        if avatar_url and profile.avatar_url != avatar_url:
            profile.avatar_url = avatar_url
            changed.append("avatar_url")
        if changed:
            profile.save(update_fields=changed)
        return profile.user

    # 🚨 NEVER the email's local part (legal audit 2026-12-23, finding 4). The
    # Django username is internal, but it used to fall through to the display
    # name below, which is public. A provider-chosen username or the provider
    # id itself - nothing derived from an address.
    base_username = (username or external_id)[:140]
    candidate = base_username
    suffix = 1
    while User.objects.filter(username=candidate).exists():
        suffix += 1
        candidate = f"{base_username[:140 - len(str(suffix)) - 1]}-{suffix}"

    try:
        with transaction.atomic():
            user = User.objects.create_user(username=candidate, email=email)
            UserProfile.objects.create(
                user=user,
                clerk_user_id=external_id,
                # 🚨 No name from the provider means a neutral generated handle,
                # never the Django username: that used to be the email's local
                # part, and this column is printed under every public moment.
                display_name=display_name or neutral_display_name(external_id),
                avatar_url=avatar_url,
                # 🚨 handle stays NULL. It is the YouTube handle, which no
                # identity provider can tell us; inventing one from the email
                # would defeat the only reason the column exists.
                handle=None,
            )
    except IntegrityError:
        # Two first-requests raced (a fresh SPA session fires parallel API calls
        # with the same brand-new token). The unique constraint on clerk_user_id
        # did its job - read the winner instead of 500ing the loser.
        profile = UserProfile.objects.select_related("user").filter(
            clerk_user_id=external_id
        ).first()
        if profile:
            return profile.user
        raise
    logger.info("Provisioned user %s for external id %s", candidate, external_id)
    return user


def is_active(user: User) -> bool:
    """Is this account allowed to act?

    🚨 SUSPENSION REUSES DJANGO'S `is_active`, and that is a decision rather
    than a shortcut. The column already exists on every account, Django Admin
    already renders and filters it, and `AuthenticationMiddleware` and the admin
    login already honour it - so a suspended member is locked out of the Django
    side for free and with no migration. A parallel `UserProfile.is_suspended`
    would have been a second answer to the same question, and the two would
    disagree the first time anyone touched one and not the other.

    ⚠️ Deliberately NOT a delete. The account, its comments, its ratings and its
    reports all survive; only the ability to authenticate stops. Moderation on
    this project consistently hides rather than destroys (`Comment.is_hidden`,
    a rejected `ParticipantProposal` that stays as the audit trail), because the
    record of what happened is the thing a moderator needs later.
    """
    return bool(getattr(user, "is_active", True))


def ensure_profile(user: User) -> UserProfile:
    """Every authenticated user must have a profile.

    Covers the Django superuser created by `createsuperuser`, which never went
    through provision_user.
    """
    profile = getattr(user, "profile", None)
    if profile:
        return profile
    return UserProfile.objects.create(
        user=user,
        display_name=humanize(user.get_username(), user.email),
        role=UserProfile.Role.ADMIN if user.is_superuser else UserProfile.Role.MEMBER,
    )


# ---------------------------------------------------------------------------
# Dev backend
# ---------------------------------------------------------------------------


class DevAuth(HttpBearer):
    """🔒 LOCAL DEVELOPMENT ONLY.

    Accepts `Authorization: Bearer dev:<username>` and provisions that user on the
    fly. Exists so waves 9-13 can be built and tested before Clerk keys arrive.

    prod.py refuses to boot with this backend selected.
    """

    def authenticate(self, request, token: str):
        if not settings.DEBUG and settings.AUTH_BACKEND != "dev":
            return None

        if not token or not token.startswith("dev:"):
            return None

        username = token[4:].strip()
        if not username:
            return None

        user = provision_user(
            external_id=f"dev_{username}",
            username=username,
            email=f"{username}@dev.local",
            display_name=username,
        )
        ensure_profile(user)
        # Same check as ClerkAuth. Both backends resolve to a User, so both owe
        # the same answer - and the suspension tests run against this one.
        if not is_active(user):
            return None
        return user


# ---------------------------------------------------------------------------
# Clerk backend
# ---------------------------------------------------------------------------


# ⚡ How long one Backend API lookup is trusted before the next one. Without this,
# EVERY signed-in request waited on a call to api.clerk.com (~140ms measured in
# production on 2026-12-25) and held one of the few gunicorn workers meanwhile.
# The visible trade-off: a name or photo changed in Clerk shows up here within
# this window instead of on the next request.
IDENTITY_REFRESH_SECONDS = 600

# After a failed lookup. Short, so a Clerk outage costs one slow request a minute
# per member rather than TIMEOUT_SECONDS on every single one.
IDENTITY_RETRY_SECONDS = 60


def _identity_cache_key(subject: str) -> str:
    # 🔒 Hashed, and the value is just a marker: no name, email or photo is ever
    # written to the cache.
    digest = hashlib.sha256(subject.encode("utf-8")).hexdigest()
    return f"podcast:clerk-identity-checked:{digest}"


def _identity_checked_recently(subject: str) -> bool:
    """May this request skip asking Clerk who the (already verified) user is?

    🚨 Only when a local profile exists. A first sign-in, or an account deleted
    and signed into again, must be provisioned from a real lookup, so the marker
    alone is never enough. Skipping leaves every identity field empty, which
    `provision_user` treats as "nothing new" for an existing profile.
    """
    try:
        if not cache.get(_identity_cache_key(subject)):
            return False
    except Exception:
        # Fail towards the lookup: a Redis outage must never block a sign-in.
        logger.warning("Identity cache unavailable", exc_info=True)
        return False
    return UserProfile.objects.filter(clerk_user_id=subject).exists()


def forget_identity_check(subject: str | None) -> None:
    """Ask Clerk again on the member's next request.

    For a member who CLEARED their name: "" means "go back to my Google name", and
    with the marker still set that name would stay blank for ten minutes.
    """
    if not subject:
        return
    try:
        cache.delete(_identity_cache_key(subject))
    except Exception:
        logger.warning("Identity cache unavailable", exc_info=True)


def _mark_identity_checked(subject: str, *, succeeded: bool) -> None:
    try:
        cache.set(
            _identity_cache_key(subject),
            1,
            IDENTITY_REFRESH_SECONDS if succeeded else IDENTITY_RETRY_SECONDS,
        )
    except Exception:
        logger.warning("Identity cache unavailable", exc_info=True)


class ClerkAuth(HttpBearer):
    """Verifies a Clerk-issued JWT against Clerk's JWKS.

    🔒 Signature, issuer and expiry are ALL verified. Never decode without
    verification, and never trust a `sub` that did not survive that check.
    """

    _jwks_client = None

    @classmethod
    def _get_jwks_client(cls):
        # Cached across requests: PyJWKClient does its own key caching, so this
        # is one network call per key rotation, not one per request.
        if cls._jwks_client is None:
            from jwt import PyJWKClient

            if not settings.CLERK_JWKS_URL:
                raise RuntimeError("CLERK_JWKS_URL is not configured")
            cls._jwks_client = PyJWKClient(settings.CLERK_JWKS_URL, cache_keys=True)
        return cls._jwks_client

    def authenticate(self, request, token: str):
        import jwt

        if not token:
            return None

        try:
            signing_key = self._get_jwks_client().get_signing_key_from_jwt(token)
            claims = jwt.decode(
                token,
                signing_key.key,
                algorithms=["RS256"],
                issuer=settings.CLERK_ISSUER or None,
                options={
                    "verify_signature": True,
                    "verify_exp": True,
                    "verify_iss": bool(settings.CLERK_ISSUER),
                },
            )
        except Exception as exc:
            # Never leak why a token failed - it helps an attacker calibrate.
            logger.info("Rejected token: %s", type(exc).__name__)
            return None

        # 🔒 `azp` is the site the token was minted for. One Clerk instance signs
        # for every origin it serves, so without this a token obtained on another
        # subdomain would work here. A token with no `azp` (a native app) has no
        # origin to check.
        parties = getattr(settings, "CLERK_AUTHORIZED_PARTIES", [])
        if parties and claims.get("azp") and claims["azp"] not in parties:
            logger.warning("Rejected token: minted for %r", claims["azp"])
            return None

        subject = claims.get("sub")
        if not subject:
            return None

        identity = self._identity_from_claims(claims)

        # 🚨 Clerk's DEFAULT session token carries NONE of these claims, so this
        # branch is the normal path, not the exception. See clerk_api.py.
        if not identity["display_name"] and not _identity_checked_recently(subject):
            fetched = clerk_api.fetch_user(subject)
            if fetched:
                # Claims still win where they exist - they were signed.
                identity = {key: identity[key] or fetched[key] for key in identity}
            _mark_identity_checked(subject, succeeded=fetched is not None)

        user = provision_user(
            external_id=subject,
            email=identity["email"],
            username=identity["username"],
            display_name=identity["display_name"],
            avatar_url=identity["avatar_url"],
        )
        ensure_profile(user)

        # 🔒 SUSPENSION IS CHECKED HERE, after the token verified and after the
        # row exists. It has to be at the backend rather than per-endpoint for
        # the same reason the throttle and the NUL-byte guard are global: a new
        # endpoint must not be able to ship reachable-by-a-banned-user through
        # nothing but forgetfulness.
        #
        # ⚠️ Provisioning still runs first, deliberately. A suspended account
        # must keep its row and its content - the moderation trail is the point,
        # and `Comment.is_hidden` already works this way. What stops is acting.
        if not is_active(user):
            return None
        return user

    @staticmethod
    def _identity_from_claims(claims: dict) -> dict[str, str]:
        """Read identity out of a session token, across Clerk's claim spellings.

        Clerk has shipped several: the v1 OIDC-ish names (`name`, `picture`),
        the v2 short names (`fna`, `img`), and whatever a custom JWT template
        emits. Reading all of them means a dashboard that IS configured saves
        the Backend API round trip.
        """
        first = claims.get("first_name") or ""
        last = claims.get("last_name") or ""
        joined = " ".join(part for part in (first.strip(), last.strip()) if part)

        return {
            "display_name": (
                claims.get("name") or claims.get("fna") or joined
                or claims.get("username") or ""
            ),
            "avatar_url": claims.get("picture") or claims.get("img") or "",
            "username": claims.get("username") or "",
            "email": claims.get("email") or "",
        }


# ---------------------------------------------------------------------------
# Selection
# ---------------------------------------------------------------------------

_BACKENDS = {"dev": DevAuth, "clerk": ClerkAuth}


def get_auth():
    """The auth instance every protected router uses."""
    backend = _BACKENDS.get(settings.AUTH_BACKEND)
    if backend is None:
        raise RuntimeError(
            f"Unknown AUTH_BACKEND {settings.AUTH_BACKEND!r}; "
            f"expected one of {sorted(_BACKENDS)}"
        )
    return backend()

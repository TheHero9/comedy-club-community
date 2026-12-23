"""Validation for user-supplied URLs that end up on a public page.

🚨 Django does NOT run a field's validators on `save()`. `UserProfile.avatar_url`
and `Person.avatar_url` are both `URLField`s, and both are written straight from
a request body, so "it's a URLField" was never a check - any 200-character
string reached the column and then the page.

It is not XSS: both render through a plain `<img src>` (never `next/image`,
deliberately - see components/shared/PersonAvatar.tsx), and `javascript:` in an
`img` src does not execute. The real problem is quieter. An arbitrary third-party
URL on a public profile or an episode's cast list is a beacon: every visitor's
browser fetches it, handing the URL's owner their IP and User-Agent. A `data:`
URL is the other shape - a way to store arbitrary bytes in a text column and
have every viewer render them.

So: http(s) only, a real host, and a length the column can hold.
"""

from __future__ import annotations

from urllib.parse import urlsplit

#: Mirrors `URLField`'s default `max_length`, which is what the column is.
MAX_URL_LENGTH = 200

ALLOWED_SCHEMES = {"http", "https"}


class LinkError(ValueError):
    """A URL we will not publish, with a reason worth showing the user."""


def clean_avatar_url(raw: str | None) -> str:
    """Normalise an avatar URL, or raise `LinkError`.

    Empty input is valid and means "no picture" - the UI layers an initials tile
    behind every avatar precisely so an absent or dead URL degrades quietly.
    """
    value = (raw or "").strip()
    if not value:
        return ""

    if len(value) > MAX_URL_LENGTH:
        raise LinkError(f"Image URL must be at most {MAX_URL_LENGTH} characters.")

    try:
        parts = urlsplit(value)
    except ValueError as exc:
        raise LinkError("That does not look like a valid image URL.") from exc

    if parts.scheme.lower() not in ALLOWED_SCHEMES:
        # Named explicitly rather than "invalid": a member pasting a `data:` URL
        # out of an image editor has made an understandable mistake, and the
        # message should say what shape is wanted.
        raise LinkError("Image URL must start with http:// or https://")

    if not parts.netloc:
        raise LinkError("Image URL must include a domain.")

    return value


#: 🔒 Hosts a MEMBER's own profile picture may come from (legal audit
#: 2026-12-23, finding 16). Every public avatar is fetched by every visitor's
#: browser, so an arbitrary host is a beacon that collects their IP addresses.
#: Clerk serves the sign-in photo from img.clerk.com; Google-hosted pictures
#: and the YouTube CDN cover the rest. Moderator-curated `Person` pictures are
#: not limited by this list - see `community._checked_avatar`.
PROFILE_AVATAR_HOSTS = (
    "img.clerk.com",
    "images.clerk.dev",
    "googleusercontent.com",
    "ggpht.com",
    "ytimg.com",
)


def clean_profile_avatar_url(raw: str | None) -> str:
    """`clean_avatar_url`, plus the host must be one of `PROFILE_AVATAR_HOSTS`
    (the host itself or a subdomain of it)."""
    value = clean_avatar_url(raw)
    if not value:
        return ""
    host = (urlsplit(value).hostname or "").lower()
    if not any(host == allowed or host.endswith(f".{allowed}") for allowed in PROFILE_AVATAR_HOSTS):
        raise LinkError("Profile pictures can only come from your sign-in account.")
    return value

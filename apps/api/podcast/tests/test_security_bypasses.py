"""🔒 Ways around a guard that existed and looked fine (security pass 2026-12-26).

Each test is the bypass itself, not the happy path next to it.
"""

from __future__ import annotations

import threading
import time
from io import BytesIO

import jwt
import pytest
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import RequestFactory

from podcast.api.throttling import WriteThrottle
from podcast.models import ChannelMembership, Comment, UserProfile

from .test_authz_matrix import _clerk_token, _request, clerk, rsa_key  # noqa: F401

pytestmark = pytest.mark.django_db

BASE = "/api"


@pytest.fixture
def local_cache(settings):
    settings.CACHES = {
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "LOCATION": "security-bypass-tests",
        }
    }
    cache.clear()
    yield
    cache.clear()


# --- Rate limit: requests sent in parallel -------------------------------------


def test_parallel_requests_cannot_outrun_the_rate_limit(local_cache, monkeypatch):
    from django.core.cache.backends.locmem import LocMemCache

    # A real cache is a network away, and that gap between reading and writing is
    # where counts were lost. In-memory there is none, so put it back.
    read = LocMemCache.get

    def read_over_a_network(self, *args, **kwargs):
        value = read(self, *args, **kwargs)
        time.sleep(0.02)
        return value

    monkeypatch.setattr(LocMemCache, "get", read_over_a_network)

    limit, callers = 5, 40
    start = threading.Barrier(callers)
    allowed: list[bool] = []

    def call():
        request = RequestFactory().post("/api/reports", REMOTE_ADDR="198.51.100.7")
        throttle = WriteThrottle(rate=f"{limit}/min")
        start.wait()
        allowed.append(throttle.allow_request(request))

    threads = [threading.Thread(target=call) for _ in range(callers)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()

    assert len(allowed) == callers
    assert sum(allowed) == limit


# --- NUL guard: a header or padding that hid the body ----------------------------


@pytest.mark.parametrize(
    "content_type",
    ["text/plain", "application/x-www-form-urlencoded", "multipart/form-data; boundary=x", ""],
)
def test_the_nul_guard_does_not_trust_the_content_type(client, episode, as_alice, content_type):
    response = client.generic(
        "POST",
        f"{BASE}/episodes/{episode.youtube_id}/comments",
        '{"body": "a\\u0000b"}',
        content_type=content_type,
        **as_alice,
    )
    assert response.status_code == 400
    assert not Comment.objects.exists()


def test_padding_the_body_does_not_hide_a_nul(client, episode, as_alice):
    body = '{"body": "a\\u0000b", "pad": "' + "x" * 300_000 + '"}'
    response = client.generic(
        "POST",
        f"{BASE}/episodes/{episode.youtube_id}/comments",
        body,
        content_type="application/json",
        **as_alice,
    )
    assert response.status_code == 400


def test_absurdly_nested_json_is_refused_not_a_500(client):
    response = client.generic(
        "POST", f"{BASE}/reports/anonymous", "[" * 200_000, content_type="application/json"
    )
    assert response.status_code == 400


# --- Sign-in: a token minted for another site -------------------------------------


def test_a_token_minted_for_another_origin_is_rejected(clerk, rsa_key, settings):  # noqa: F811
    settings.CLERK_AUTHORIZED_PARTIES = ["https://site.example"]

    assert clerk.authenticate(_request(), _clerk_token(rsa_key, azp="https://evil.example")) is None
    assert clerk.authenticate(_request(), _clerk_token(rsa_key, azp="https://site.example"))
    # A native app's token has no origin at all.
    assert clerk.authenticate(_request(), _clerk_token(rsa_key))


def test_a_token_signed_with_the_public_key_as_a_shared_secret_is_rejected(
    clerk, rsa_key  # noqa: F811
):
    """Algorithm confusion: HS256 with the published key as the HMAC secret."""
    import base64
    import hashlib
    import hmac
    import json

    from cryptography.hazmat.primitives import serialization

    pem = rsa_key.public_key().public_bytes(
        serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo
    )
    claims = jwt.decode(_clerk_token(rsa_key), options={"verify_signature": False})

    def part(value: bytes) -> str:
        return base64.urlsafe_b64encode(value).decode().rstrip("=")

    signed = f"{part(json.dumps({'alg': 'HS256', 'typ': 'JWT'}).encode())}.{part(json.dumps(claims).encode())}"
    signature = part(hmac.new(pem, signed.encode(), hashlib.sha256).digest())
    assert clerk.authenticate(_request(), f"{signed}.{signature}") is None


# --- Somebody else's words --------------------------------------------------------


def test_a_moderator_cannot_rewrite_a_members_comment(client, episode, alice, bob, as_bob):
    UserProfile.objects.filter(user=bob).update(role=UserProfile.Role.ADMIN)
    comment = Comment.objects.create(user=alice, episode=episode, body="моят")
    response = client.patch(
        f"{BASE}/comments/{comment.id}",
        data={"body": "друго", "is_spoiler": False},
        content_type="application/json",
        **as_bob,
    )
    assert response.status_code == 403
    comment.refresh_from_db()
    assert comment.body == "моят"


# --- Uploads: a file that is not what it says ---------------------------------------


@pytest.fixture
def upload(client, channel, alice, as_alice, settings, tmp_path):
    settings.MEDIA_ROOT = str(tmp_path)
    membership = ChannelMembership.objects.create(user=alice, channel=channel)

    def send(name: str, content: bytes, content_type: str = "image/png"):
        response = client.post(
            f"{BASE}/me/memberships/{membership.id}/screenshot",
            {"file": SimpleUploadedFile(name, content, content_type=content_type)},
            **as_alice,
        )
        membership.refresh_from_db()
        return response, membership.verification_screenshot

    return send


def _image(kind: str) -> bytes:
    from PIL import Image

    buffer = BytesIO()
    Image.new("RGB", (8, 8), "red").save(buffer, format=kind)
    return buffer.getvalue()


@pytest.mark.parametrize(
    "content", [b"<script>alert(1)</script>", b"<svg onload=alert(1)>", b"", b"\x89PNG\r\n\x1a\n"]
)
def test_a_page_dressed_as_an_image_is_refused(upload, content):
    response, stored = upload("proof.png", content)
    assert response.status_code in (400, 415, 422)
    assert not stored


def test_a_format_outside_the_list_is_refused_whatever_it_claims(upload):
    response, stored = upload("proof.png", _image("GIF"))
    assert response.status_code == 415
    assert not stored


def test_the_stored_name_comes_from_the_content_not_the_client(upload):
    data = _image("JPEG")
    response, stored = upload("../../evil.html", data)
    assert response.status_code == 200, response.content
    assert stored.name.startswith("verifications/")
    assert stored.name.endswith(".jpg")
    assert "evil" not in stored.name
    with stored.open("rb") as saved:
        assert saved.read() == data  # checking it did not eat the file


@pytest.mark.parametrize(
    "addresses",
    [
        ["198.51.100.7", "198.51.100.7"],
        ["2001:db8:1:2::1", "2001:db8:1:2:ffff::9"],
        ["198.51.100.7", "::ffff:198.51.100.7"],
    ],
)
def test_a_new_connection_is_not_a_new_caller(addresses):
    """The proxy hop in `X-Forwarded-For` changes per connection; the caller does not."""
    keys = {
        WriteThrottle().get_cache_key(
            RequestFactory().post(
                "/api/reports",
                HTTP_X_REAL_IP=address,
                HTTP_X_FORWARDED_FOR=f"{address}, 100.64.0.{hop}",
            )
        )
        for hop, address in enumerate(addresses)
    }
    assert len(keys) == 1


def test_two_callers_do_not_share_a_limit():
    keys = {
        WriteThrottle().get_cache_key(
            RequestFactory().post("/api/reports", HTTP_X_REAL_IP=address)
        )
        for address in ("198.51.100.7", "198.51.100.8", "2001:db8:1:2::1", "2001:db8:1:3::1")
    }
    assert len(keys) == 4

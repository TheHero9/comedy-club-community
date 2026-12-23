"""Legal audit 2026-12-23 fixes: erasure, export, reporting, statements of reasons,
public names, the YouTube 30-day rule and the health endpoint.

Audit: ~/dev-stack/legal/audits/comedy-club-community.md. Each section names the
finding it pins, because every one of these is invisible until someone asks for
their data, reports a moment or a regulator writes.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import time
from io import BytesIO

import pytest
from django.contrib.auth.models import User
from django.core.files.uploadedfile import SimpleUploadedFile

from podcast.auth.backends import looks_like_external_id, provision_user
from podcast.models import (
    ChannelMembership,
    Comment,
    Episode,
    EpisodeTopic,
    EpisodeTopicVote,
    Favorite,
    ModerationDecision,
    Moment,
    PersonalTag,
    Rating,
    Report,
    Topic,
    UserProfile,
    WatchEvent,
)

from .conftest import make_user

pytestmark = pytest.mark.django_db

BASE = "/api"


@pytest.fixture(autouse=True)
def no_rate_limit(settings):
    settings.API_WRITE_RATE_LIMIT = ""


# ===========================================================================
# Finding 4 - no public name is ever derived from an email
# ===========================================================================


class TestPublicNames:
    def test_an_email_only_sign_up_never_publishes_the_local_part(self):
        """🚨 The exact case the audit found: Clerk has an email and no name."""
        user = provision_user(external_id="user_2abcDEF", email="ivan.petrov@gmail.com")
        profile = UserProfile.objects.get(user=user)

        assert "ivan" not in profile.display_name.lower()
        assert "petrov" not in profile.display_name.lower()
        assert profile.display_name.startswith("member-")
        assert not looks_like_external_id(profile.display_name)
        # The internal username is not built from the address either.
        assert "ivan" not in user.get_username().lower()

    def test_the_generated_name_is_stable_per_identity(self):
        first = provision_user(external_id="user_stable1", email="a@example.com")
        again = provision_user(external_id="user_stable1", email="a@example.com")
        other = provision_user(external_id="user_stable2", email="b@example.com")

        assert first.pk == again.pk
        assert first.profile.display_name == again.profile.display_name
        assert first.profile.display_name != other.profile.display_name

    def test_a_real_name_from_the_provider_still_wins(self):
        user = provision_user(
            external_id="user_named", email="ivan@example.com", display_name="Иван Петров"
        )
        assert user.profile.display_name == "Иван Петров"

    def test_a_comment_never_falls_back_to_the_username_or_leaks_ids(
        self, client, episode
    ):
        author = User.objects.create_user(username="ivan.petrov", email="ivan.petrov@gmail.com")
        UserProfile.objects.create(user=author, clerk_user_id="user_x", display_name="")
        Comment.objects.create(episode=episode, user=author, body="Страхотен епизод")

        body = client.get(f"{BASE}/episodes/{episode.youtube_id}/comments").json()
        item = body["items"][0]

        assert item["author_name"] == ""
        assert "ivan" not in json.dumps(item)
        # Finding 15: neither a stable user id nor the Google photo URL is public.
        assert "author_id" not in item
        assert "author_avatar" not in item


# ===========================================================================
# Finding 3 - export and erasure
# ===========================================================================


def _png() -> SimpleUploadedFile:
    from PIL import Image

    buffer = BytesIO()
    Image.new("RGB", (8, 8), "red").save(buffer, format="PNG")
    return SimpleUploadedFile("proof.png", buffer.getvalue(), content_type="image/png")


@pytest.fixture
def alice_content(episode, channel, alice, bob):
    """One of everything Alice can own, plus one row of Bob's that must survive."""
    topic = Topic.objects.create(name="шахмат")
    label = EpisodeTopic.objects.create(episode=episode, topic=topic, added_by=alice, score=0)
    EpisodeTopicVote.objects.create(episode_topic=label, user=alice, value=1)
    EpisodeTopicVote.objects.create(episode_topic=label, user=bob, value=1)
    label.score = 2
    label.save(update_fields=["score"])

    Rating.objects.create(user=alice, episode=episode, score=10)
    Rating.objects.create(user=bob, episode=episode, score=4)
    WatchEvent.objects.create(user=alice, episode=episode, note="с приятели")
    Favorite.objects.create(user=alice, episode=episode)
    PersonalTag.objects.create(user=alice, episode=episode, text="лично")
    Comment.objects.create(user=alice, episode=episode, body="коментар на Алис")
    moment = Moment.objects.create(user=alice, episode=episode, timestamp_sec=60, label="шегата")
    ChannelMembership.objects.create(user=alice, channel=channel)
    Report.objects.create(reporter=alice, category="bug", reason="нещо не работи")
    return {"label": label, "moment": moment}


class TestExport:
    def test_export_contains_the_actors_rows_and_nobody_elses(
        self, client, alice_content, as_alice
    ):
        response = client.get(f"{BASE}/me/export", **as_alice)
        assert response.status_code == 200, response.content
        data = response.json()

        assert data["account"]["email"] == "alice@dev.local"
        assert data["profile"]["display_name"] == "alice"
        assert [r["score"] for r in data["ratings"]] == [10]
        assert data["watch_log"][0]["note"] == "с приятели"
        assert data["private_labels"][0]["text"] == "лично"
        assert data["comments"][0]["body"] == "коментар на Алис"
        assert data["moments"][0]["label"] == "шегата"
        assert data["topic_labels_added"][0]["topic"] == "шахмат"
        assert [v["value"] for v in data["topic_votes"]] == [1]
        assert len(data["memberships"]) == 1
        assert data["reports"][0]["reason"] == "нещо не работи"
        assert "bob" not in json.dumps(data, ensure_ascii=False)

    def test_export_needs_an_account(self, client):
        assert client.get(f"{BASE}/me/export").status_code == 401


class TestDeletion:
    def test_delete_me_erases_the_account_and_its_private_rows(
        self, client, alice, bob, episode, alice_content, as_alice
    ):
        alice_id = alice.id
        response = client.delete(f"{BASE}/me", **as_alice)
        assert response.status_code == 200, response.content
        assert response.json()["detail"] == "Account deleted"

        assert not User.objects.filter(id=alice_id).exists()
        assert not UserProfile.objects.filter(user_id=alice_id).exists()
        for model in (Rating, WatchEvent, Favorite, PersonalTag, Comment, ChannelMembership):
            assert not model.objects.filter(user_id=alice_id).exists(), model.__name__
        assert not EpisodeTopicVote.objects.filter(user_id=alice_id).exists()

        # Bob's rows are untouched.
        assert Rating.objects.filter(user=bob).count() == 1
        assert EpisodeTopicVote.objects.filter(user=bob).count() == 1

    def test_shared_content_survives_unlinked(self, client, alice_content, as_alice):
        """Moments, labels and reports stay on the episode, linked to nobody."""
        client.delete(f"{BASE}/me", **as_alice)

        moment = Moment.objects.get(pk=alice_content["moment"].pk)
        label = EpisodeTopic.objects.get(pk=alice_content["label"].pk)
        assert moment.user_id is None
        assert label.added_by_id is None
        assert Report.objects.get().reporter_id is None

    def test_scores_are_recomputed_so_a_deleted_vote_stops_counting(
        self, client, episode, alice_content, as_alice
    ):
        from podcast.services.scoring import recompute_episode

        recompute_episode(episode)
        episode.refresh_from_db()
        assert episode.rating_count == 2

        client.delete(f"{BASE}/me", **as_alice)

        episode.refresh_from_db()
        assert episode.rating_count == 1
        assert episode.public_score == 4
        label = EpisodeTopic.objects.get(pk=alice_content["label"].pk)
        assert label.score == 1  # only Bob's vote is left

    def test_the_screenshot_file_is_deleted_too(
        self, client, channel, alice, as_alice, settings, tmp_path
    ):
        settings.MEDIA_ROOT = str(tmp_path)
        membership = ChannelMembership.objects.create(user=alice, channel=channel)
        upload = client.post(
            f"{BASE}/me/memberships/{membership.id}/screenshot",
            {"file": _png()},
            **as_alice,
        )
        assert upload.status_code == 200, upload.content
        membership.refresh_from_db()
        stored = tmp_path / membership.verification_screenshot.name
        assert stored.exists()

        client.delete(f"{BASE}/me", **as_alice)

        assert not stored.exists()

    def test_a_replaced_screenshot_is_deleted_from_disk(
        self, client, channel, alice, as_alice, settings, tmp_path
    ):
        settings.MEDIA_ROOT = str(tmp_path)
        membership = ChannelMembership.objects.create(user=alice, channel=channel)
        url = f"{BASE}/me/memberships/{membership.id}/screenshot"
        assert client.post(url, {"file": _png()}, **as_alice).status_code == 200
        assert client.post(url, {"file": _png()}, **as_alice).status_code == 200
        membership.refresh_from_db()

        # Without the clean-up the second upload lands next to the first under
        # a suffixed name (proof_AbC12.png) and the first stays forever.
        stored = sorted(path.name for path in (tmp_path / "verifications").iterdir())
        assert stored == [membership.verification_screenshot.name.split("/")[-1]]

    def test_removing_a_membership_deletes_its_screenshot(
        self, client, channel, alice, as_alice, settings, tmp_path
    ):
        settings.MEDIA_ROOT = str(tmp_path)
        membership = ChannelMembership.objects.create(user=alice, channel=channel)
        url = f"{BASE}/me/memberships/{membership.id}"
        assert client.post(f"{url}/screenshot", {"file": _png()}, **as_alice).status_code == 200
        membership.refresh_from_db()
        stored = tmp_path / membership.verification_screenshot.name

        assert client.delete(url, **as_alice).status_code == 200
        assert not stored.exists()

    def test_the_sign_in_account_is_deleted_with_clerk_on(self, alice, monkeypatch, settings):
        from podcast.auth import clerk_api
        from podcast.services.accounts import delete_account

        settings.AUTH_BACKEND = "clerk"
        calls = []
        monkeypatch.setattr(clerk_api, "delete_user", lambda cid: calls.append(cid) or True)

        result = delete_account(alice)

        assert calls == ["dev_alice"]
        assert result.identity_provider_deleted is True

    def test_a_clerk_failure_still_deletes_the_local_data(self, alice, monkeypatch, settings):
        from podcast.auth import clerk_api
        from podcast.services.accounts import delete_account

        settings.AUTH_BACKEND = "clerk"
        monkeypatch.setattr(clerk_api, "delete_user", lambda cid: False)

        result = delete_account(alice)

        assert result.identity_provider_deleted is False
        assert not User.objects.filter(username="alice").exists()

    def test_delete_needs_an_account(self, client):
        assert client.delete(f"{BASE}/me").status_code == 401


# ===========================================================================
# Finding 3 - Clerk `user.deleted` webhook (Svix signature)
# ===========================================================================

WEBHOOK_SECRET = "whsec_" + base64.b64encode(b"0123456789abcdef0123456789abcdef").decode()


def _signed(body: dict, *, secret=WEBHOOK_SECRET, timestamp=None, msg_id="msg_1"):
    raw = json.dumps(body).encode()
    ts = str(int(timestamp if timestamp is not None else time.time()))
    key = base64.b64decode(secret.removeprefix("whsec_"))
    signature = base64.b64encode(
        hmac.new(key, f"{msg_id}.{ts}.".encode() + raw, hashlib.sha256).digest()
    ).decode()
    headers = {
        "HTTP_SVIX_ID": msg_id,
        "HTTP_SVIX_TIMESTAMP": ts,
        "HTTP_SVIX_SIGNATURE": f"v1,{signature}",
    }
    return raw, headers


class TestClerkWebhook:
    @pytest.fixture(autouse=True)
    def _secret(self, settings):
        settings.CLERK_WEBHOOK_SECRET = WEBHOOK_SECRET

    def test_user_deleted_removes_the_local_account(self, client, alice):
        raw, headers = _signed({"type": "user.deleted", "data": {"id": "dev_alice"}})
        response = client.post(
            f"{BASE}/webhooks/clerk", data=raw, content_type="application/json", **headers
        )
        assert response.status_code == 200, response.content
        assert not User.objects.filter(username="alice").exists()

    def test_a_bad_signature_is_refused_and_changes_nothing(self, client, alice):
        raw, headers = _signed({"type": "user.deleted", "data": {"id": "dev_alice"}})
        headers["HTTP_SVIX_SIGNATURE"] = "v1,AAAA"
        response = client.post(
            f"{BASE}/webhooks/clerk", data=raw, content_type="application/json", **headers
        )
        assert response.status_code == 401
        assert User.objects.filter(username="alice").exists()

    def test_a_replayed_old_request_is_refused(self, client, alice):
        raw, headers = _signed(
            {"type": "user.deleted", "data": {"id": "dev_alice"}},
            timestamp=time.time() - 3600,
        )
        response = client.post(
            f"{BASE}/webhooks/clerk", data=raw, content_type="application/json", **headers
        )
        assert response.status_code == 401
        assert User.objects.filter(username="alice").exists()

    def test_other_events_are_acknowledged_and_ignored(self, client, alice):
        raw, headers = _signed({"type": "user.updated", "data": {"id": "dev_alice"}})
        response = client.post(
            f"{BASE}/webhooks/clerk", data=raw, content_type="application/json", **headers
        )
        assert response.status_code == 200
        assert response.json()["detail"] == "ignored"
        assert User.objects.filter(username="alice").exists()

    def test_without_a_secret_nothing_is_accepted(self, client, alice, settings):
        settings.CLERK_WEBHOOK_SECRET = ""
        raw, headers = _signed({"type": "user.deleted", "data": {"id": "dev_alice"}})
        response = client.post(
            f"{BASE}/webhooks/clerk", data=raw, content_type="application/json", **headers
        )
        assert response.status_code == 503
        assert User.objects.filter(username="alice").exists()


# ===========================================================================
# Finding 5 - DSA notice-and-action
# ===========================================================================


def _anonymous(client, **overrides):
    payload = {
        "target_type": "moment",
        "target_id": 0,
        "category": "harassment",
        "reason": "Това е обида срещу мен",
        "reporter_email": "guest@example.com",
        "reporter_name": "Гост",
    }
    payload.update(overrides)
    return client.post(
        f"{BASE}/reports/anonymous", data=payload, content_type="application/json"
    )


@pytest.fixture
def bobs_moment(episode, bob):
    return Moment.objects.create(user=bob, episode=episode, timestamp_sec=30, label="обидно")


class TestAnonymousReports:
    def test_anyone_can_report_without_an_account(self, client, bobs_moment):
        response = _anonymous(client, target_id=bobs_moment.id)
        assert response.status_code == 200, response.content

        report = Report.objects.get()
        assert report.reporter_id is None
        assert report.reporter_email == "guest@example.com"
        assert report.reporter_name == "Гост"
        assert report.category == "harassment"
        assert report.target == bobs_moment

    def test_an_email_is_required_and_must_look_like_one(self, client, bobs_moment):
        missing = client.post(
            f"{BASE}/reports/anonymous",
            data={"target_type": "moment", "target_id": bobs_moment.id, "reason": "x"},
            content_type="application/json",
        )
        assert missing.status_code == 422
        assert _anonymous(client, target_id=bobs_moment.id, reporter_email="nope").status_code == 422
        assert Report.objects.count() == 0

    def test_the_honeypot_drops_bots(self, client, bobs_moment):
        response = _anonymous(client, target_id=bobs_moment.id, website="http://spam.example")
        assert response.status_code == 400
        assert Report.objects.count() == 0

    def test_a_notice_may_come_from_the_footer_with_only_a_link(self, client):
        # No target: a person named in a moment writes from the footer form.
        response = _anonymous(
            client,
            target_type=None,
            target_id=None,
            category="privacy",
            reason="https://comedycommunity.club/e/abc - this moment names me",
        )
        assert response.status_code == 200, response.content
        assert Report.objects.get().target is None

    def test_a_content_category_other_than_a_notice_still_needs_a_target(self, client):
        response = _anonymous(
            client, target_type=None, target_id=None, category="wrong_info"
        )
        assert response.status_code == 422

    def test_an_illegal_content_notice_needs_the_good_faith_statement(self, client, bobs_moment):
        refused = _anonymous(client, target_id=bobs_moment.id, category="illegal")
        assert refused.status_code == 422

        accepted = _anonymous(
            client, target_id=bobs_moment.id, category="illegal", good_faith=True
        )
        assert accepted.status_code == 200, accepted.content
        assert Report.objects.get().good_faith is True

    def test_the_same_email_cannot_file_the_same_report_twice(self, client, bobs_moment):
        assert _anonymous(client, target_id=bobs_moment.id).status_code == 200
        assert _anonymous(client, target_id=bobs_moment.id).status_code == 409

    def test_signed_out_reports_have_their_own_low_rate_limit(self, client, episode):
        moments = [
            Moment.objects.create(episode=episode, timestamp_sec=i, label=f"м{i}")
            for i in range(11)
        ]
        statuses = [_anonymous(client, target_id=m.id).status_code for m in moments]
        assert statuses[:10] == [200] * 10
        assert statuses[10] == 429

    def test_moderators_see_the_reporters_email(self, client, bobs_moment, moderator, as_moderator):
        _anonymous(client, target_id=bobs_moment.id)
        queue = client.get(f"{BASE}/reports", **as_moderator).json()
        assert queue[0]["reporter_email"] == "guest@example.com"


class TestReportingAPerson:
    def test_the_author_of_a_moment_can_be_reported(self, client, bobs_moment, bob, as_alice):
        response = client.post(
            f"{BASE}/reports",
            data={
                "target_type": "moment",
                "target_id": bobs_moment.id,
                "about_author": True,
                "category": "harassment",
                "reason": "пише обиди под всеки епизод",
            },
            content_type="application/json",
            **as_alice,
        )
        assert response.status_code == 200, response.content
        body = response.json()
        assert body["target_type"] == "userprofile"
        assert body["target_label"] == "bob"
        assert Report.objects.get().target == bob.profile

    def test_a_profile_still_cannot_be_targeted_by_raw_id(self, client, bob, as_alice):
        response = client.post(
            f"{BASE}/reports",
            data={"target_type": "userprofile", "target_id": bob.profile.id, "reason": "x"},
            content_type="application/json",
            **as_alice,
        )
        assert response.status_code == 422

    def test_only_moments_and_comments_have_an_author_to_report(
        self, client, episode, as_alice
    ):
        response = client.post(
            f"{BASE}/reports",
            data={
                "target_type": "episode",
                "target_id": episode.id,
                "about_author": True,
                "reason": "x",
            },
            content_type="application/json",
            **as_alice,
        )
        assert response.status_code == 422


# ===========================================================================
# Finding 5 - statements of reasons (DSA Art. 17)
# ===========================================================================


class TestStatementsOfReasons:
    def test_resolving_with_removal_hides_the_comment_and_tells_its_author(
        self, client, episode, alice, bob, moderator, as_alice, as_bob, as_moderator
    ):
        comment = Comment.objects.create(episode=episode, user=bob, body="лична информация")
        client.post(
            f"{BASE}/reports",
            data={
                "target_type": "comment",
                "target_id": comment.id,
                "category": "privacy",
                "reason": "публикува телефона ми",
            },
            content_type="application/json",
            **as_alice,
        )
        report = Report.objects.get()

        response = client.post(
            f"{BASE}/reports/{report.id}/resolve",
            data={
                "status": "resolved",
                "resolution_note": "Коментарът съдържа чужд телефонен номер.",
                "remove_content": True,
                "ground": "illegal",
            },
            content_type="application/json",
            **as_moderator,
        )
        assert response.status_code == 200, response.content

        comment.refresh_from_db()
        assert comment.is_hidden is True

        decisions = client.get(f"{BASE}/me/moderation", **as_bob).json()
        assert len(decisions) == 1
        assert decisions[0]["action"] == "hide_comment"
        assert decisions[0]["ground"] == "illegal"
        assert decisions[0]["statement"] == "Коментарът съдържа чужд телефонен номер."
        assert decisions[0]["content_excerpt"] == "лична информация"

        # 🔒 Only the affected member reads it.
        assert client.get(f"{BASE}/me/moderation", **as_alice).json() == []

    def test_an_episode_report_cannot_take_anything_down(
        self, client, episode, alice, moderator, as_alice, as_moderator
    ):
        client.post(
            f"{BASE}/reports",
            data={"target_type": "episode", "target_id": episode.id, "reason": "промо"},
            content_type="application/json",
            **as_alice,
        )
        report = Report.objects.get()
        response = client.post(
            f"{BASE}/reports/{report.id}/resolve",
            data={"status": "resolved", "remove_content": True},
            content_type="application/json",
            **as_moderator,
        )
        assert response.status_code == 422
        report.refresh_from_db()
        assert report.status == "pending"
        assert Episode.objects.filter(pk=episode.pk).exists()

    def test_a_moderator_deleting_someone_elses_moment_records_the_reasons(
        self, client, bobs_moment, bob, moderator, as_moderator, as_bob
    ):
        response = client.delete(
            f"{BASE}/moments/{bobs_moment.id}?reason=Обида+към+госта", **as_moderator
        )
        assert response.status_code == 200, response.content
        assert not Moment.objects.filter(pk=bobs_moment.pk).exists()

        decision = ModerationDecision.objects.get(user=bob)
        assert decision.action == "remove_moment"
        assert decision.statement == "Обида към госта"
        assert decision.content_excerpt == "обидно"
        assert decision.decided_by == moderator

    def test_deleting_your_own_moment_is_not_moderation(self, client, bobs_moment, as_bob):
        client.delete(f"{BASE}/moments/{bobs_moment.id}", **as_bob)
        assert ModerationDecision.objects.count() == 0

    def test_a_moderator_removing_someone_elses_label_records_the_reasons(
        self, client, episode, bob, moderator, as_moderator
    ):
        label = EpisodeTopic.objects.create(
            episode=episode, topic=Topic.objects.create(name="лъжа"), added_by=bob
        )
        client.delete(f"{BASE}/episode-topics/{label.id}", **as_moderator)

        decision = ModerationDecision.objects.get(user=bob)
        assert decision.action == "remove_label"
        assert decision.content_excerpt == "лъжа"

    def test_a_suspension_records_its_reasons(self, client, alice, admin_user, as_admin):
        response = client.post(
            f"{BASE}/moderation/users/{alice.id}/suspend",
            data={"reason": "Повтарящи се обиди след предупреждение", "ground": "terms"},
            content_type="application/json",
            **as_admin,
        )
        assert response.status_code == 200, response.content

        decision = ModerationDecision.objects.get(user=alice)
        assert decision.action == "suspend_account"
        assert decision.statement == "Повтарящи се обиди след предупреждение"

    def test_a_suspension_without_a_body_still_works(self, client, alice, admin_user, as_admin):
        response = client.post(
            f"{BASE}/moderation/users/{alice.id}/suspend",
            content_type="application/json",
            **as_admin,
        )
        assert response.status_code == 200, response.content
        assert ModerationDecision.objects.get(user=alice).ground == "terms"


# ===========================================================================
# Finding 7 - YouTube API data refreshed within 30 days, gone videos removed
# ===========================================================================


def _video(youtube_id, title="Ново заглавие", views=500):
    return {
        "youtube_id": youtube_id,
        "title": title,
        "description": "ново описание",
        "view_count": views,
        "like_count": 7,
        "yt_comment_count": 3,
    }


class TestYouTubeRefresh:
    def test_every_stored_episode_is_refreshed_and_stamped(self, episode, members_only_episode):
        from podcast.services.youtube_refresh import refresh_all

        result = refresh_all(
            fetch=lambda ids: {i: _video(i) for i in ids}
        )

        assert result.checked == 2
        assert result.refreshed == 2
        episode.refresh_from_db()
        assert episode.title == "Ново заглавие"
        assert episode.view_count == 500
        assert episode.youtube_checked_at is not None
        # 🚨 Never written from the API: it cannot state availability.
        members_only_episode.refresh_from_db()
        assert members_only_episode.availability == Episode.Availability.SUBSCRIBER_ONLY

    def test_a_dry_run_writes_nothing(self, episode):
        from podcast.services.youtube_refresh import refresh_all

        refresh_all(dry_run=True, fetch=lambda ids: {i: _video(i) for i in ids})
        episode.refresh_from_db()
        assert episode.title == "Историята на Каспаров"
        assert episode.youtube_checked_at is None

    def test_an_empty_answer_aborts_before_any_write(self, episode):
        from podcast.services.youtube_refresh import RefreshError, refresh_all

        with pytest.raises(RefreshError):
            refresh_all(fetch=lambda ids: {})
        episode.refresh_from_db()
        assert episode.youtube_missing_count == 0

    def test_a_video_must_be_missing_twice_before_removal(self, channel, episode):
        from podcast.services.youtube_refresh import refresh_all

        others = [
            Episode.objects.create(channel=channel, youtube_id=f"keep{i:07d}", title=f"e{i}")
            for i in range(9)
        ]
        fetch = lambda ids: {i: _video(i) for i in ids if i != episode.youtube_id}  # noqa: E731

        first = refresh_all(fetch=fetch)
        assert first.missing == [episode.youtube_id]
        assert first.to_remove == []

        second = refresh_all(fetch=fetch)
        assert second.to_remove == [episode.youtube_id]
        assert second.removal_blocked is False
        assert len(others) == 9

    def test_a_video_that_comes_back_resets_its_misses(self, episode):
        from podcast.services.youtube_refresh import refresh_all

        Episode.objects.filter(pk=episode.pk).update(youtube_missing_count=1)
        refresh_all(fetch=lambda ids: {i: _video(i) for i in ids})
        episode.refresh_from_db()
        assert episode.youtube_missing_count == 0

    def test_too_many_missing_at_once_blocks_removal(self, channel, episode):
        from podcast.services.youtube_refresh import refresh_all

        Episode.objects.create(channel=channel, youtube_id="stillhere01", title="x")
        Episode.objects.filter(pk=episode.pk).update(youtube_missing_count=1)

        result = refresh_all(fetch=lambda ids: {"stillhere01": _video("stillhere01")})

        assert result.to_remove == [episode.youtube_id]
        assert result.removal_blocked is True  # 1 of 2 missing = 50% > 20%

    def test_the_command_removes_an_episode_gone_twice(
        self, channel, episode, monkeypatch, settings, tmp_path
    ):
        from django.core.management import call_command

        import podcast.data as exclusion
        from podcast.ingestion import youtube_api

        settings.YOUTUBE_API_KEY = "test-key"
        # 🚨 Never the repo's real exclusion list: the removal appends to it.
        # (Patching the FILE, not the function - stubbing `add_removed_episodes`
        # before `remove_episodes` is first imported leaks the stub into that
        # module for the rest of the session.)
        removed_file = tmp_path / "removed-episodes.txt"
        monkeypatch.setattr(exclusion, "REMOVED_EPISODES_FILE", removed_file)
        for i in range(9):
            Episode.objects.create(channel=channel, youtube_id=f"keep{i:07d}", title=f"e{i}")
        monkeypatch.setattr(
            youtube_api,
            "video_details",
            lambda ids: {i: _video(i) for i in ids if i != episode.youtube_id},
        )

        # `--no-search`: a test must never touch the local dev Meilisearch.
        args = ["--backup-dir", str(tmp_path), "--no-search"]
        call_command("refresh_youtube_data", *args)
        assert Episode.objects.filter(pk=episode.pk).exists()

        call_command("refresh_youtube_data", *args, "--no-remove")
        assert Episode.objects.filter(pk=episode.pk).exists()

        call_command("refresh_youtube_data", *args)
        assert not Episode.objects.filter(pk=episode.pk).exists()
        assert Episode.objects.count() == 9
        assert any(path.name.endswith(".backup.json") for path in tmp_path.iterdir())
        assert episode.youtube_id in exclusion.removed_episode_ids()


# ===========================================================================
# Finding 18 - the public health endpoint never echoes an exception
# ===========================================================================


def test_health_never_returns_raw_exception_text(client, monkeypatch):
    from config import api as api_module

    def broken():
        try:
            raise RuntimeError("could not connect to server at db.internal.railway:5432")
        except RuntimeError:
            return api_module.DependencyStatus(ok=False, detail=api_module.UNREACHABLE)

    monkeypatch.setattr(api_module, "_check_database", broken)
    body = client.get(f"{BASE}/health").content.decode()
    assert "railway" not in body

    # And the real check, broken at the cursor, answers the fixed string.
    class Boom:
        def __enter__(self):
            raise RuntimeError("host=db.internal.railway port=5432")

        def __exit__(self, *exc):
            return False

    monkeypatch.undo()
    monkeypatch.setattr(api_module.connection, "cursor", lambda: Boom())
    status = api_module._check_database()
    assert status.ok is False
    assert status.detail == "unreachable"


def test_make_user_fixture_still_matches_provisioning():
    """Guard for this file's fixtures: `make_user` rows look like provisioned ones."""
    user = make_user("carol")
    assert user.profile.clerk_user_id == "dev_carol"

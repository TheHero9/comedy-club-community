"""Account erasure and data export (GDPR Art. 15, 17 and 20).

🚨 Legal audit 2026-12-23, finding 3. Until this module there was no way for a
member to delete their account or get a copy of their data from the app, and
deleting a user in Clerk left the Django row (and the other way round).

Three callers share `delete_account`:
- `DELETE /api/me` - the member, from /me, which also deletes the Clerk account;
- the Clerk `user.deleted` webhook - the account was deleted in Clerk (by the
  member through Clerk, or by the owner in the dashboard), so only the local
  half is left to do;
- an admin, from a shell, for a request that arrived by email.

What happens to each kind of row is decided by `on_delete` in models.py, and
it is spelled out in the privacy policy, so the two must move together:
- CASCADE (deleted): profile, ratings, watch log, favourites, private labels,
  comments, memberships (and their screenshot files), topic votes, moderation
  decisions about the account;
- SET_NULL (kept, no longer linked to anyone): moments, topic labels added,
  cast proposals, reports filed, participants added. They are part of an
  episode page other people built on, and with the link gone they are no longer
  personal data about the member. ⚠️ Owner decision whether to delete these too
  (audit finding 3, "anonymise or delete moments and labels on erasure").
"""

from __future__ import annotations

import logging
from dataclasses import dataclass

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from podcast.auth import clerk_api
from podcast.models import (
    ChannelMembership,
    Comment,
    EpisodeParticipant,
    EpisodeTopic,
    EpisodeTopicVote,
    Favorite,
    ModerationDecision,
    Moment,
    ParticipantProposal,
    PersonalTag,
    Rating,
    Report,
    UserProfile,
    WatchEvent,
)

logger = logging.getLogger("podcast")


@dataclass
class DeletionResult:
    local_deleted: bool
    identity_provider_deleted: bool


def delete_account(user, *, delete_in_identity_provider: bool = True) -> DeletionResult:
    """Erase one account. Idempotent on the identity-provider side.

    Scores are recomputed afterwards, because ratings and topic votes are
    denormalised onto episodes and labels: without it a deleted member's 10s
    would keep counting until the hourly sweep (and production runs no sweep).
    """
    profile = UserProfile.objects.filter(user=user).first()
    clerk_user_id = profile.clerk_user_id if profile else ""

    rated_episode_ids = list(
        Rating.objects.filter(user=user).values_list("episode_id", flat=True)
    )
    voted_topic_ids = list(
        EpisodeTopicVote.objects.filter(user=user).values_list("episode_topic_id", flat=True)
    )
    moment_episode_ids = list(
        Moment.objects.filter(user=user).values_list("episode_id", flat=True)
    )

    # 🔒 Files are not rows: a CASCADE removes the membership but leaves the
    # proof-of-payment screenshot on disk forever. Delete them first.
    for membership in ChannelMembership.objects.filter(user=user).exclude(
        verification_screenshot=""
    ):
        try:
            membership.verification_screenshot.delete(save=False)
        except OSError:  # pragma: no cover - a missing file is already gone
            logger.info("Screenshot for membership %s was already gone", membership.pk)

    with transaction.atomic():
        user.delete()

    _recompute_after_deletion(rated_episode_ids, voted_topic_ids, moment_episode_ids)

    provider_deleted = False
    if delete_in_identity_provider and clerk_user_id and settings.AUTH_BACKEND == "clerk":
        provider_deleted = clerk_api.delete_user(clerk_user_id)
        if not provider_deleted:
            # The local data is gone either way. The log line is the owner's cue
            # to finish the job in the Clerk dashboard.
            logger.warning(
                "Account %s deleted locally, Clerk deletion did not succeed", clerk_user_id
            )

    logger.info("Deleted account for external id %s", clerk_user_id or "(none)")
    return DeletionResult(local_deleted=True, identity_provider_deleted=provider_deleted)


def _recompute_after_deletion(
    episode_ids: list[int], topic_ids: list[int], moment_episode_ids: list[int]
) -> None:
    from podcast.services import scoring
    from podcast.services.indexing import schedule_episode_reindex
    from podcast.services.topics import recompute_topic_score

    if episode_ids:
        scoring.recompute_many(sorted(set(episode_ids)))

    for episode_topic in EpisodeTopic.objects.filter(id__in=set(topic_ids)):
        recompute_topic_score(episode_topic)

    # Moments survive unlinked, but the search document carries them; refresh
    # it so nothing stale about the author is served from the index.
    for episode_id in sorted(set(moment_episode_ids) - set(episode_ids)):
        schedule_episode_reindex(episode_id)


def delete_account_by_external_id(external_id: str) -> bool:
    """The webhook path: the identity provider already deleted its half."""
    profile = UserProfile.objects.select_related("user").filter(
        clerk_user_id=external_id
    ).first()
    if profile is None:
        return False
    delete_account(profile.user, delete_in_identity_provider=False)
    return True


# ---------------------------------------------------------------------------
# Export (GDPR Art. 15 and 20)
# ---------------------------------------------------------------------------


def _episode(row) -> dict:
    episode = row.episode
    return {"youtube_id": episode.youtube_id, "title": episode.title}


def export_account(user) -> dict:
    """Everything stored about one account, as plain JSON.

    🔒 Only the actor's own rows. Content of OTHER people (the episode a rating
    belongs to is public catalogue data, so its id and title are included for
    context, nothing more).
    """
    profile = UserProfile.objects.filter(user=user).first()

    reports = Report.objects.filter(reporter=user).select_related("content_type")

    return {
        "exported_at": timezone.now().isoformat(),
        "format": "comedy-club-community account export v1",
        "account": {
            "username": user.get_username(),
            "email": user.email,
            "date_joined": user.date_joined.isoformat(),
            "is_active": bool(user.is_active),
        },
        "profile": (
            {
                "sign_in_id": profile.clerk_user_id,
                "display_name": profile.display_name,
                "display_name_is_custom": profile.display_name_is_custom,
                "handle": profile.handle,
                "avatar_url": profile.avatar_url,
                "avatar_key": profile.avatar_key,
                "bio": profile.bio,
                "role": profile.role,
                "created_at": profile.created_at.isoformat(),
            }
            if profile
            else None
        ),
        "memberships": [
            {
                "channel": membership.channel.name,
                "member_since": _iso(membership.member_since),
                "renewal_day": membership.renewal_day,
                "tier": membership.tier,
                "is_verified": membership.is_verified,
                "verified_at": _iso(membership.verified_at),
                "has_screenshot": bool(membership.verification_screenshot),
                "created_at": _iso(membership.created_at),
            }
            for membership in ChannelMembership.objects.filter(user=user).select_related(
                "channel"
            )
        ],
        "ratings": [
            {
                "episode": _episode(rating),
                "score": rating.score,
                "created_at": _iso(rating.created_at),
                "updated_at": _iso(rating.updated_at),
            }
            for rating in Rating.objects.filter(user=user).select_related("episode")
        ],
        "watch_log": [
            {"episode": _episode(event), "watched_on": _iso(event.watched_on), "note": event.note}
            for event in WatchEvent.objects.filter(user=user).select_related("episode")
        ],
        "favorites": [
            {"episode": _episode(favorite), "created_at": _iso(favorite.created_at)}
            for favorite in Favorite.objects.filter(user=user).select_related("episode")
        ],
        "private_labels": [
            {"episode": _episode(tag), "text": tag.text}
            for tag in PersonalTag.objects.filter(user=user).select_related("episode")
        ],
        "comments": [
            {
                "episode": _episode(comment),
                "body": comment.body,
                "is_spoiler": comment.is_spoiler,
                "is_hidden": comment.is_hidden,
                "created_at": _iso(comment.created_at),
                "edited_at": _iso(comment.edited_at),
            }
            for comment in Comment.objects.filter(user=user).select_related("episode")
        ],
        "moments": [
            {
                "episode": _episode(moment),
                "timestamp_sec": moment.timestamp_sec,
                "label": moment.label,
                "created_at": _iso(moment.created_at),
            }
            for moment in Moment.objects.filter(user=user).select_related("episode")
        ],
        "topic_labels_added": [
            {
                "episode": _episode(label),
                "topic": label.topic.name if label.topic_id else "",
                "created_at": _iso(label.created_at),
            }
            for label in EpisodeTopic.objects.filter(added_by=user).select_related(
                "episode", "topic"
            )
        ],
        "topic_votes": [
            {
                "episode": _episode(vote.episode_topic),
                "topic": vote.episode_topic.topic.name if vote.episode_topic.topic_id else "",
                "value": vote.value,
                "created_at": _iso(vote.created_at),
            }
            for vote in EpisodeTopicVote.objects.filter(user=user).select_related(
                "episode_topic__episode", "episode_topic__topic"
            )
        ],
        "cast_proposals": [
            {
                "episode": _episode(proposal),
                "proposed_name": proposal.proposed_name,
                "role": proposal.role,
                "status": proposal.status,
                "created_at": _iso(proposal.created_at),
            }
            for proposal in ParticipantProposal.objects.filter(proposed_by=user).select_related(
                "episode"
            )
        ],
        "participants_added": [
            {"episode": _episode(row), "person": row.person.name, "role": row.role}
            for row in EpisodeParticipant.objects.filter(added_by=user).select_related(
                "episode", "person"
            )
        ],
        "reports": [
            {
                "category": report.category,
                "reason": report.reason,
                "target_type": report.content_type.model if report.content_type_id else None,
                "target_id": report.object_id,
                "status": report.status,
                "resolution_note": report.resolution_note,
                "created_at": _iso(report.created_at),
                "resolved_at": _iso(report.resolved_at),
            }
            for report in reports
        ],
        "moderation_decisions": [
            {
                "action": decision.action,
                "ground": decision.ground,
                "statement": decision.statement,
                "content_excerpt": decision.content_excerpt,
                "created_at": _iso(decision.created_at),
            }
            for decision in ModerationDecision.objects.filter(user=user)
        ],
    }


def _iso(value) -> str | None:
    return value.isoformat() if value else None

"""Moderator take-downs and the statement of reasons they owe (DSA Art. 17).

🚨 Legal audit 2026-12-23, finding 5. Hiding a comment, removing someone
else's moment or label, and suspending an account all used to happen with no
record the affected person could read. Every one of those paths now goes
through `record_decision`, so the member finds a statement on /me (or, for a
suspension, the admin emails it from the row in Django Admin).

Removing your OWN content is not moderation and records nothing.
"""

from __future__ import annotations

from ninja.errors import HttpError

from podcast.models import Comment, EpisodeTopic, ModerationDecision, Moment, Report

#: How much of the removed text is kept, so the statement can say WHICH item.
EXCERPT_CHARS = 300


def clean_ground(value: str | None) -> str:
    value = (value or "").strip().lower()
    if value not in ModerationDecision.Ground.values:
        return ModerationDecision.Ground.TERMS
    return value


def record_decision(
    *,
    user,
    action: str,
    ground: str = ModerationDecision.Ground.TERMS,
    statement: str = "",
    excerpt: str = "",
    report: Report | None = None,
    decided_by=None,
) -> ModerationDecision | None:
    """One statement of reasons. No affected account (an anonymised row) means
    there is nobody to tell, so nothing is recorded."""
    if user is None:
        return None
    return ModerationDecision.objects.create(
        user=user,
        action=action,
        ground=clean_ground(ground),
        statement=(statement or "").strip()[:1000],
        content_excerpt=(excerpt or "").strip()[:EXCERPT_CHARS],
        report=report,
        decided_by=decided_by,
    )


def hide_comment(comment: Comment, *, moderator, ground="terms", statement="", report=None):
    comment.is_hidden = True
    comment.save(update_fields=["is_hidden"])
    return record_decision(
        user=comment.user,
        action=ModerationDecision.Action.HIDE_COMMENT,
        ground=ground,
        statement=statement,
        excerpt=comment.body,
        report=report,
        decided_by=moderator,
    )


def remove_moment(moment: Moment, *, moderator, ground="terms", statement="", report=None):
    from podcast.services.indexing import schedule_episode_reindex

    author, label, episode_id = moment.user, moment.label, moment.episode_id
    moment.delete()
    schedule_episode_reindex(episode_id)
    return record_decision(
        user=author,
        action=ModerationDecision.Action.REMOVE_MOMENT,
        ground=ground,
        statement=statement,
        excerpt=label,
        report=report,
        decided_by=moderator,
    )


def remove_label(label: EpisodeTopic, *, moderator, ground="terms", statement="", report=None):
    from podcast.services.indexing import schedule_episode_reindex

    author = label.added_by
    text = label.topic.name if label.topic_id else ""
    episode_id = label.episode_id
    label.delete()
    schedule_episode_reindex(episode_id)
    return record_decision(
        user=author,
        action=ModerationDecision.Action.REMOVE_LABEL,
        ground=ground,
        statement=statement,
        excerpt=text,
        report=report,
        decided_by=moderator,
    )


def take_down_reported(report: Report, *, moderator, ground: str, statement: str):
    """Remove what a report points at, and tell its author why.

    🚨 Only community content can be taken down from the queue. An episode is
    catalogue data (removed with `manage.py remove_episodes`), a rating is
    private, and a profile is handled by suspending the account - so those
    answer 422 rather than silently resolving with nothing removed.
    """
    target = report.target if report.content_type_id else None
    if target is None:
        raise HttpError(404, "The reported item no longer exists")

    if isinstance(target, Comment):
        return hide_comment(
            target, moderator=moderator, ground=ground, statement=statement, report=report
        )
    if isinstance(target, Moment):
        return remove_moment(
            target, moderator=moderator, ground=ground, statement=statement, report=report
        )
    if isinstance(target, EpisodeTopic):
        return remove_label(
            target, moderator=moderator, ground=ground, statement=statement, report=report
        )
    raise HttpError(
        422,
        "Only a comment, a moment or a topic label can be removed from the queue. "
        "Suspend the account for a profile report.",
    )

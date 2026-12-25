"""Search-index invalidation helpers.

🚨 The ONE place application code asks for a re-index. Call sites use these instead
of touching podcast.search directly, so:

  - indexing always goes through a Celery task, so CLI and requests share one path
  - a Meilisearch outage can never break a rating, a comment or an ingestion run
  - CELERY_TASK_ALWAYS_EAGER=True runs that task inline. That is dev, and since
    2026-10-30 PRODUCTION too (no worker; specs/27-lean-production/). An eager
    task that fails raises `Retry` once out of `.delay()` - the `except` in every
    helper below is what keeps that out of the member's request. Never narrow it.

⚡ In a serving process (gunicorn) the task runs on the background queue AFTER the
transaction commits, so a member never waits for Meilisearch. See background.py.

⚠️ Never call podcast.search.index_episode() from a view.
"""

from __future__ import annotations

import logging

from django.conf import settings
from django.db import transaction

from podcast.services.background import jobs

logger = logging.getLogger("podcast")


def indexing_enabled() -> bool:
    """⚠️ Off in tests.

    CELERY_TASK_ALWAYS_EAGER is True in dev, so a queued task runs INLINE. With
    retry_backoff and max_retries=5, a Meilisearch outage would otherwise stall
    every rating write for ~30s inside the request. Unit tests must also not need a
    running search engine.
    """
    return getattr(settings, "SEARCH_INDEXING_ENABLED", True)


def _dispatch(task_name: str, object_id: int) -> None:
    """Run one indexing task, off the request when there is a queue. Never raises.

    🚨 `on_commit` on the queued path: the thread has its own connection, so before
    the commit it would read the OLD row and index that.
    """
    if not indexing_enabled() or not object_id:
        return
    try:
        if jobs.running:
            transaction.on_commit(lambda: jobs.submit(task_name, object_id))
            return

        from podcast import tasks

        getattr(tasks, task_name).delay(object_id)
    except Exception:
        # Search freshness is never worth failing a user's write for.
        # `manage.py reindex` repairs whatever a dropped task missed.
        logger.warning("Could not queue %s for %s", task_name, object_id, exc_info=True)


def schedule_episode_reindex(episode_or_id) -> None:
    """Queue a re-index for one episode. Never raises into the caller."""
    _dispatch("reindex_episode", getattr(episode_or_id, "pk", episode_or_id))


def schedule_episode_removal(episode_id: int) -> None:
    _dispatch("remove_episode_from_index", episode_id)


def schedule_channel_reindex(channel_id: int) -> None:
    _dispatch("reindex_channel", channel_id)


def schedule_transcript_reindex(episode_id: int) -> None:
    """Queue a re-index of one episode's transcript segments.

    Separate from `schedule_episode_reindex` because they write to different
    indexes: storing a transcript changes nothing in the `episodes` document.
    """
    _dispatch("reindex_transcript", episode_id)


def schedule_transcript_removal(episode_id: int) -> None:
    _dispatch("remove_transcript_from_index", episode_id)

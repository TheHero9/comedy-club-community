"""Keep stored YouTube API data inside the 30-day rule (legal audit 2026-12-23, finding 7).

🚨 The YouTube API Developer Policies (III.E.4) let an API client store API data
for at most 30 days; after that it must be refreshed or deleted. Production has
had no scheduled sync since 2026-10-30, and the manual sync only re-reads the
newest uploads, so titles, descriptions and counts of older episodes aged past
the limit. Videos deleted or made private on YouTube stayed in the catalogue
indefinitely, because `video_details` treats an absent id as "unknown".

`refresh_all` re-reads EVERY stored id with `videos.list` (50 per call, 1 quota
unit each: about 40 units for the whole catalogue) and:
- rewrites title, description and the three counts, and stamps
  `youtube_checked_at`;
- counts a miss for an id the API no longer returns. Two misses in a row
  (two separate runs) and the episode is removed - with a backup, from search
  too, through the same path as `manage.py remove_episodes`.

🔒 Safety rails, because a bad API key or an outage looks exactly like "every
video was deleted":
- an empty answer for a non-empty catalogue aborts the run before any write;
- if more than `MAX_MISSING_SHARE` of the ids are missing, misses are still
  counted but nothing is removed, and the run says so.

⚠️ Members-only videos ARE returned by `videos.list` (measured 2026-08-13), so
they are refreshed, not removed. `availability` is never written here - the
API cannot state it (see ingestion/youtube_api.py).

⚠️ A removed episode takes its transcript with it (Django cascade). Transcripts
of videos that still exist are not touched: whether to keep the transcript
feature at all is an owner decision (audit finding 2).

Run monthly: `python manage.py refresh_youtube_data` (production has no Celery
beat; see the command's docstring).
"""

from __future__ import annotations

import logging
from dataclasses import dataclass, field

from django.db.models import F
from django.utils import timezone

from podcast.ingestion import youtube_api
from podcast.models import Episode
from podcast.services.ingestion import _parse_date

logger = logging.getLogger("podcast")

#: Consecutive runs a video must be missing before its episode is removed.
MISSES_BEFORE_REMOVAL = 2

#: Above this share of missing ids, assume the API is lying and remove nothing.
MAX_MISSING_SHARE = 0.2

#: The fields `videos.list` owns and this rewrites on every run. Never
#: `availability` (the API cannot state it). `upload_date` and `duration_sec`
#: are refreshed too, but only when the answer carries them: a missing value is
#: "unknown", never a reason to null a good row.
REFRESHED_FIELDS = (
    "title",
    "description",
    "view_count",
    "like_count",
    "yt_comment_count",
    "upload_date",
    "duration_sec",
)


class RefreshError(Exception):
    """The run was stopped before writing anything."""


@dataclass
class RefreshResult:
    checked: int = 0
    refreshed: int = 0
    text_changed: int = 0
    missing: list[str] = field(default_factory=list)
    to_remove: list[str] = field(default_factory=list)
    removal_blocked: bool = False


def refresh_all(*, dry_run: bool = False, fetch=None) -> RefreshResult:
    """Refresh every stored episode from the YouTube Data API. See module doc.

    `fetch` is resolved at call time (not as a default argument), so a test or
    a caller that swaps `youtube_api.video_details` is actually honoured.
    """
    fetch = fetch or youtube_api.video_details
    episodes = list(
        Episode.objects.only("id", "youtube_id", "youtube_missing_count", *REFRESHED_FIELDS)
        .order_by(F("youtube_checked_at").asc(nulls_first=True), "id")
    )
    result = RefreshResult(checked=len(episodes))
    if not episodes:
        return result

    details = fetch([episode.youtube_id for episode in episodes])
    if not details:
        raise RefreshError(
            f"The API returned no videos for {len(episodes)} stored ids. "
            "That is a key, quota or network problem, not a catalogue that vanished - "
            "nothing was changed."
        )

    now = timezone.now()
    reindex_ids: list[int] = []

    for episode in episodes:
        data = details.get(episode.youtube_id)
        if data is None:
            result.missing.append(episode.youtube_id)
            misses = episode.youtube_missing_count + 1
            if misses >= MISSES_BEFORE_REMOVAL:
                result.to_remove.append(episode.youtube_id)
            if not dry_run:
                Episode.objects.filter(pk=episode.pk).update(
                    youtube_missing_count=misses, youtube_checked_at=now
                )
            continue

        updates = {
            "title": (data.get("title") or episode.title)[:300],
            "description": data.get("description") or "",
            "view_count": data.get("view_count"),
            "like_count": data.get("like_count"),
            "yt_comment_count": data.get("yt_comment_count"),
            "youtube_checked_at": now,
            "youtube_missing_count": 0,
        }
        upload_date = _parse_date(data.get("upload_date"))
        if upload_date:
            updates["upload_date"] = upload_date
        if data.get("duration_sec"):
            updates["duration_sec"] = data["duration_sec"]
        if updates["title"] != episode.title or updates["description"] != episode.description:
            result.text_changed += 1
            reindex_ids.append(episode.pk)
        result.refreshed += 1
        if not dry_run:
            # `.update()`, not `.save()`: save() would bump `updated_at` on every
            # row and re-run slug logic; the slug must not follow a title edit
            # (it is part of channel URLs).
            Episode.objects.filter(pk=episode.pk).update(**updates)

    if len(result.missing) > MAX_MISSING_SHARE * len(episodes):
        result.removal_blocked = True
        logger.warning(
            "YouTube refresh: %s of %s ids missing - over the %.0f%% guard, removing nothing",
            len(result.missing),
            len(episodes),
            MAX_MISSING_SHARE * 100,
        )

    if not dry_run and reindex_ids:
        from podcast.services.indexing import schedule_episode_reindex

        for pk in reindex_ids:
            schedule_episode_reindex(pk)

    return result

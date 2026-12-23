"""Celery application.

Tasks are thin wrappers over podcast/services/ - never put logic in a task body, so
the management command and the scheduler always run identical code.

🚨 PRODUCTION RUNS NO WORKER AND NO BEAT since 2026-10-30 (cost cut,
specs/27-lean-production/). There, tasks execute inline (CELERY_TASK_ALWAYS_EAGER)
and the schedule below never fires: the score sweep is not needed (ratings
recompute on write) and keep-warm runs inside gunicorn instead. The schedule stays
for `docker compose --profile workers`, which still exercises the queue locally.
"""

import os

from celery import Celery
from celery.schedules import crontab

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.dev")

app = Celery("comedy_club")
app.config_from_object("django.conf:settings", namespace="CELERY")
app.autodiscover_tasks()

app.conf.beat_schedule = {
    # 🚨 The daily channel sync is DELIBERATELY NOT SCHEDULED (owner decision,
    # 2026-08-15). 100 promo clips and stand-up excerpts were reviewed and
    # deleted from the catalogue; ingestion is `update_or_create(youtube_id=...)`,
    # so a scheduled sync would recreate every one of them the next morning and
    # silently undo that pass. Re-enabling this entry without an exclusion list
    # first WILL resurrect them - see `remove_episodes` and tmp/to-remove.txt.
    #
    # New episodes are pulled deliberately instead: `manage.py sync_new_episodes`.
    # The trade-off is a catalogue that goes stale until someone runs it.
    # Self-healing score sweep. Ratings recompute on write, so this only repairs
    # drift from a missed signal or a verification change - hourly is plenty.
    "recompute-scores-hourly": {
        "task": "podcast.recompute_all_scores",
        "schedule": crontab(minute=20),
    },
    # ❌ The two NIGHTLY full index rebuilds are gone (2026-10-30). Each lifted
    # Meilisearch from 0.93 GB to 2.65 GB for ~10 hours a day - about $5 a month
    # to re-index content that had not changed. Writes index themselves through
    # services/indexing.py, `sync_new_episodes` and `remove_episodes` index
    # synchronously and check the counts, and `manage.py reindex` rebuilds both
    # from Postgres whenever a count disagrees.
    # 🚨 Keeps both Meilisearch indexes RESIDENT. Not a health check - the
    # health endpoint answered fine 30 seconds before the 2026-08-18 incident,
    # because a healthy server and a paged-in index are different claims. See
    # podcast/search/warm.py for the 5ms-of-work-inside-14.5s-of-waiting log
    # line that this exists for.
    #
    # Every 4 minutes: often enough that the transcript index has no quiet
    # stretch to be evicted in, cheap enough that it is one round trip and a
    # single-digit-millisecond count. On the WORKER, not in a request - the page
    # cache it warms lives in the Meilisearch container, so it does not matter
    # who asks.
    "warm-search-indexes": {
        "task": "podcast.warm_search_indexes",
        "schedule": crontab(minute="*/4"),
    },
    # 🚨 YouTube API Developer Policies III.E.4: stored API data must be
    # refreshed or deleted within 30 days (legal audit 2026-12-23, finding 7).
    # ⚠️ Production runs NO beat, so there the owner runs
    # `manage.py refresh_youtube_data` monthly by hand (see its docstring).
    "refresh-youtube-data-monthly": {
        "task": "podcast.refresh_youtube_data",
        "schedule": crontab(minute=10, hour=4, day_of_month=1),
    },
}


@app.task(bind=True)
def debug_task(self):
    print(f"Request: {self.request!r}")

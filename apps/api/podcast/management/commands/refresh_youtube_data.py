"""Refresh every stored episode from the YouTube Data API; remove videos that are gone.

    python manage.py refresh_youtube_data --dry-run     # report only, write nothing
    python manage.py refresh_youtube_data               # refresh + remove gone videos
    python manage.py refresh_youtube_data --no-remove   # refresh + count misses only

🚨 The YouTube API Developer Policies (III.E.4) allow stored API data for 30
days at most. Run this AT LEAST MONTHLY (legal audit 2026-12-23, finding 7).
Production runs no Celery beat (specs/27-lean-production), so run it the same
way as the episode sync, against production from the owner's machine:

    cd apps/api && scripts/with-prod.sh python manage.py refresh_youtube_data

It costs about 40 quota units for the whole catalogue (of 10,000 a day).

A video the API no longer returns is counted as a miss; on its SECOND
consecutive miss the episode is removed through `remove_episodes` (backup JSON
first, both search indexes cleaned, id added to the exclusion list). Logic and
safety rails live in podcast/services/youtube_refresh.py.
"""

from __future__ import annotations

from pathlib import Path

from django.conf import settings
from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError
from django.utils import timezone

from podcast.ingestion.youtube_api import YouTubeAPIError
from podcast.services.youtube_refresh import MISSES_BEFORE_REMOVAL, RefreshError, refresh_all


class Command(BaseCommand):
    help = "Refresh stored YouTube API data (30-day rule) and remove videos gone from YouTube."

    def add_arguments(self, parser):
        parser.add_argument(
            "--dry-run", action="store_true", help="Report what would change, write nothing"
        )
        parser.add_argument(
            "--no-remove",
            action="store_true",
            help="Refresh and count misses, but never remove an episode",
        )
        parser.add_argument(
            "--no-search",
            action="store_true",
            help="Passed to remove_episodes: leave Meilisearch alone (reindex later)",
        )
        parser.add_argument(
            "--backup-dir",
            default=None,
            help="Where the id list and the removal backup go (default: <repo>/tmp/youtube-refresh)",
        )

    def handle(self, *args, **options):
        if not settings.YOUTUBE_API_KEY:
            raise CommandError("YOUTUBE_API_KEY is not set - nothing can be refreshed")

        dry_run = options["dry_run"]
        try:
            result = refresh_all(dry_run=dry_run)
        except (RefreshError, YouTubeAPIError) as exc:
            raise CommandError(str(exc)) from exc

        self.stdout.write(f"checked:      {result.checked}")
        self.stdout.write(f"refreshed:    {result.refreshed}")
        self.stdout.write(f"title / description changed: {result.text_changed}")
        self.stdout.write(f"missing now:  {len(result.missing)}")
        if result.missing:
            self.stdout.write(f"  {', '.join(result.missing[:20])}{' ...' if len(result.missing) > 20 else ''}")
        self.stdout.write(
            f"missing {MISSES_BEFORE_REMOVAL} runs in a row (to remove): {len(result.to_remove)}"
        )

        if dry_run:
            self.stdout.write("DRY RUN: nothing was written")
            return
        if not result.to_remove:
            return
        if result.removal_blocked:
            self.stdout.write(
                self.style.WARNING(
                    "Too many videos missing at once - that looks like an API problem. "
                    "Misses were counted, nothing was removed. Check the key and re-run."
                )
            )
            return
        if options["no_remove"]:
            self.stdout.write("--no-remove: leaving them in place")
            return

        backup_dir = Path(
            options["backup_dir"] or (settings.BASE_DIR.parent.parent / "tmp" / "youtube-refresh")
        ).expanduser()
        backup_dir.mkdir(parents=True, exist_ok=True)
        stamp = timezone.now().strftime("%Y%m%d-%H%M%S")
        ids_file = backup_dir / f"gone-from-youtube-{stamp}.txt"
        ids_file.write_text(
            "\n".join(f"{youtube_id}  # not returned by videos.list twice" for youtube_id in result.to_remove)
            + "\n",
            encoding="utf-8",
        )
        self.stdout.write(f"removing {len(result.to_remove)} episode(s), id list: {ids_file}")
        extra = ["--no-search"] if options["no_search"] else []
        call_command("remove_episodes", str(ids_file), "--yes", *extra, stdout=self.stdout)

"""A small in-process queue for work a member should not wait for.

⚡ Production has no Celery worker, so tasks run inline (see indexing.py). That put
the Meilisearch round trips inside every approval, rating and moment. This moves
them onto one daemon thread per gunicorn worker: the response leaves first.

🚨 Started ONLY by `gunicorn.conf.py`. A management command, a test or `runserver`
never starts it, so there the work still runs inline and `sync_new_episodes` can
close on real counts.

⚠️ In memory, so a hard kill loses what is queued. Same bargain as before: Postgres
is the source of truth and `manage.py reindex` repairs the index. `drain` covers a
normal deploy, which stops the process politely.
"""

from __future__ import annotations

import logging
import queue
import threading
import time
from collections.abc import Callable

logger = logging.getLogger("podcast")

Job = tuple[str, int]


class BackgroundQueue:
    """One thread, first in first out, with duplicate waiting jobs collapsed."""

    def __init__(self, handler: Callable[[str, int], None]):
        self._handler = handler
        self._queue: queue.Queue[Job] = queue.Queue()
        self._waiting: set[Job] = set()
        self._lock = threading.Lock()
        self._thread: threading.Thread | None = None

    @property
    def running(self) -> bool:
        return self._thread is not None and self._thread.is_alive()

    def start(self) -> None:
        if self.running:
            return
        self._thread = threading.Thread(target=self._loop, name="background-jobs", daemon=True)
        self._thread.start()

    def submit(self, name: str, object_id: int) -> None:
        job = (name, object_id)
        with self._lock:
            # Ten approvals on one episode are one re-index, not ten.
            if job in self._waiting:
                return
            self._waiting.add(job)
        self._queue.put(job)

    def drain(self, timeout: float) -> bool:
        """Wait for queued work, up to `timeout`. Returns whether all of it ran."""
        deadline = time.monotonic() + timeout
        while self._queue.unfinished_tasks:
            if not self.running or time.monotonic() >= deadline:
                return False
            time.sleep(0.02)
        return True

    def _loop(self) -> None:
        from django.db import close_old_connections

        while True:
            job = self._queue.get()
            # 🚨 Un-marked BEFORE it runs: a write that lands while this job is
            # already reading the row must be able to queue another one.
            with self._lock:
                self._waiting.discard(job)
            try:
                close_old_connections()
                self._handler(*job)
            except Exception:  # noqa: BLE001 - one bad job must not end the thread
                logger.warning("Background job %s(%s) failed", *job, exc_info=True)
            finally:
                close_old_connections()
                self._queue.task_done()


def _run_task(name: str, object_id: int) -> None:
    from podcast import tasks

    getattr(tasks, name).delay(object_id)


jobs = BackgroundQueue(_run_task)

"""The in-process queue that moves search indexing off the request."""

import threading

import pytest
from django.db import transaction

from podcast.services import indexing
from podcast.services.background import BackgroundQueue


def test_waiting_duplicates_collapse_and_a_failure_does_not_stop_the_thread():
    ran, gate, started = [], threading.Event(), threading.Event()

    def handler(name, object_id):
        started.set()
        gate.wait(5)
        ran.append(object_id)
        if object_id == 1:
            raise RuntimeError("search is down")

    jobs = BackgroundQueue(handler)
    jobs.start()
    jobs.submit("reindex", 1)
    assert started.wait(5)
    # 1 is running, not waiting, so a newer write queues it again - once.
    for object_id in (1, 1, 2, 2):
        jobs.submit("reindex", object_id)
    gate.set()

    assert jobs.drain(5) is True
    assert ran == [1, 1, 2]


class _Recorder:
    running = True

    def __init__(self):
        self.jobs = []

    def submit(self, name, object_id):
        self.jobs.append((name, object_id))


@pytest.mark.django_db(transaction=True)
def test_indexing_waits_for_the_commit_and_skips_a_rollback(settings, monkeypatch):
    settings.SEARCH_INDEXING_ENABLED = True
    recorder = _Recorder()
    monkeypatch.setattr(indexing, "jobs", recorder)

    with transaction.atomic():
        indexing.schedule_episode_reindex(7)
        assert recorder.jobs == []
    assert recorder.jobs == [("reindex_episode", 7)]

    with pytest.raises(RuntimeError), transaction.atomic():
        indexing.schedule_episode_reindex(8)
        raise RuntimeError
    assert recorder.jobs == [("reindex_episode", 7)]

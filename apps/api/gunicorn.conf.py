"""Gunicorn settings. Gunicorn reads `./gunicorn.conf.py` on its own, so whatever
starts it from this directory (the Dockerfile CMD, Railway's start command) picks
this up with no flag. Command-line arguments such as `--workers` still win.
"""

# ⚡ 2 processes x 4 threads, instead of 3 single-request processes.
#
# This API mostly waits (Postgres, Meilisearch, Clerk), and one episode page asks
# it 4-5 things at once. With 3 sync workers, three searches stuck on a cold index
# stopped the WHOLE API until MEILI_TIMEOUT. Measured 2026-12-25 in a container on
# the local data: a request during 3 hung searches 4,802 ms -> 17 ms at worst, and
# memory 245 MB -> 169 MB (Railway bills RAM held).
#
# Database connections stay bounded: one per thread, so 8 at most.
workers = 2
worker_class = "gthread"
threads = 4

# Longer than the proxy in front keeps an idle connection, so the proxy is always
# the side that closes. At the default 2 s it could reuse a connection just as we
# close it, which is a stray 502. An idle connection holds no thread.
keepalive = 75


def post_worker_init(worker):
    """Keep the search indexes warm from this worker. See podcast/search/warm.py.

    Here, and not in `AppConfig.ready()`, so that only a serving process runs it:
    `ready()` also fires for every management command and every test run.
    """
    from podcast.search.warm import start_keep_warm_thread
    from podcast.services.background import jobs

    start_keep_warm_thread()
    # Search indexing runs after the response instead of inside it.
    jobs.start()


def worker_exit(server, worker):
    """Finish queued indexing on a normal stop, well inside gunicorn's 30 s grace."""
    from podcast.services.background import jobs

    jobs.drain(timeout=8)

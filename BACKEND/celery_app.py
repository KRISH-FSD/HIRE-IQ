# celery_app.py
# ════════════════════════════════════════════════════════════════
#  HireIQ Celery App — Async Task Queue
#  Broker:  Redis (redis://localhost:6379/0)
#  Backend: Redis (stores task results for polling)
#
#  ⚠️  WINDOWS NOTE: Run worker with --pool=solo (Windows doesn't support fork)
#     celery -A celery_app.celery worker --pool=solo -l info
#
#  ⚠️  OPTIONAL: Install Flower for live task monitoring UI:
#     celery -A celery_app.celery flower --port=5555
# ════════════════════════════════════════════════════════════════
import os
from celery import Celery
from dotenv import load_dotenv

load_dotenv()

REDIS_URL = os.getenv("REDIS_URL", "redis://localhost:6379/0")

# Celery factory — called from app.py to bind to Flask app context
def make_celery(app=None):
    celery = Celery(
        "hireiq",
        broker=REDIS_URL,
        backend=REDIS_URL,
        include=["tasks.interview_tasks"],
    )

    celery.conf.update(
        task_serializer            = "json",
        result_serializer          = "json",
        accept_content             = ["json"],
        task_track_started         = True,           # lets frontend show STARTED vs PENDING
        result_expires             = 3600,           # results live in Redis for 1 hour
        worker_max_tasks_per_child = 200,            # restart worker every 200 tasks (memory safety)
        task_acks_late             = True,           # re-queue if worker dies mid-task
        worker_prefetch_multiplier = 1,              # process one task at a time per worker slot
        task_soft_time_limit       = 90,             # raise SoftTimeLimitExceeded after 90s
        task_time_limit            = 120,            # SIGKILL after 120s (hard limit)
        # Windows: set concurrency to 1 and use solo pool
        # Linux/Mac: can remove these for multi-worker
        worker_concurrency         = int(os.getenv("CELERY_CONCURRENCY", "1")),
    )

    # If we have a Flask app, push tasks inside Flask context so they can
    # access db, config, etc. without explicit app.app_context() blocks.
    if app is not None:
        class ContextTask(celery.Task):
            def __call__(self, *args, **kwargs):
                with app.app_context():
                    return self.run(*args, **kwargs)
        celery.Task = ContextTask

    return celery

# Module-level instance (used by `celery -A celery_app.celery worker …`)
celery = make_celery()

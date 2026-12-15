import os
from celery import Celery
from app.core.config import settings

celery_app = Celery(
    "worker",
    broker=settings.REDIS_URL,
    backend=settings.REDIS_URL,
    include=['app.worker.tasks', 'app.worker.email_tasks', 'app.worker.speech_tasks']
)

celery_app.conf.task_routes = {
    "app.worker.tasks.test_celery": "main-queue",
    "app.worker.tasks.analyze_resume": "ai-queue",
    "app.worker.tasks.transcribe_audio": "ai-queue",
    "app.worker.tasks.evaluate_interview": "ai-queue",
    # Voice work runs only in the separate speech_worker container
    "app.worker.speech_tasks.*": {"queue": "speech"},
}

# Essential for scale: prevent workers from hoarding tasks
celery_app.conf.worker_prefetch_multiplier = 1
# Results are read once by the API right away; don't keep audio in Redis for a day.
celery_app.conf.result_expires = 3600
# If Redis restarts, keep trying instead of crashing the worker.
celery_app.conf.broker_connection_retry_on_startup = True

from celery.schedules import crontab

celery_app.conf.beat_schedule = {
    "sync-external-jobs-every-6-hours": {
        "task": "app.worker.tasks.sync_external_jobs",
        "schedule": crontab(minute=0, hour='*/6'),
    },
    "send-job-recommendations-3-times-weekly": {
        "task": "app.worker.tasks.send_weekly_job_recommendations",
        "schedule": crontab(minute=0, hour=10, day_of_week='mon,wed,fri'),
    },
}

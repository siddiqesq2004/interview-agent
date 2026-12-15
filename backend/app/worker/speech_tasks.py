"""Speech tasks, run only by the speech_worker container (queue "speech").

The API sends each spoken answer / each AI sentence here and waits for the
result. Running speech in its own container means a busy interview can never
slow down logins, dashboards or job pages, and the number of speech processes
is fixed, so the CPU is never overloaded.
"""
import base64
import os
import threading
import time

from celery.signals import worker_process_init

from app.worker.celery_app import celery_app
from app.services import speech

SPEECH_QUEUE = "speech"
READY_KEY = "speech:ready"


def _ready_heartbeat():
    """Tell the API the speech models are loaded (used by the prep page)."""
    import redis
    from app.core.config import settings
    client = redis.Redis.from_url(settings.REDIS_URL)
    while True:
        try:
            client.set(READY_KEY, "1", ex=120)
        except Exception as e:
            print(f"Speech ready heartbeat failed: {e}")
        time.sleep(45)


@worker_process_init.connect
def _warm_models(**_kwargs):
    # Only the speech worker loads the models (the main celery_worker imports
    # this module too, but never consumes the speech queue).
    if os.environ.get("SPEECH_WORKER") == "1":
        try:
            speech.load_models()
            print("Speech models loaded")
            threading.Thread(target=_ready_heartbeat, daemon=True).start()
        except Exception as e:
            print(f"Speech model preload failed (will retry on first use): {e}")


@celery_app.task(name="app.worker.speech_tasks.transcribe", acks_late=True,
                 reject_on_worker_lost=True)
def transcribe(audio_b64: str) -> str:
    return speech.transcribe_bytes(base64.b64decode(audio_b64))


@celery_app.task(name="app.worker.speech_tasks.synthesize", acks_late=True,
                 reject_on_worker_lost=True)
def synthesize(text: str) -> str:
    return speech.text_to_base64_audio(text)


@celery_app.task(name="app.worker.speech_tasks.ping")
def ping() -> bool:
    return speech.models_loaded()

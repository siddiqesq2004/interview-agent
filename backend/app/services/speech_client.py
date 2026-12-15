"""How the API asks for speech work, without blocking other students.

SPEECH_MODE="worker": the job goes to the speech_worker container through the
Redis queue and we wait for the answer asynchronously. If the worker restarts
mid-job (for example during a deploy) the job is picked up again automatically.

SPEECH_MODE="local": the old behaviour, models run inside this process.
"""
import asyncio
import base64
import time

from app.core.config import settings
from app.services import speech

_POLL_SECONDS = 0.25
_redis_client = None


def _use_worker() -> bool:
    return settings.SPEECH_MODE.lower() == "worker"


async def _run_task(task, arg, timeout: int):
    loop = asyncio.get_running_loop()
    result = await loop.run_in_executor(None, lambda: task.apply_async(args=[arg]))
    deadline = time.monotonic() + timeout
    try:
        while True:
            ready = await loop.run_in_executor(None, result.ready)
            if ready:
                return await loop.run_in_executor(None, lambda: result.get(timeout=5, propagate=True))
            if time.monotonic() > deadline:
                raise TimeoutError(f"speech task timed out after {timeout}s")
            await asyncio.sleep(_POLL_SECONDS)
    finally:
        try:
            await loop.run_in_executor(None, result.forget)
        except Exception:
            pass


async def synthesize(text: str) -> str:
    """Base64 WAV of `text`, or "" if speech is unavailable (text is still shown)."""
    if not _use_worker():
        loop = asyncio.get_running_loop()
        return await loop.run_in_executor(None, speech.text_to_base64_audio, text)

    from app.worker.speech_tasks import synthesize as synth_task
    for attempt in range(2):
        try:
            return await _run_task(synth_task, text, settings.SPEECH_TTS_TIMEOUT_SECONDS) or ""
        except TimeoutError as e:
            print(f"TTS via speech worker timed out: {e}")
            return ""
        except Exception as e:
            print(f"TTS via speech worker failed (attempt {attempt + 1}): {e}")
            await asyncio.sleep(1)
    return ""


async def transcribe(audio_bytes: bytes) -> str:
    """Text of a spoken answer."""
    if not _use_worker():
        loop = asyncio.get_running_loop()
        return await loop.run_in_executor(None, speech.transcribe_bytes, audio_bytes)

    from app.worker.speech_tasks import transcribe as stt_task
    payload = base64.b64encode(audio_bytes).decode("ascii")
    last_error = None
    for attempt in range(2):
        try:
            return await _run_task(stt_task, payload, settings.SPEECH_TRANSCRIBE_TIMEOUT_SECONDS)
        except TimeoutError as e:
            # The job may still be running; don't queue a duplicate.
            last_error = e
            break
        except Exception as e:
            last_error = e
            print(f"Transcription via speech worker failed (attempt {attempt + 1}): {e}")
            await asyncio.sleep(1)
    return f"[Transcription Failed]: {last_error}"


def is_ready() -> bool:
    """True when the speech models are loaded and ready."""
    if not _use_worker():
        return speech.models_loaded()
    global _redis_client
    try:
        if _redis_client is None:
            import redis
            _redis_client = redis.Redis.from_url(settings.REDIS_URL, socket_timeout=2)
        return _redis_client.get("speech:ready") is not None
    except Exception:
        return False


def start_preload() -> None:
    """Begin loading models in the background (local mode only; the worker preloads itself)."""
    if _use_worker():
        return
    import threading

    def _load():
        speech.get_whisper_model()
        speech.get_kokoro_pipeline()

    threading.Thread(target=_load, daemon=True).start()

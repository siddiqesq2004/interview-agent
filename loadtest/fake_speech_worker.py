"""Load-test speech worker: same queue and task names as the real one, but
instead of running Whisper/Kokoro it waits a fixed time, so we can test the
waiting room and the rest of the site without the real models.

FAKE_STT_SECONDS / FAKE_TTS_SECONDS set how long each job "takes".
"""
import base64
import os
import time

from app.services import speech

STT = float(os.environ.get("FAKE_STT_SECONDS", "6"))
TTS = float(os.environ.get("FAKE_TTS_SECONDS", "1.5"))

# A tiny valid WAV (silence) so the browser side gets real audio data.
_SILENT_WAV = base64.b64encode(
    b"RIFF$\x00\x00\x00WAVEfmt \x10\x00\x00\x00\x01\x00\x01\x00\xc0]\x00\x00\x80\xbb\x00\x00\x02\x00\x10\x00data\x00\x00\x00\x00"
).decode()


def _fake_transcribe(audio_bytes: bytes) -> str:
    time.sleep(STT)
    return f"This is a simulated answer of {len(audio_bytes)} bytes for the load test."


def _fake_tts(text: str) -> str:
    time.sleep(TTS)
    return _SILENT_WAV


speech.transcribe_bytes = _fake_transcribe
speech.text_to_base64_audio = _fake_tts
speech.load_models = lambda: None
speech.models_loaded = lambda: True

import threading  # noqa: E402
from app.worker import speech_tasks as _st  # noqa: E402
threading.Thread(target=_st._ready_heartbeat, daemon=True).start()

from app.worker.celery_app import celery_app as celery  # noqa: E402  (what `celery -A` loads)

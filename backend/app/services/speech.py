"""Speech engines: Whisper (voice to text) and Kokoro (text to voice).

These are the same models and settings the interview has always used. They are
heavy on CPU and memory, so in production they run only inside the separate
speech_worker container (see app/worker/speech_tasks.py). The API process loads
them only when SPEECH_MODE is "local".
"""
import base64
import io
import os
import tempfile
import threading

from app.core.config import settings

_whisper_model = None
_kokoro_pipeline = None
_load_lock = threading.Lock()


def _limit_threads():
    try:
        import torch
        torch.set_num_threads(max(1, settings.SPEECH_TORCH_THREADS))
    except Exception as e:  # torch missing or already configured
        print(f"Could not set torch threads: {e}")


def get_whisper_model():
    global _whisper_model
    if _whisper_model is None:
        with _load_lock:
            if _whisper_model is None:
                import whisper
                _whisper_model = whisper.load_model("small")
    return _whisper_model


def get_kokoro_pipeline():
    global _kokoro_pipeline
    if _kokoro_pipeline is None:
        with _load_lock:
            if _kokoro_pipeline is None:
                from kokoro import KPipeline
                _kokoro_pipeline = KPipeline(lang_code='a')
    return _kokoro_pipeline


def models_loaded() -> bool:
    return _whisper_model is not None and _kokoro_pipeline is not None


def load_models():
    _limit_threads()
    get_whisper_model()
    get_kokoro_pipeline()


def text_to_base64_audio(text: str) -> str:
    """Spoken WAV audio for `text`, base64 encoded. Returns "" on failure."""
    try:
        pipeline = get_kokoro_pipeline()
        generator = pipeline(text, voice='af_heart', speed=1)

        import soundfile as sf
        import numpy as np

        audio_data = []
        for i, (gs, ps, audio) in enumerate(generator):
            audio_data.append(audio)

        if not audio_data:
            return ""

        combined_audio = np.concatenate(audio_data)
        wav_io = io.BytesIO()
        sf.write(wav_io, combined_audio, 24000, format='WAV')
        wav_io.seek(0)
        return base64.b64encode(wav_io.read()).decode('utf-8')
    except Exception as e:
        print(f"TTS Error: {e}")
        return ""


def transcribe_bytes(audio_bytes: bytes) -> str:
    """Text of a recorded answer (browser webm audio)."""
    with tempfile.NamedTemporaryFile(delete=False, suffix=".webm") as tmp:
        tmp.write(audio_bytes)
        tmp_path = tmp.name
    try:
        whisper_model = get_whisper_model()
        result = whisper_model.transcribe(tmp_path)
        return result["text"].strip()
    except Exception as e:
        return f"[Transcription Failed]: {e}"
    finally:
        try:
            os.remove(tmp_path)
        except OSError:
            pass

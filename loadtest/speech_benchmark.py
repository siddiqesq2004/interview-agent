"""Measure how fast THIS server turns speech into text and text into speech.

Run on the VPS when few students are online (it uses the speech CPU):
  docker exec speech_worker python /app/loadtest_speech_benchmark.py
after copying it in:  docker cp loadtest/speech_benchmark.py speech_worker:/app/loadtest_speech_benchmark.py

It makes a ~45 second spoken answer with Kokoro, then transcribes it with
Whisper using the same settings as live interviews, and prints roughly how
many interviews per hour the server supports.
"""
import base64
import io
import time

from app.services import speech

ANSWER = ("In my final year project I built a placement portal using Python, FastAPI and PostgreSQL. "
          "I designed the database schema, wrote the REST APIs and added caching with Redis, which cut "
          "the page load time by more than half. I also set up Docker so the whole team could run it "
          "the same way, and I wrote tests for the most important flows like login and job applications. ") * 2

speech.load_models()  # same models and thread limit as live interviews

t = time.time()
wav_b64 = speech.text_to_base64_audio(ANSWER)
tts_s = time.time() - t
wav = base64.b64decode(wav_b64)
import soundfile as sf
audio_s = sf.info(io.BytesIO(wav)).duration
print(f"Text to speech: {audio_s:.0f}s of audio made in {tts_s:.1f}s")

with open("/tmp/bench.wav", "wb") as f:
    f.write(wav)


import os

t0 = time.time()
speech.get_whisper_model().transcribe("/tmp/bench.wav")
stt_s = time.time() - t0
print(f"Speech to text: {audio_s:.0f}s of audio transcribed in {stt_s:.1f}s (one job, "
      f"{os.environ.get('SPEECH_TORCH_THREADS', '?')} CPU threads)")

# One interview is roughly 5 answers of ~45s and 7 AI sentences of ~12s.
per_interview = 5 * 45 * (stt_s / audio_s) + 7 * 12 * (tts_s / audio_s)
workers = int(os.environ.get("SPEECH_CONCURRENCY", "3"))
print(f"Speech work per interview: ~{per_interview:.0f}s. With {workers} speech processes: "
      f"~{workers * 3600 / per_interview:.0f} interviews per hour at most, "
      f"and an answer waits ~{45 * stt_s / audio_s:.0f}s to be transcribed.")

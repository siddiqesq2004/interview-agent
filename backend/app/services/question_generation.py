"""Ask Claude for the interview questions, and get a usable answer back.

One bad moment (a dropped connection, a busy API, an answer that was cut off)
used to fail the whole interview, so temporary problems are retried here.

Error messages raised from this module are written to the server log. They must
never contain resume text, question text or the API key.
"""
import json
import time
from typing import List

import requests

API_URL = "https://api.anthropic.com/v1/messages"
MODEL = "claude-haiku-4-5-20251001"
QUESTION_COUNT = 5
# Room for five long questions, so the answer is never cut off mid-way.
MAX_TOKENS = 4096
# Waits of 2, 4, 8 and 16 seconds between attempts ride out a short network fault.
MAX_ATTEMPTS = 5
REQUEST_TIMEOUT_SECONDS = 45
# No new attempt starts after this long. With one request on top it stays under
# QUESTION_GENERATION_TIMEOUT_SECONDS, when the prep page gives up.
RETRY_WINDOW_SECONDS = 100
RETRY_STATUSES = {408, 409, 429}

# Makes the API return exactly this JSON shape, with no extra text around it.
OUTPUT_FORMAT = {
    "type": "json_schema",
    "schema": {
        "type": "object",
        "properties": {"questions": {"type": "array", "items": {"type": "string"}}},
        "required": ["questions"],
        "additionalProperties": False,
    },
}


class QuestionGenerationError(Exception):
    def __init__(self, message: str, retry: bool = True):
        super().__init__(message)
        self.retry = retry


def _api_error(response) -> QuestionGenerationError:
    kind = "unknown"
    try:
        kind = response.json()["error"]["type"]
    except (ValueError, KeyError, TypeError):
        pass
    status = response.status_code
    return QuestionGenerationError(
        f"Claude API returned {status} ({kind})",
        retry=status in RETRY_STATUSES or status >= 500,
    )


def _ask_once(api_key: str, system_prompt: str, user_content: str) -> List[str]:
    try:
        response = requests.post(
            API_URL,
            headers={
                "x-api-key": api_key,
                "anthropic-version": "2023-06-01",
                "content-type": "application/json",
            },
            json={
                "model": MODEL,
                "system": system_prompt,
                "max_tokens": MAX_TOKENS,
                "temperature": 0.7,
                "output_config": {"format": OUTPUT_FORMAT},
                "messages": [{"role": "user", "content": user_content}],
            },
            timeout=REQUEST_TIMEOUT_SECONDS,
        )
    except requests.RequestException as e:
        raise QuestionGenerationError(f"Could not reach the Claude API ({type(e).__name__})") from None

    if response.status_code != 200:
        raise _api_error(response)

    try:
        data = response.json()
    except ValueError:
        raise QuestionGenerationError("Claude API returned an unreadable response") from None
    stop_reason = data.get("stop_reason")
    if stop_reason != "end_turn":
        raise QuestionGenerationError(f"Claude stopped early ({stop_reason})")

    text = next((b["text"] for b in data.get("content", []) if b.get("type") == "text"), "")
    try:
        questions = json.loads(text)["questions"]
    except (ValueError, KeyError, TypeError):
        raise QuestionGenerationError("Claude's answer was not the expected JSON") from None

    questions = [q.strip() for q in questions if isinstance(q, str) and q.strip()]
    if len(questions) < QUESTION_COUNT:
        raise QuestionGenerationError(f"Claude wrote {len(questions)} questions instead of {QUESTION_COUNT}")
    return questions[:QUESTION_COUNT]


def generate(api_key: str, system_prompt: str, user_content: str) -> List[str]:
    """Return exactly QUESTION_COUNT questions, or raise QuestionGenerationError."""
    started = time.monotonic()
    for attempt in range(1, MAX_ATTEMPTS + 1):
        try:
            return _ask_once(api_key, system_prompt, user_content)
        except QuestionGenerationError as e:
            print(f"Question generation attempt {attempt} of {MAX_ATTEMPTS} failed: {e}")
            wait = 2 ** attempt
            out_of_time = time.monotonic() - started + wait > RETRY_WINDOW_SECONDS
            if not e.retry or attempt == MAX_ATTEMPTS or out_of_time:
                raise
            time.sleep(wait)

"""Send one request to Claude and get a usable JSON answer back.

One bad moment (a dropped connection, a busy API, an answer that was cut off)
must not fail a student's interview, score or report, so temporary problems are
retried here.

Error messages raised from this module are written to the server log. They must
never contain resume text, answers or the API key.
"""
import json
import time
from typing import Any, Callable

import requests

API_URL = "https://api.anthropic.com/v1/messages"
MAX_WAIT_SECONDS = 60
RETRY_STATUSES = {408, 409, 429}


class ClaudeError(Exception):
    def __init__(self, message: str, retry: bool = True):
        super().__init__(message)
        self.retry = retry


def _api_error(response) -> ClaudeError:
    kind = "unknown"
    try:
        kind = response.json()["error"]["type"]
    except (ValueError, KeyError, TypeError):
        pass
    status = response.status_code
    return ClaudeError(
        f"Claude API returned {status} ({kind})",
        retry=status in RETRY_STATUSES or status >= 500,
    )


def _ask_once(api_key: str, payload: dict, timeout: float) -> dict:
    try:
        response = requests.post(
            API_URL,
            headers={
                "x-api-key": api_key,
                "anthropic-version": "2023-06-01",
                "content-type": "application/json",
            },
            json=payload,
            timeout=timeout,
        )
    except requests.RequestException as e:
        raise ClaudeError(f"Could not reach the Claude API ({type(e).__name__})") from None

    if response.status_code != 200:
        raise _api_error(response)

    try:
        data = response.json()
    except ValueError:
        raise ClaudeError("Claude API returned an unreadable response") from None
    stop_reason = data.get("stop_reason")
    if stop_reason != "end_turn":
        raise ClaudeError(f"Claude stopped early ({stop_reason})")

    text = next((b["text"] for b in data.get("content", []) if b.get("type") == "text"), "")
    # Ignore any markdown or words around the JSON object.
    try:
        parsed = json.loads(text[text.index("{"):text.rindex("}") + 1])
    except ValueError:
        raise ClaudeError("Claude's answer was not the expected JSON") from None
    return parsed


def ask_json(
    api_key: str,
    payload: dict,
    label: str,
    check: Callable[[dict], Any],
    timeout: float = 45,
    max_attempts: int = 5,
    retry_window_seconds: float = 100,
) -> Any:
    """Return check(answer), retrying temporary problems with growing waits.

    `check` turns the parsed JSON into the result, or raises ClaudeError if it is
    not usable. No new attempt starts after `retry_window_seconds`.
    """
    started = time.monotonic()
    for attempt in range(1, max_attempts + 1):
        try:
            return check(_ask_once(api_key, payload, timeout))
        except ClaudeError as e:
            print(f"{label}: attempt {attempt} of {max_attempts} failed: {e}")
            wait = min(2 ** attempt, MAX_WAIT_SECONDS)
            out_of_time = time.monotonic() - started + wait > retry_window_seconds
            if not e.retry or attempt == max_attempts or out_of_time:
                raise
            time.sleep(wait)


def require_score(answer: dict) -> dict:
    """Check for answers that must contain a numeric overall_score."""
    try:
        float(answer["overall_score"])
    except (KeyError, TypeError, ValueError):
        raise ClaudeError("Claude's answer had no overall score") from None
    return answer

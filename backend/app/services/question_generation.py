"""Ask Claude for the interview questions."""
from typing import List

from app.services import claude_api

MODEL = "claude-haiku-4-5-20251001"
QUESTION_COUNT = 5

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


def _check(answer: dict) -> List[str]:
    questions = answer.get("questions")
    if not isinstance(questions, list):
        raise claude_api.ClaudeError("Claude's answer had no questions")
    questions = [q.strip() for q in questions if isinstance(q, str) and q.strip()]
    if len(questions) < QUESTION_COUNT:
        raise claude_api.ClaudeError(f"Claude wrote {len(questions)} questions instead of {QUESTION_COUNT}")
    return questions[:QUESTION_COUNT]


def generate(api_key: str, system_prompt: str, user_content: str) -> List[str]:
    """Return exactly QUESTION_COUNT questions, or raise ClaudeError.

    The default retry window plus one request stays under
    QUESTION_GENERATION_TIMEOUT_SECONDS, when the prep page gives up.
    """
    payload = {
        "model": MODEL,
        "system": system_prompt,
        # Room for five long questions, so the answer is never cut off mid-way.
        "max_tokens": 4096,
        "temperature": 0.7,
        "output_config": {"format": OUTPUT_FORMAT},
        "messages": [{"role": "user", "content": user_content}],
    }
    return claude_api.ask_json(api_key, payload, "Question generation", _check)

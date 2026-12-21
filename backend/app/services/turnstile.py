"""Cloudflare Turnstile check for the sign-in, register and forgot-password forms.

The browser solves the Turnstile widget and sends the token it gets in the
``X-Turnstile-Token`` header. We ask Cloudflare whether that token is genuine
before doing anything else with the request.

TURNSTILE_SECRET_KEY comes from the server .env and is never committed. While it
is not set the check is skipped (with a warning in the logs), so a missing key
can't lock everyone out of the site.
"""
import logging
from typing import Optional

import httpx
from fastapi import Header, HTTPException

from app.core.config import settings

logger = logging.getLogger(__name__)

SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify"
FAILED_MESSAGE = "Security check failed. Please complete the check again and retry."

_warned_missing_key = False


def verify_turnstile_token(token: Optional[str]) -> bool:
    """True if Cloudflare accepts the token (or the check is switched off)."""
    global _warned_missing_key
    secret = settings.TURNSTILE_SECRET_KEY
    if not secret:
        if not _warned_missing_key:
            logger.warning("TURNSTILE_SECRET_KEY is not set: Turnstile check is skipped")
            _warned_missing_key = True
        return True

    if not token or len(token) > 2048:
        return False

    # The visitor's IP is not sent: behind two nginx layers it isn't reliable,
    # and Cloudflare treats it as optional.
    data = {"secret": secret, "response": token}
    try:
        resp = httpx.post(SITEVERIFY_URL, data=data, timeout=settings.TURNSTILE_TIMEOUT_SECONDS)
        result = resp.json()
    except Exception as exc:  # Cloudflare unreachable: don't lock real people out.
        logger.error("Turnstile siteverify unreachable, letting the request through: %s", exc)
        return True

    if result.get("success"):
        return True
    logger.info("Turnstile rejected a token: %s", result.get("error-codes"))
    return False


def require_turnstile(
    x_turnstile_token: Optional[str] = Header(None, alias="X-Turnstile-Token"),
) -> None:
    """FastAPI dependency: reject the request unless the Turnstile check passed."""
    if not verify_turnstile_token(x_turnstile_token):
        raise HTTPException(status_code=400, detail=FAILED_MESSAGE)

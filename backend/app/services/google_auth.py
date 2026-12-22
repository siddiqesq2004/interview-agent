"""Checks the ID token that the "Sign in with Google" button gives the browser.

The button returns a short-lived token signed by Google. We check the signature
against Google's public keys, and that the token was made for this site, before
trusting the email in it. No client secret is involved.
"""
import logging
import re
import threading
import time
from dataclasses import dataclass
from typing import Optional

import httpx
from fastapi import HTTPException
from jose import JWTError, jwt

from app.core.config import settings

logger = logging.getLogger(__name__)

CERTS_URL = "https://www.googleapis.com/oauth2/v3/certs"
ISSUERS = ("https://accounts.google.com", "accounts.google.com")
FAILED_MESSAGE = "Google sign-in failed or expired. Please try again."

# A token naming an unknown key makes us ask Google again, at most this often.
_MIN_REFRESH_SECONDS = 60

_lock = threading.Lock()
_keys: dict = {}
_expires_at = 0.0
_fetched_at = 0.0


@dataclass
class GoogleProfile:
    sub: str  # Google's permanent id for the account
    email: str
    name: str
    # True when Google itself runs the mailbox (Gmail or Google Workspace), so
    # signing in proves the person controls this address today.
    owns_mailbox: bool


def _signing_key(kid: str) -> Optional[dict]:
    """Google's public key with this id, from memory when possible."""
    global _keys, _expires_at, _fetched_at
    now = time.time()
    if kid in _keys and now < _expires_at:
        return _keys[kid]
    with _lock:
        now = time.time()
        fresh = now < _expires_at
        if (kid in _keys and fresh) or (fresh and now - _fetched_at < _MIN_REFRESH_SECONDS):
            return _keys.get(kid)
        try:
            resp = httpx.get(CERTS_URL, timeout=8.0)
            resp.raise_for_status()
            keys = {k["kid"]: k for k in resp.json()["keys"]}
        except Exception as exc:
            logger.error("Could not fetch Google's sign-in keys: %s", exc)
            if kid in _keys:
                return _keys[kid]
            raise HTTPException(status_code=500, detail="Could not reach Google. Please try again in a minute.")
        max_age = re.search(r"max-age=(\d+)", resp.headers.get("cache-control", ""))
        _keys = keys
        _fetched_at = now
        _expires_at = now + (int(max_age.group(1)) if max_age else 3600)
        return _keys.get(kid)


def verify_google_credential(credential: str) -> GoogleProfile:
    """Return who signed in, or raise a 400 if the token can't be trusted."""
    if not settings.GOOGLE_CLIENT_ID:
        raise HTTPException(status_code=400, detail="Google sign-in is not available.")
    failed = HTTPException(status_code=400, detail=FAILED_MESSAGE)
    if len(credential) > 8192:
        raise failed
    try:
        key = _signing_key(str(jwt.get_unverified_header(credential).get("kid")))
        if key is None:
            raise failed
        claims = jwt.decode(
            credential,
            key,
            algorithms=["RS256"],
            audience=settings.GOOGLE_CLIENT_ID,
            issuer=ISSUERS,
            options={"leeway": 30, "require_exp": True, "require_sub": True, "verify_at_hash": False},
        )
    except JWTError as exc:
        logger.info("Rejected a Google token: %s", exc)
        raise failed

    email = (claims.get("email") or "").strip().lower()
    if not email or claims.get("email_verified") is not True:
        raise HTTPException(status_code=400, detail="Your Google account's email address is not verified.")
    return GoogleProfile(
        sub=claims["sub"],
        email=email,
        name=(claims.get("name") or "").strip(),
        owns_mailbox=email.endswith("@gmail.com") or bool(claims.get("hd")),
    )

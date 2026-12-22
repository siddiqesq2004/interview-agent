"""Links to uploaded files (resumes, interview snapshots, profile pictures).

Files are only served through links signed by the API. A link is handed out by
endpoints that have already checked the caller may see the file, and it stops
working after a while, so an uploaded file can't be opened by guessing its name.
The database keeps the plain path ("/uploads/..."); sign it when returning it.
"""
import hashlib
import hmac
import os
import time
from typing import List, Optional

from app.core.config import settings

UPLOADS_URL = "/uploads/"
_HOUR = 3600


def uploads_root() -> str:
    return os.path.realpath(os.path.join(os.getcwd(), "uploads"))


def _signature(path: str, expires: int) -> str:
    message = f"upload:{path}:{expires}".encode()
    return hmac.new(settings.JWT_SECRET.encode(), message, hashlib.sha256).hexdigest()


def signed_url(url: Optional[str]) -> Optional[str]:
    """Turn a stored "/uploads/..." path into a link that works for a limited time."""
    if not url or not url.startswith(UPLOADS_URL):
        return url
    # Rounded to the hour so the link (and the browser's cached copy) stays the
    # same between page loads.
    expires = (int(time.time()) // _HOUR + 1 + settings.FILE_LINK_HOURS) * _HOUR
    return f"{url}?e={expires}&s={_signature(url, expires)}"


def signed_snapshots(snapshots: Optional[list]) -> List[dict]:
    return [{**snap, "url": signed_url(snap.get("url"))} for snap in snapshots or []]


def is_valid(path: str, expires: int, signature: str) -> bool:
    return expires > time.time() and hmac.compare_digest(
        _signature(path, expires).encode(), signature.encode())


def local_path(url: Optional[str]) -> Optional[str]:
    """File on disk for a stored path, or None if it points outside uploads."""
    if not url or not url.startswith(UPLOADS_URL):
        return None
    root = uploads_root()
    path = os.path.realpath(os.path.join(root, url[len(UPLOADS_URL):]))
    return path if path.startswith(root + os.sep) else None


def remove(urls: List[str]) -> None:
    for url in urls:
        path = local_path(url)
        try:
            if path and os.path.isfile(path):
                os.remove(path)
        except OSError as e:
            print(f"Could not remove {path}: {e}")

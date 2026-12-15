"""Per-student usage limits.

- Interviews (resume-based and role-based combined): INTERVIEW_WEEKLY_LIMIT per
  calendar week, Monday 00:00 to Sunday 23:59 India time.
- Resume parsing + AI scoring: RESUME_ANALYSIS_MONTHLY_LIMIT per calendar month,
  India time.

Usage is a ledger (usage_events). A unit is refunded when the AI work fails, so
students are never charged for an interview or analysis that did not happen.
"""
import datetime
from typing import Optional

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.all_models import Student, UsageEvent

INTERVIEW = "INTERVIEW"
RESUME_ANALYSIS = "RESUME_ANALYSIS"
COUNTED = "COUNTED"
REFUNDED = "REFUNDED"

# India has no daylight saving time, so a fixed offset is exact.
IST = datetime.timezone(datetime.timedelta(hours=5, minutes=30), "IST")


def get_limit(kind: str) -> int:
    if kind == INTERVIEW:
        return settings.INTERVIEW_WEEKLY_LIMIT
    return settings.RESUME_ANALYSIS_MONTHLY_LIMIT


def window_bounds(kind: str, now_utc: Optional[datetime.datetime] = None):
    """Return (start, end) of the current window as naive UTC datetimes."""
    if now_utc is None:
        now_utc = datetime.datetime.utcnow()
    now_ist = now_utc.replace(tzinfo=datetime.timezone.utc).astimezone(IST)
    midnight = now_ist.replace(hour=0, minute=0, second=0, microsecond=0)
    if kind == INTERVIEW:
        start_ist = midnight - datetime.timedelta(days=midnight.weekday())
        end_ist = start_ist + datetime.timedelta(days=7)
    else:
        start_ist = midnight.replace(day=1)
        if start_ist.month == 12:
            end_ist = start_ist.replace(year=start_ist.year + 1, month=1)
        else:
            end_ist = start_ist.replace(month=start_ist.month + 1)

    def to_utc(d):
        return d.astimezone(datetime.timezone.utc).replace(tzinfo=None)

    return to_utc(start_ist), to_utc(end_ist)


def count_used(db: Session, student_id: int, kind: str, now_utc=None) -> int:
    start, end = window_bounds(kind, now_utc)
    return db.query(UsageEvent).filter(
        UsageEvent.student_id == student_id,
        UsageEvent.kind == kind,
        UsageEvent.status == COUNTED,
        UsageEvent.created_at >= start,
        UsageEvent.created_at < end,
    ).count()


def _summary(db: Session, student_id: int, kind: str, now_utc=None) -> dict:
    limit = get_limit(kind)
    used = count_used(db, student_id, kind, now_utc)
    _, end = window_bounds(kind, now_utc)
    return {
        "used": used,
        "limit": limit,
        "remaining": max(0, limit - used),
        "resets_at": end.replace(tzinfo=datetime.timezone.utc).isoformat(),
        "period": "week" if kind == INTERVIEW else "month",
    }


def get_usage(db: Session, student_id: int) -> dict:
    return {
        "interviews": _summary(db, student_id, INTERVIEW),
        "resume_analyses": _summary(db, student_id, RESUME_ANALYSIS),
    }


def _limit_message(kind: str, limit: int, resets_at_utc: datetime.datetime) -> str:
    reset_ist = resets_at_utc.replace(tzinfo=datetime.timezone.utc).astimezone(IST)
    when = reset_ist.strftime("%a, %d %b")
    if kind == INTERVIEW:
        return (f"You have used all {limit} AI interviews for this week. "
                f"Your limit resets on {when}.")
    return (f"You have used all {limit} resume analyses for this month. "
            f"Your limit resets on {when}.")


def reserve(db: Session, student_id: int, kind: str, ref_id: Optional[int] = None) -> UsageEvent:
    """Check the limit and record one unit, or raise HTTP 429.

    Locks the student's row so two requests at the same moment cannot both
    pass the check. The new row is flushed, not committed: it is saved with the
    caller's next commit and dropped if the request fails before that.
    """
    db.query(Student).filter(Student.id == student_id).with_for_update().first()
    limit = get_limit(kind)
    if count_used(db, student_id, kind) >= limit:
        _, end = window_bounds(kind)
        raise HTTPException(status_code=429, detail=_limit_message(kind, limit, end))
    event = UsageEvent(student_id=student_id, kind=kind, ref_id=ref_id, status=COUNTED)
    db.add(event)
    db.flush()
    return event


def is_charged(db: Session, kind: str, ref_id: int) -> bool:
    return db.query(UsageEvent).filter(
        UsageEvent.kind == kind,
        UsageEvent.ref_id == ref_id,
        UsageEvent.status == COUNTED,
    ).first() is not None


def refund(db: Session, kind: str, ref_id: int) -> None:
    """Give back the unit used by this interview or resume. Does not commit."""
    db.query(UsageEvent).filter(
        UsageEvent.kind == kind,
        UsageEvent.ref_id == ref_id,
        UsageEvent.status == COUNTED,
    ).update({UsageEvent.status: REFUNDED}, synchronize_session=False)

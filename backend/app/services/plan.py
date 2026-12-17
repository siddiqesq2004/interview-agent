"""Free trial and paid plan access.

- Every student gets a free trial of FREE_TRIAL_DAYS from signup. During the
  trial only Daily Prep is open (plus My Profile and Settings, which are
  always open); every other section is locked.
- After the trial, everything (Daily Prep too) stays locked until an admin
  marks the student as paid with an end date.
- When paid_until passes, the student is locked again until renewed.

A payment gateway can later set the same fields (plan, paid_until) once a
payment succeeds.
"""
import datetime
import math
from typing import Optional

from fastapi import Depends, HTTPException
from sqlalchemy.orm import Session

from app.api import deps
from app.core.config import settings
from app.models.all_models import Student
from app.models.user import User

FREE = "free"
PAID = "paid"

# Status values sent to the frontend.
TRIAL = "trial"
EXPIRED = "expired"

DAILY_PREP = "daily_prep"
# Sections that need a paid plan.
PAID_SECTIONS = ["overview", "jobs", "mock_interviews", "applications", "notes", "leaderboard"]
ALL_SECTIONS = [DAILY_PREP] + PAID_SECTIONS


def trial_end(student: Student) -> datetime.datetime:
    if student.trial_ends_at:
        return student.trial_ends_at
    start = student.created_at or datetime.datetime.utcnow()
    return start + datetime.timedelta(days=settings.FREE_TRIAL_DAYS)


def status_of(student: Student, now: Optional[datetime.datetime] = None) -> str:
    now = now or datetime.datetime.utcnow()
    if student.plan == PAID and student.paid_until and student.paid_until > now:
        return PAID
    if trial_end(student) > now:
        return TRIAL
    return EXPIRED


def open_sections(status: str):
    if status == PAID:
        return list(ALL_SECTIONS)
    if status == TRIAL:
        return [DAILY_PREP]
    return []


def get_access(student: Student) -> dict:
    now = datetime.datetime.utcnow()
    status = status_of(student, now)
    ends = trial_end(student)
    opened = open_sections(status)
    return {
        "status": status,  # trial | paid | expired
        "trial_ends_at": ends.isoformat() + "Z",
        "trial_days_left": max(0, math.ceil((ends - now).total_seconds() / 86400)),
        "paid_until": student.paid_until.isoformat() + "Z" if student.paid_until else None,
        "open_sections": opened,
        "locked_sections": [s for s in ALL_SECTIONS if s not in opened],
    }


def _locked(section: str, status: str):
    if status == EXPIRED and section == DAILY_PREP:
        msg = "Your free week has ended. Upgrade to keep using Daily Prep and unlock every section."
    elif status == EXPIRED:
        msg = "Your free week has ended. Upgrade to unlock this section."
    else:
        msg = "This section is part of the paid plan. During your free week only Daily Prep is open. Upgrade to unlock it."
    raise HTTPException(status_code=403, detail=msg, headers={"X-Plan-Locked": section})


def check_section(student: Student, section: str):
    status = status_of(student)
    if section not in open_sections(status):
        _locked(section, status)


def require(section: str):
    """FastAPI dependency: refuse the request unless the student's plan opens `section`."""
    def _dep(
        db: Session = Depends(deps.get_db),
        current_user: User = Depends(deps.get_current_active_student),
    ):
        student = db.query(Student).filter(Student.user_id == current_user.id).first()
        if not student:
            raise HTTPException(status_code=404, detail="Student profile not found")
        check_section(student, section)
    return _dep

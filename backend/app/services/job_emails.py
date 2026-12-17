"""Job emails, sent every Mon, Wed and Fri (Celery beat).

- Paid students: their top 3 jobs matched to their latest resume.
- Free-week and expired students: "New openings", the jobs JSearch fetched
  recently, with a nudge to upgrade.

Rules for every email:
- Only students who verified their email and left "Email me about new jobs" on.
- A job is never sent to the same student twice (job_emails_sent).
- No new jobs for a student means no email.
- At most JOB_EMAILS_DAILY_LIMIT emails per rolling 24 hours. Students who have
  waited longest go first, so anyone skipped is first in line next run.
- Each email has a plain-text part and a one-click unsubscribe link.

JSearch itself is not touched here: this only reads jobs that are already saved.
"""
import datetime
import hashlib
import hmac
import html
import json
from typing import List, Optional

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.all_models import Job, JobEmailSent, Resume, Student
from app.models.user import User, UserRole
from app.services import plan
from app.utils.email import Mailer, MailboxLimitReached, build_message

MATCHES = "MATCHES"
NEW_OPENINGS = "NEW_OPENINGS"

TOP_MATCHES = 3
MAX_NEW_OPENINGS = 8
# "New" means fetched in the last few days (runs are 2-3 days apart).
NEW_OPENINGS_WINDOW_DAYS = 7


# ---------- unsubscribe links ----------

def unsubscribe_token(student_id: int) -> str:
    return hmac.new(settings.JWT_SECRET.encode(), f"unsub:{student_id}".encode(), hashlib.sha256).hexdigest()[:32]


def check_unsubscribe_token(student_id: int, token: str) -> bool:
    return hmac.compare_digest(unsubscribe_token(student_id), token or "")


def unsubscribe_url(student_id: int) -> str:
    return f"{settings.PUBLIC_SITE_URL}/api/v1/students/email/unsubscribe?u={student_id}&t={unsubscribe_token(student_id)}"


# ---------- choosing jobs ----------

def _company_name(job: Job) -> str:
    if job.company:
        return job.company.name
    if job.source == "JSearch" and job.description:
        return job.description.split("\n")[0].replace("**Company:**", "").strip()
    return "Company"


def _clean_description(job: Job) -> str:
    desc = job.description or ""
    if job.source == "JSearch" and desc.startswith("**Company:**"):
        parts = desc.split("\n\n", 1)
        if len(parts) > 1:
            desc = parts[1]
    desc = " ".join(desc.split())
    return desc[:160] + "..." if len(desc) > 160 else desc


def _job_card(job: Job, match_score: Optional[int] = None) -> dict:
    return {
        "id": job.id,
        "title": job.title or "Job opening",
        "company_name": _company_name(job),
        "location": job.location or "",
        "description": _clean_description(job),
        "link": job.external_link or f"{settings.PUBLIC_SITE_URL}/student/jobs",
        "match_score": match_score,
    }


def _resume_skills(resume: Resume) -> List[str]:
    if not resume or not resume.ai_analysis_json:
        return []
    try:
        data = json.loads(resume.ai_analysis_json)
        return [s.lower() for s in data.get("strengths", []) if isinstance(s, str)]
    except Exception:
        return []


def pick_matches(resume: Resume, jobs: List[Job], already_sent: set) -> List[dict]:
    """Top jobs for a resume, same scoring as before, skipping jobs already sent."""
    skills = _resume_skills(resume)
    if not skills:
        return []
    base_score = resume.overall_score or 0
    results = []
    for job in jobs:
        if job.id in already_sent:
            continue
        job_skills = set()
        if job.title:
            job_skills.update(w.lower() for w in job.title.split())
        if job.skills:
            job_skills.update(w.lower().strip() for w in job.skills.split(","))
        overlap = sum(1 for s in skills if any(s in js or js in s for js in job_skills))
        score = max(0, min(99, int((overlap / len(skills)) * 50) + int(base_score * 0.5)))
        if score > 50:
            results.append((score, job))
    results.sort(key=lambda x: x[0], reverse=True)
    return [_job_card(job, score) for score, job in results[:TOP_MATCHES]]


def pick_new_openings(new_jobs: List[Job], already_sent: set) -> List[dict]:
    return [_job_card(j) for j in new_jobs if j.id not in already_sent][:MAX_NEW_OPENINGS]


# ---------- email content ----------

def _cards_html(jobs: List[dict]) -> str:
    out = ""
    for job in jobs:
        badge = ""
        if job.get("match_score") is not None:
            color = "#10b981" if job["match_score"] >= 80 else "#f59e0b"
            badge = (f'<span style="background-color:{color};color:#fff;padding:4px 10px;border-radius:20px;'
                     f'font-weight:bold;font-size:12px;white-space:nowrap;">{job["match_score"]}% match</span>')
        where = html.escape(job["company_name"]) + (f" &middot; {html.escape(job['location'])}" if job["location"] else "")
        out += f"""
        <div style="border:1px solid #e5e7eb;border-radius:8px;padding:18px;margin-bottom:16px;background-color:#f9fafb;">
          <table width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
            <td align="left" valign="top"><h3 style="margin:0;color:#1B3B5C;font-size:17px;line-height:1.4;">{html.escape(job["title"])}</h3></td>
            <td align="right" valign="top" width="110">{badge}</td>
          </tr></table>
          <p style="margin:6px 0 8px 0;font-weight:bold;color:#4b5563;">{where}</p>
          <p style="color:#6b7280;font-size:14px;margin:0 0 12px 0;">{html.escape(job["description"])}</p>
          <a href="{html.escape(job["link"], quote=True)}" style="color:#1B3B5C;text-decoration:none;font-weight:bold;font-size:14px;">View and apply</a>
        </div>"""
    return out


def _wrap(title: str, intro_html: str, cards: str, button_text: str, button_url: str, unsub: str) -> str:
    return f"""
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;border:1px solid #e5e7eb;border-radius:8px;overflow:hidden;">
      <div style="background-color:#1B3B5C;padding:26px 20px;text-align:center;">
        <h1 style="color:#ffffff;margin:0;font-size:24px;">{title}</h1>
      </div>
      <div style="padding:28px;color:#374151;line-height:1.6;">
        {intro_html}
        {cards}
        <div style="text-align:center;margin-top:26px;">
          <a href="{button_url}" style="background-color:#1B3B5C;color:#ffffff;padding:13px 26px;text-decoration:none;border-radius:6px;font-weight:bold;font-size:15px;display:inline-block;">{button_text}</a>
        </div>
        <p style="font-size:12px;color:#9ca3af;border-top:1px solid #e5e7eb;padding-top:18px;margin-top:28px;text-align:center;">
          You get this email because you signed up for Interview Agent.<br>
          <a href="{unsub}" style="color:#9ca3af;">Unsubscribe from job emails</a> or change this anytime in Settings.
        </p>
      </div>
    </div>"""


def build_matches_email(name: str, jobs: List[dict], unsub: str):
    subject = "Your top job matches from Interview Agent"
    intro = (f'<p style="font-size:16px;">Hi <b>{html.escape(name or "there")}</b>,</p>'
             '<p style="font-size:16px;margin-bottom:24px;">Based on your latest resume, these new roles look like a good fit for you.</p>')
    body = _wrap("Jobs matched to your resume", intro, _cards_html(jobs),
                 "See all your matches", f"{settings.PUBLIC_SITE_URL}/student/jobs", unsub)
    return subject, body


def build_new_openings_email(name: str, jobs: List[dict], status: str, unsub: str):
    n = len(jobs)
    subject = f"{n} new job opening{'s' if n != 1 else ''} on Interview Agent"
    intro = (f'<p style="font-size:16px;">Hi <b>{html.escape(name or "there")}</b>,</p>'
             '<p style="font-size:16px;margin-bottom:24px;">Here are the newest openings added to Interview Agent.</p>')
    nudge = ("Upgrade to get jobs matched to your resume, mock interviews and more."
             if status == plan.EXPIRED else
             "On the paid plan you get jobs matched to your resume, mock interviews and more.")
    cards = _cards_html(jobs) + f'<p style="font-size:15px;color:#1B3B5C;text-align:center;margin-top:20px;"><b>{nudge}</b></p>'
    body = _wrap("New job openings", intro, cards,
                 "Upgrade to see your best matches", f"{settings.PUBLIC_SITE_URL}/student/dashboard", unsub)
    return subject, body


# ---------- the run ----------

def emails_sent_last_24h(db: Session) -> int:
    since = datetime.datetime.utcnow() - datetime.timedelta(hours=24)
    # One email = one (student, sent_at) pair; each job in it is its own row.
    return (db.query(JobEmailSent.student_id, JobEmailSent.sent_at)
            .filter(JobEmailSent.sent_at >= since).distinct().count())


def run(db: Session, mailer: Optional[Mailer] = None) -> dict:
    now = datetime.datetime.utcnow()
    budget = settings.JOB_EMAILS_DAILY_LIMIT - emails_sent_last_24h(db)
    stats = {"sent": 0, "failed": 0, "skipped_no_jobs": 0, "left_for_next_run": 0, "budget": max(0, budget)}
    if budget <= 0:
        print("Job emails: daily limit already reached, nothing sent this run.")
        return stats

    active_jobs = db.query(Job).filter(Job.is_active == True).all()  # noqa: E712
    new_jobs = sorted(
        [j for j in active_jobs if j.source == "JSearch" and j.created_at
         and j.created_at >= now - datetime.timedelta(days=NEW_OPENINGS_WINDOW_DAYS)],
        key=lambda j: j.created_at, reverse=True)

    last_sent = (db.query(JobEmailSent.student_id, func.max(JobEmailSent.sent_at).label("last"))
                 .group_by(JobEmailSent.student_id).subquery())
    rows = (db.query(Student, User.email, last_sent.c.last)
            .join(User, Student.user_id == User.id)
            .outerjoin(last_sent, last_sent.c.student_id == Student.id)
            .filter(User.role == UserRole.STUDENT, User.is_active == True,  # noqa: E712
                    User.is_email_verified == True, Student.job_emails == True)  # noqa: E712
            .order_by(last_sent.c.last.asc().nullsfirst(), Student.id.asc())
            .all())

    own_mailer = mailer is None
    if own_mailer:
        mailer = Mailer(settings.JOB_EMAILS_SECONDS_BETWEEN, settings.JOB_EMAILS_PER_CONNECTION)
    try:
        for i, (student, email, _last) in enumerate(rows):
            if stats["sent"] >= budget:
                stats["left_for_next_run"] = len(rows) - i
                break
            already = {jid for (jid,) in db.query(JobEmailSent.job_id).filter(JobEmailSent.student_id == student.id)}
            status = plan.status_of(student, now)
            unsub = unsubscribe_url(student.id)
            if status == plan.PAID:
                resume = (db.query(Resume).filter(Resume.student_id == student.id)
                          .order_by(Resume.created_at.desc()).first())
                jobs = pick_matches(resume, active_jobs, already)
                kind = MATCHES
                if jobs:
                    subject, body = build_matches_email(student.name, jobs, unsub)
            else:
                jobs = pick_new_openings(new_jobs, already)
                kind = NEW_OPENINGS
                if jobs:
                    subject, body = build_new_openings_email(student.name, jobs, status, unsub)
            if not jobs:
                stats["skipped_no_jobs"] += 1
                continue

            try:
                ok = mailer.send(build_message(email, subject, body, unsubscribe_url=unsub))
            except MailboxLimitReached as e:
                print(f"Job emails: mail server sending limit reached, stopping this run: {e}")
                stats["left_for_next_run"] = len(rows) - i
                break
            if ok:
                sent_at = datetime.datetime.utcnow()
                for job in jobs:
                    db.add(JobEmailSent(student_id=student.id, job_id=job["id"], kind=kind, sent_at=sent_at))
                db.commit()
                stats["sent"] += 1
            else:
                stats["failed"] += 1
    finally:
        if own_mailer:
            mailer.close()
    print(f"Job emails run: {stats}")
    return stats

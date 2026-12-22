"""Deleting a student account and everything stored about them."""
import json
from typing import List

from sqlalchemy.orm import Session

from app.models.all_models import (
    AIUsageLog, Application, DailyPlan, Interview, InterviewQuestion, JobEmailSent,
    PrepNote, Resume, Student, UsageEvent,
)
from app.models.user import User
from app.services import files


def delete_student(db: Session, student: Student) -> None:
    """Delete the student, their login and their files. Raises if the database refuses.

    Files are removed only after the database delete has committed, so a failed
    delete never leaves a student without their resume or snapshots.
    """
    file_urls: List[str] = []
    try:
        app_ids = [a.id for a in db.query(Application.id).filter(Application.student_id == student.id)]
        interviews = db.query(Interview).filter(Interview.application_id.in_(app_ids)).all() if app_ids else []
        for interview in interviews:
            if interview.report_json:
                try:
                    for snap in json.loads(interview.report_json).get("snapshots", []):
                        if snap.get("url"):
                            file_urls.append(snap["url"])
                except (ValueError, AttributeError):
                    pass
        interview_ids = [i.id for i in interviews]
        if interview_ids:
            db.query(InterviewQuestion).filter(InterviewQuestion.interview_id.in_(interview_ids)).delete(synchronize_session=False)
            db.query(Interview).filter(Interview.id.in_(interview_ids)).delete(synchronize_session=False)
        db.query(Application).filter(Application.student_id == student.id).delete(synchronize_session=False)

        file_urls += [url for (url,) in db.query(Resume.file_url).filter(Resume.student_id == student.id) if url]
        for model in (Resume, PrepNote, DailyPlan, UsageEvent, JobEmailSent):
            db.query(model).filter(model.student_id == student.id).delete(synchronize_session=False)

        user_id = student.user_id
        db.query(Student).filter(Student.id == student.id).delete(synchronize_session=False)
        if user_id:
            picture = db.query(User.profile_pic_url).filter(User.id == user_id).scalar()
            if picture:
                file_urls.append(picture)
            db.query(AIUsageLog).filter(AIUsageLog.user_id == user_id).delete(synchronize_session=False)
            db.query(User).filter(User.id == user_id).delete(synchronize_session=False)
        db.commit()
    except Exception:
        db.rollback()
        raise
    files.remove(file_urls)

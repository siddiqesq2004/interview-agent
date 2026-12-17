from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.api import deps
from app.models.user import User
from app.models.all_models import Company, CompanyStatus, Student, Job, Application, Resume, Interview, InterviewQuestion
from pydantic import BaseModel
from typing import List, Optional

router = APIRouter()

from collections import defaultdict

@router.get("/me")
def get_admin_profile(
    current_user: User = Depends(deps.get_current_active_superuser)
):
    return {
        "email": current_user.email,
        "profile_pic_url": current_user.profile_pic_url,
        "role": current_user.role
    }

@router.get("/debug-logs")
def get_debug_logs():
    import os
    logs = {}
    for filename in ["celery_error.txt", "jsearch_error.txt"]:
        path = f"/app/uploads/{filename}"
        if os.path.exists(path):
            with open(path, "r") as f:
                logs[filename] = f.read()
        else:
            logs[filename] = "File not found"
    return logs

@router.get("/analytics")
def get_admin_analytics(
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_superuser)
):
    total_companies = db.query(Company).count()
    pending_companies = db.query(Company).filter(Company.status == CompanyStatus.PENDING).count()
    total_students = db.query(Student).count()
    total_jobs = db.query(Job).count()
    total_apps = db.query(Application).count()
    
    # Calculate Platform Growth (Applications and Students per day)
    from datetime import datetime, timedelta
    thirty_days_ago = datetime.utcnow() - timedelta(days=30)
    
    recent_apps = db.query(Application.created_at).filter(Application.created_at >= thirty_days_ago).all()
    recent_students = db.query(Student.created_at).filter(Student.created_at >= thirty_days_ago).all()
    
    growth_data = defaultdict(lambda: {"date": "", "applications": 0, "students": 0})
    
    for app in recent_apps:
        date_str = app.created_at.strftime("%Y-%m-%d") if app.created_at else "Unknown"
        growth_data[date_str]["date"] = date_str
        growth_data[date_str]["applications"] += 1
        
    for student in recent_students:
        date_str = student.created_at.strftime("%Y-%m-%d") if student.created_at else "Unknown"
        growth_data[date_str]["date"] = date_str
        growth_data[date_str]["students"] += 1
        
    # Sort growth data by date
    growth_timeline = sorted(list(growth_data.values()), key=lambda x: x["date"])
    if "Unknown" in [x["date"] for x in growth_timeline]:
        growth_timeline = [x for x in growth_timeline if x["date"] != "Unknown"]

    return {
        "total_companies": total_companies,
        "pending_companies": pending_companies,
        "total_students": total_students,
        "total_jobs": total_jobs,
        "total_applications": total_apps,
        "growth_timeline": growth_timeline
    }

from app.models.all_models import JSearchUsage
import datetime

@router.get("/jsearch-usage")
def get_jsearch_usage(
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_superuser)
):
    now = datetime.datetime.utcnow()
    year_month = now.strftime("%Y-%m")
    usage = db.query(JSearchUsage).filter(JSearchUsage.year_month == year_month).first()
    
    return {
        "year_month": year_month,
        "request_count": usage.request_count if usage else 0,
        "limit": 180, # Hard limit logic
        "last_sync": usage.last_sync if usage else None
    }

@router.post("/jsearch-usage/sync")
def trigger_jsearch_sync(
    current_user: User = Depends(deps.get_current_active_superuser)
):
    from app.worker.tasks import sync_external_jobs
    sync_external_jobs.delay()
    return {"message": "Sync triggered successfully. This runs in the background."}

@router.get("/companies")
def list_companies(
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_superuser)
):
    results = db.query(Company, User.profile_pic_url).join(User, Company.user_id == User.id).all()
    return [{
        "id": c.Company.id,
        "name": c.Company.name,
        "official_email": c.Company.official_email,
        "status": c.Company.status,
        "profile_pic_url": c.profile_pic_url
    } for c in results]

@router.post("/companies/{company_id}/approve")
def approve_company(
    company_id: int,
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_superuser)
):
    company = db.query(Company).filter(Company.id == company_id).first()
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    company.status = CompanyStatus.APPROVED
    db.commit()
    return {"message": "Company approved successfully"}

@router.delete("/companies/{company_id}")
def delete_company(
    company_id: int,
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_superuser)
):
    try:
        company = db.query(Company).filter(Company.id == company_id).first()
        if not company:
            raise HTTPException(status_code=404, detail="Company not found")
            
        jobs = db.query(Job).filter(Job.company_id == company.id).all()
        import os
        import json
        for job in jobs:
            apps = db.query(Application).filter(Application.job_id == job.id).all()
            for app in apps:
                db.query(InterviewQuestion).filter(InterviewQuestion.interview_id.in_(
                    db.query(Interview.id).filter(Interview.application_id == app.id)
                )).delete(synchronize_session=False)
                
                interviews = db.query(Interview).filter(Interview.application_id == app.id).all()
                for interview in interviews:
                    if interview.report_json:
                        try:
                            report_data = json.loads(interview.report_json)
                            if "snapshots" in report_data:
                                for snap in report_data["snapshots"]:
                                    snap_path = os.path.join(os.getcwd(), snap["url"].lstrip("/"))
                                    if os.path.exists(snap_path):
                                        os.remove(snap_path)
                        except Exception as e:
                            print(f"Error deleting snapshots: {e}")
                    db.query(Interview).filter(Interview.id == interview.id).delete(synchronize_session=False)
                
                db.query(Application).filter(Application.id == app.id).delete(synchronize_session=False)
        db.query(Job).filter(Job.company_id == company.id).delete(synchronize_session=False)
        
        user_id = company.user_id
        db.query(Company).filter(Company.id == company.id).delete(synchronize_session=False)
        if user_id:
            from app.models.all_models import AIUsageLog
            db.query(AIUsageLog).filter(AIUsageLog.user_id == user_id).delete(synchronize_session=False)
            db.query(User).filter(User.id == user_id).delete(synchronize_session=False)
            
        db.commit()
        return {"message": "Company deleted successfully"}
    except Exception as e:
        import traceback
        return {"error": "Company deletion failed", "detail": str(e), "traceback": traceback.format_exc()}

@router.get("/students")
def list_students(
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_superuser)
):
    from app.services import plan
    results = db.query(Student, User.email, User.profile_pic_url).join(User, Student.user_id == User.id).all()
    return [{
        "id": s.Student.id, "name": s.Student.name, "email": s.email, "college": s.Student.college,
        "profile_pic_url": s.profile_pic_url,
        "plan_status": plan.status_of(s.Student),
        "paid_until": s.Student.paid_until.isoformat() + "Z" if s.Student.paid_until else None,
        "trial_ends_at": plan.trial_end(s.Student).isoformat() + "Z",
    } for s in results]


class PlanUpdate(BaseModel):
    student_ids: List[int]
    # "paid" needs paid_until (YYYY-MM-DD, access lasts through that day, India time).
    # "free" removes paid access (the student falls back to trial or locked).
    action: str
    paid_until: Optional[str] = None


@router.post("/students/plan")
def update_students_plan(
    body: PlanUpdate,
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_superuser)
):
    """Mark one or many students as paid until a date, or take paid access away."""
    import datetime as _dt
    if not body.student_ids:
        raise HTTPException(status_code=400, detail="Select at least one student")
    if body.action == "paid":
        if not body.paid_until:
            raise HTTPException(status_code=400, detail="Pick an end date for paid access")
        try:
            end_day = _dt.datetime.strptime(body.paid_until, "%Y-%m-%d")
        except ValueError:
            raise HTTPException(status_code=400, detail="End date must look like 2027-01-31")
        # End of that day in India time (UTC+5:30), stored as naive UTC.
        paid_until = end_day + _dt.timedelta(days=1) - _dt.timedelta(hours=5, minutes=30, seconds=1)
        if paid_until <= _dt.datetime.utcnow():
            raise HTTPException(status_code=400, detail="End date must be today or later")
        values = {"plan": "paid", "paid_until": paid_until}
    elif body.action == "free":
        values = {"plan": "free", "paid_until": None}
    else:
        raise HTTPException(status_code=400, detail="Unknown action")

    updated = db.query(Student).filter(Student.id.in_(body.student_ids)).update(values, synchronize_session=False)
    db.commit()
    return {"updated": updated}

@router.delete("/students/{student_id}")
def delete_student(
    student_id: int,
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_superuser)
):
    import os
    import json
    from app.models.all_models import AIUsageLog, PrepNote, DailyPlan

    student = db.query(Student).filter(Student.id == student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")

    # Files are removed only after the database delete has committed,
    # so a failed delete never leaves a student without their resume or snapshots.
    files_to_remove = []
    try:
        app_ids = [a.id for a in db.query(Application.id).filter(Application.student_id == student.id)]
        interviews = db.query(Interview).filter(Interview.application_id.in_(app_ids)).all() if app_ids else []
        for interview in interviews:
            if interview.report_json:
                try:
                    for snap in json.loads(interview.report_json).get("snapshots", []):
                        if snap.get("url"):
                            files_to_remove.append(snap["url"])
                except (ValueError, AttributeError):
                    pass
        interview_ids = [i.id for i in interviews]
        if interview_ids:
            db.query(InterviewQuestion).filter(InterviewQuestion.interview_id.in_(interview_ids)).delete(synchronize_session=False)
            db.query(Interview).filter(Interview.id.in_(interview_ids)).delete(synchronize_session=False)
        db.query(Application).filter(Application.student_id == student.id).delete(synchronize_session=False)

        for resume in db.query(Resume).filter(Resume.student_id == student.id).all():
            if resume.file_url:
                files_to_remove.append(resume.file_url)
        db.query(Resume).filter(Resume.student_id == student.id).delete(synchronize_session=False)

        db.query(PrepNote).filter(PrepNote.student_id == student.id).delete(synchronize_session=False)
        db.query(DailyPlan).filter(DailyPlan.student_id == student.id).delete(synchronize_session=False)

        user_id = student.user_id
        db.query(Student).filter(Student.id == student.id).delete(synchronize_session=False)
        if user_id:
            db.query(AIUsageLog).filter(AIUsageLog.user_id == user_id).delete(synchronize_session=False)
            db.query(User).filter(User.id == user_id).delete(synchronize_session=False)

        db.commit()
    except Exception as e:
        db.rollback()
        return {"error": "Student deletion failed", "detail": str(e)}

    for url in files_to_remove:
        path = os.path.join(os.getcwd(), url.lstrip("/"))
        try:
            if os.path.exists(path):
                os.remove(path)
        except OSError as e:
            print(f"Could not remove {path}: {e}")

    return {"message": "Student deleted successfully"}

@router.get("/jobs")
def list_jobs(
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_superuser)
):
    results = db.query(Job, Company.name.label("company_name")).outerjoin(Company, Job.company_id == Company.id).all()
    return [{
        "id": j.Job.id, 
        "title": j.Job.title, 
        "company_name": j.company_name or "Admin / External", 
        "location": j.Job.location,
        "source": j.Job.source
    } for j in results]

from pydantic import BaseModel
class AdminJobCreate(BaseModel):
    title: str
    department: str
    employment_type: str
    work_mode: str
    location: str
    salary: str
    description: str
    requirements: str
    skills: str
    benefits: str

@router.post("/jobs")
def create_job(
    job_in: AdminJobCreate,
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_superuser)
):
    new_job = Job(
        **job_in.dict(),
        company_id=None,
        source="Admin"
    )
    db.add(new_job)
    db.commit()
    db.refresh(new_job)
    return new_job

@router.delete("/jobs/{job_id}")
def delete_job(
    job_id: int,
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_superuser)
):
    try:
        job = db.query(Job).filter(Job.id == job_id).first()
        if not job:
            raise HTTPException(status_code=404, detail="Job not found")
            
        import os
        import json
        apps = db.query(Application).filter(Application.job_id == job.id).all()
        for app in apps:
            db.query(InterviewQuestion).filter(InterviewQuestion.interview_id.in_(
                db.query(Interview.id).filter(Interview.application_id == app.id)
            )).delete(synchronize_session=False)
            
            interviews = db.query(Interview).filter(Interview.application_id == app.id).all()
            for interview in interviews:
                if interview.report_json:
                    try:
                        report_data = json.loads(interview.report_json)
                        if "snapshots" in report_data:
                            for snap in report_data["snapshots"]:
                                snap_path = os.path.join(os.getcwd(), snap["url"].lstrip("/"))
                                if os.path.exists(snap_path):
                                    os.remove(snap_path)
                    except Exception as e:
                        print(f"Error deleting snapshots: {e}")
                db.query(Interview).filter(Interview.id == interview.id).delete(synchronize_session=False)
                
            db.query(Application).filter(Application.id == app.id).delete(synchronize_session=False)
        
        db.query(Job).filter(Job.id == job.id).delete(synchronize_session=False)
        db.commit()
        return {"message": "Job deleted successfully"}
    except Exception as e:
        import traceback
        return {"error": "Job deletion failed", "detail": str(e), "traceback": traceback.format_exc()}

@router.get("/companies/{company_id}")
def get_company_details(
    company_id: int,
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_superuser)
):
    company = db.query(Company).filter(Company.id == company_id).first()
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
        
    user = db.query(User).filter(User.id == company.user_id).first()
    profile_pic_url = user.profile_pic_url if user else None
    
    # Get jobs and applicant count
    jobs = db.query(Job).filter(Job.company_id == company.id).all()
    job_details = []
    for job in jobs:
        app_count = db.query(Application).filter(Application.job_id == job.id).count()
        job_details.append({
            "id": job.id,
            "title": job.title,
            "applicants": app_count,
            "created_at": job.created_at.isoformat() if job.created_at else None
        })
        
    return {
        "id": company.id,
        "name": company.name,
        "email": company.official_email,
        "profile_pic_url": profile_pic_url,
        "total_jobs": len(jobs),
        "jobs": job_details
    }

@router.get("/students/{student_id}")
def get_student_details(
    student_id: int,
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_superuser)
):
    student = db.query(Student).filter(Student.id == student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
        
    user = db.query(User).filter(User.id == student.user_id).first()
    email = user.email if user else ""
    profile_pic_url = user.profile_pic_url if user else None
    
    # Get all applications
    apps = db.query(Application).filter(Application.student_id == student.id).all()
    app_ids = [app.id for app in apps]
    
    # Get all interviews
    interviews = []
    if app_ids:
        interviews_db = db.query(Interview, Job.title.label("job_title"), Company.name.label("company_name")).join(
            Application, Interview.application_id == Application.id
        ).join(
            Job, Application.job_id == Job.id
        ).outerjoin(
            Company, Job.company_id == Company.id
        ).filter(Application.id.in_(app_ids)).all()
        
        for inv, job_title, company_name in interviews_db:
            interviews.append({
                "id": inv.id,
                "job_title": job_title,
                "company_name": company_name or "External",
                "overall_score": inv.overall_score,
                "created_at": inv.created_at.isoformat() if inv.created_at else None
            })
            
    # Get resume score
    resume = db.query(Resume).filter(Resume.student_id == student.id).order_by(Resume.created_at.desc()).first()
    
    return {
        "id": student.id,
        "name": student.name,
        "email": email,
        "college": student.college,
        "profile_pic_url": profile_pic_url,
        "resume_score": resume.overall_score if resume else None,
        "applications_count": len(apps),
        "interviews": interviews,
        "usage": _student_usage(db, student.id),
        "access": _student_access(student),
    }


def _student_access(student):
    from app.services import plan
    return plan.get_access(student)


def _student_usage(db: Session, student_id: int):
    from app.services import usage
    try:
        return usage.get_usage(db, student_id)
    except Exception:
        return None

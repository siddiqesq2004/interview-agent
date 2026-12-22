from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.api import deps
from app.models.user import User
from app.models.all_models import Company, Job, Application, CompanyStatus, ApplicationStatus
from app.services.files import signed_url, signed_snapshots
from pydantic import BaseModel

router = APIRouter()

class JobCreate(BaseModel):
    title: str
    department: str
    employment_type: str
    work_mode: str
    location: str
    description: str
    requirements: str

@router.get("/me")
def get_company_profile(
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_company)
):
    company = db.query(Company).filter(Company.user_id == current_user.id).first()
    return {
        "id": company.id,
        "name": company.name,
        "official_email": company.official_email,
        "phone": company.phone,
        "company_size": company.company_size,
        "status": company.status,
        "profile_pic_url": signed_url(current_user.profile_pic_url)
    }

@router.get("/analytics")
def get_company_analytics(
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_company)
):
    company = db.query(Company).filter(Company.user_id == current_user.id).first()
    if not company:
        raise HTTPException(status_code=404, detail="Company profile not found")

    jobs_posted = db.query(Job).filter(Job.company_id == company.id).count()
    
    # Base query for applications to this company's jobs
    apps_query = db.query(Application).join(Job).filter(Job.company_id == company.id)
    
    total_applied = apps_query.count()
    hired = apps_query.filter(Application.status == ApplicationStatus.HIRED).count()
    rejected = apps_query.filter(Application.status == ApplicationStatus.REJECTED).count()
    waitlisted = apps_query.filter(Application.status == ApplicationStatus.WAITLISTED).count()

    return {
        "jobs_posted": jobs_posted,
        "total_applied": total_applied,
        "hired": hired,
        "rejected": rejected,
        "waitlisted": waitlisted
    }

@router.post("/jobs")
def create_job(
    job_in: JobCreate,
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_company)
):
    company = db.query(Company).filter(Company.user_id == current_user.id).first()
    if company.status != CompanyStatus.APPROVED:
        raise HTTPException(status_code=403, detail="Company is not approved yet to post jobs")
        
    job = Job(
        company_id=company.id,
        title=job_in.title,
        department=job_in.department,
        employment_type=job_in.employment_type,
        work_mode=job_in.work_mode,
        location=job_in.location,
        description=job_in.description,
        requirements=job_in.requirements
    )
    db.add(job)
    db.commit()
    db.refresh(job)
    return job

@router.get("/jobs")
def list_company_jobs(
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_company)
):
    company = db.query(Company).filter(Company.user_id == current_user.id).first()
    return db.query(Job).filter(Job.company_id == company.id).all()

@router.get("/jobs/{job_id}/applications")
def get_job_applications(
    job_id: int,
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_company)
):
    import json
    from app.models.all_models import Interview
    company = db.query(Company).filter(Company.user_id == current_user.id).first()
    job = db.query(Job).filter(Job.company_id == company.id, Job.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
        
    applications = db.query(Application).filter(Application.job_id == job_id).order_by(Application.id.desc()).all()
    result = []
    for app in applications:
        interview = db.query(Interview).filter(Interview.application_id == app.id).first()
        eval_data = {}
        snapshots_count = 0
        proctoring_status = "CLEAN"
        
        if interview and interview.report_json:
            try:
                rep = json.loads(interview.report_json)
                eval_data = rep.get("evaluation", {})
                snapshots_count = len(rep.get("snapshots", []))
                proctoring_logs = rep.get("proctoring_logs", [])
                if any(p.get("type") == "DISQUALIFIED" for p in proctoring_logs):
                    proctoring_status = "DISQUALIFIED"
                elif len(proctoring_logs) > 0:
                    proctoring_status = "WARNINGS"
            except:
                pass
                
        result.append({
            "id": app.id,
            "status": app.status,
            "match_score": app.match_score,
            "created_at": app.created_at,
            "student": {
                "name": app.student.name,
                "college": app.student.college,
                "degree": app.student.degree,
            },
            "resume": {
                "id": app.resume.id if app.resume else None,
                "overall_score": app.resume.overall_score if app.resume else None,
                "file_url": signed_url(app.resume.file_url) if app.resume else None
            },
            "interview": {
                "id": interview.id if interview else None,
                "status": interview.status if interview else "NOT_STARTED",
                "overall_score": interview.overall_score if interview else 0.0,
                "fluency_score": eval_data.get("fluency_score"),
                "conceptual_score": eval_data.get("conceptual_score"),
                "technical_score": eval_data.get("technical_score"),
                "problem_solving_score": eval_data.get("problem_solving_score"),
                "recommendation": eval_data.get("recommendation"),
                "proctoring_status": proctoring_status,
                "snapshots_count": snapshots_count
            }
        })
    return result

@router.get("/candidates")
def list_all_candidates(
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_company)
):
    import json
    from app.models.all_models import Interview
    company = db.query(Company).filter(Company.user_id == current_user.id).first()
    if not company:
        raise HTTPException(status_code=404, detail="Company profile not found")
        
    applications = db.query(Application).join(Job).filter(Job.company_id == company.id).order_by(Application.id.desc()).all()
    result = []
    for app in applications:
        interview = db.query(Interview).filter(Interview.application_id == app.id).first()
        eval_data = {}
        snapshots_count = 0
        proctoring_status = "CLEAN"
        
        if interview and interview.report_json:
            try:
                rep = json.loads(interview.report_json)
                eval_data = rep.get("evaluation", {})
                snapshots_count = len(rep.get("snapshots", []))
                proctoring_logs = rep.get("proctoring_logs", [])
                if any(p.get("type") == "DISQUALIFIED" for p in proctoring_logs):
                    proctoring_status = "DISQUALIFIED"
                elif len(proctoring_logs) > 0:
                    proctoring_status = "WARNINGS"
            except:
                pass
                
        result.append({
            "id": app.id,
            "status": app.status,
            "match_score": app.match_score,
            "created_at": app.created_at,
            "job": {
                "id": app.job.id,
                "title": app.job.title,
                "department": app.job.department
            },
            "student": {
                "name": app.student.name,
                "college": app.student.college,
                "degree": app.student.degree,
            },
            "resume": {
                "id": app.resume.id if app.resume else None,
                "overall_score": app.resume.overall_score if app.resume else None,
                "file_url": signed_url(app.resume.file_url) if app.resume else None
            },
            "interview": {
                "id": interview.id if interview else None,
                "status": interview.status if interview else "NOT_STARTED",
                "overall_score": interview.overall_score if interview else 0.0,
                "fluency_score": eval_data.get("fluency_score"),
                "conceptual_score": eval_data.get("conceptual_score"),
                "technical_score": eval_data.get("technical_score"),
                "problem_solving_score": eval_data.get("problem_solving_score"),
                "recommendation": eval_data.get("recommendation"),
                "proctoring_status": proctoring_status,
                "snapshots_count": snapshots_count
            }
        })
    return result

@router.get("/applications/{app_id}/interview-details")
def get_application_interview_details(
    app_id: int,
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_company)
):
    import json
    from app.models.all_models import Interview, InterviewQuestion
    company = db.query(Company).filter(Company.user_id == current_user.id).first()
    application = db.query(Application).join(Job).filter(
        Application.id == app_id,
        Job.company_id == company.id
    ).first()
    
    if not application:
        raise HTTPException(status_code=404, detail="Application not found")
        
    interview = db.query(Interview).filter(Interview.application_id == application.id).first()
    questions_data = []
    report_data = {}
    
    if interview:
        questions = db.query(InterviewQuestion).filter(InterviewQuestion.interview_id == interview.id).order_by(InterviewQuestion.question_number).all()
        for q in questions:
            questions_data.append({
                "id": q.id,
                "question_number": q.question_number,
                "question_text": q.question_text,
                "answer_transcript": q.answer_transcript,
                "ai_evaluation_score": q.ai_evaluation_score,
                "ai_feedback": q.ai_feedback
            })
            
        if interview.report_json:
            try:
                report_data = json.loads(interview.report_json)
            except:
                report_data = {}
                
    resume_analysis = {}
    if application.resume and application.resume.ai_analysis_json:
        try:
            resume_analysis = json.loads(application.resume.ai_analysis_json)
        except:
            resume_analysis = {}

    return {
        "application_id": application.id,
        "status": application.status,
        "match_score": application.match_score,
        "created_at": application.created_at,
        "job": {
            "id": application.job.id,
            "title": application.job.title,
            "department": application.job.department,
            "requirements": application.job.requirements,
            "skills": application.job.skills
        },
        "student": {
            "name": application.student.name,
            "college": application.student.college,
            "degree": application.student.degree,
            "department": application.student.department,
            "graduation_year": application.student.graduation_year
        },
        "resume": {
            "id": application.resume.id if application.resume else None,
            "overall_score": application.resume.overall_score if application.resume else None,
            "file_url": signed_url(application.resume.file_url) if application.resume else None,
            "analysis": resume_analysis
        },
        "interview": {
            "id": interview.id if interview else None,
            "status": interview.status if interview else "NOT_STARTED",
            "overall_score": interview.overall_score if interview else 0.0,
            "evaluation": report_data.get("evaluation"),
            "snapshots": signed_snapshots(report_data.get("snapshots")),
            "proctoring_logs": report_data.get("proctoring_logs", []),
            "questions": questions_data
        }
    }

class StatusUpdate(BaseModel):
    status: str

@router.post("/applications/{app_id}/status")
def update_application_status(
    app_id: int,
    status_in: StatusUpdate,
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_company)
):
    company = db.query(Company).filter(Company.user_id == current_user.id).first()
    
    application = db.query(Application).join(Job).filter(
        Application.id == app_id,
        Job.company_id == company.id
    ).first()
    
    if not application:
        raise HTTPException(status_code=404, detail="Application not found")
        
    try:
        application.status = ApplicationStatus(status_in.status)
        db.commit()
        db.refresh(application)
        
        # Trigger email notification
        if status_in.status in ["HIRED", "WAITLISTED", "REJECTED"]:
            from app.worker.tasks import send_status_email_task
            send_status_email_task.delay(application.id, status_in.status)
            
        return {"message": "Status updated successfully", "status": application.status}
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid status")

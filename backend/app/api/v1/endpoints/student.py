from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.api import deps
from app.services import plan
from app.models.user import User
from app.models.all_models import Student, Job, Application, ApplicationStatus
from app.services.files import signed_url
from pydantic import BaseModel

router = APIRouter()

class ApplicationCreate(BaseModel):
    resume_id: int
    is_mock: bool = False

@router.get("/me")
def get_student_profile(
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_student)
):
    student = db.query(Student).filter(Student.user_id == current_user.id).first()
    return {
        "id": student.id,
        "name": student.name,
        "college": student.college,
        "profile_pic_url": signed_url(current_user.profile_pic_url),
        "email": current_user.email,
        "access": plan.get_access(student),
    }

class AccountDeletion(BaseModel):
    # The student types their own email to confirm.
    confirm_email: str


@router.delete("/me")
def delete_my_account(
    body: AccountDeletion,
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_student)
):
    """Permanently delete the signed-in student's account, data and files."""
    if body.confirm_email.strip().lower() != current_user.email.lower():
        raise HTTPException(status_code=400, detail="That doesn't match the email on your account")
    student = db.query(Student).filter(Student.user_id == current_user.id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student profile not found")
    from app.services import accounts
    try:
        accounts.delete_student(db, student)
    except Exception as e:
        print(f"Account deletion failed for user {current_user.id}: {e}")
        raise HTTPException(status_code=500, detail="We couldn't delete your account. Please try again or email us.")
    return {"message": "Your account and data have been deleted"}

@router.get("/resumes/latest", dependencies=[Depends(plan.require("overview"))])
def get_latest_resume(
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_student)
):
    student = db.query(Student).filter(Student.user_id == current_user.id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
        
    resume = db.query(Resume).filter(Resume.student_id == student.id).order_by(Resume.created_at.desc()).first()
    if not resume:
        raise HTTPException(status_code=404, detail="No resume found")
        
    import json
    analysis_data = None
    if resume.ai_analysis_json:
        try:
            analysis_data = json.loads(resume.ai_analysis_json)
        except:
            pass

    return {
        "id": resume.id,
        "file_url": signed_url(resume.file_url),
        "overall_score": resume.overall_score,
        "created_at": resume.created_at,
        "analysis": analysis_data
    }

@router.get("/recommended-jobs", dependencies=[Depends(plan.require("jobs"))])
def get_recommended_jobs(
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_student)
):
    student = db.query(Student).filter(Student.user_id == current_user.id).first()
    resume = db.query(Resume).filter(Resume.student_id == student.id).order_by(Resume.created_at.desc()).first()
    
    base_score = resume.overall_score if resume else 0
    jobs = db.query(Job).filter(Job.is_active == True).all()
    
    # Extract candidate skills
    import json
    candidate_skills = []
    if resume and resume.ai_analysis_json:
        try:
            data = json.loads(resume.ai_analysis_json)
            candidate_skills = [s.lower() for s in data.get("strengths", [])]
        except:
            pass

    results = []
    for job in jobs:
        # Calculate dynamic match score
        match_score = 0
        job_skills = set()
        
        # Simple extraction of job skills from title and requirements
        if job.title:
            job_skills.update([w.lower() for w in job.title.split()])
        if job.skills:
            job_skills.update([w.lower().strip() for w in job.skills.split(",")])
        
        overlap = 0
        for s in candidate_skills:
            if any(s in js or js in s for js in job_skills):
                overlap += 1
                
        # Basic scoring algorithm
        if candidate_skills:
            match_score = int((overlap / len(candidate_skills)) * 50) + int(base_score * 0.5)
        else:
            match_score = int(base_score)
            
        match_score = max(0, min(99, match_score))
        
        results.append({
            "id": job.id,
            "title": job.title,
            "company_name": job.company.name if job.company else (job.description.split('\n')[0].replace('**Company:**', '').strip() if job.source == 'JSearch' else "Mock Interview"),
            "location": job.location,
            "match_score": match_score,
            "source": job.source,
            "external_link": job.external_link
        })
    
    results.sort(key=lambda x: x["match_score"], reverse=True)
    return results[:10]

@router.get("/jobs", dependencies=[Depends(plan.require("jobs"))])
def get_all_active_jobs(
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_student)
):
    student = db.query(Student).filter(Student.user_id == current_user.id).first()
    jobs = db.query(Job).filter(Job.is_active == True).order_by(Job.created_at.desc()).all()
    
    applications = db.query(Application).filter(Application.student_id == student.id).all()
    applied_job_ids = {app.job_id: app.status.value for app in applications}
    
    # Extract candidate skills for matching
    import json
    candidate_skills = []
    base_score = 0
    resume = db.query(Resume).filter(Resume.student_id == student.id).order_by(Resume.created_at.desc()).first()
    if resume:
        base_score = resume.overall_score
        if resume.ai_analysis_json:
            try:
                data = json.loads(resume.ai_analysis_json)
                candidate_skills = [s.lower() for s in data.get("strengths", [])]
            except:
                pass
                
    results = []
    for job in jobs:
        # Calculate dynamic match score
        match_score = 0
        job_skills = set()
        
        if job.title:
            job_skills.update([w.lower() for w in job.title.split()])
        if job.skills:
            job_skills.update([w.lower().strip() for w in job.skills.split(",")])
            
        overlap = 0
        for s in candidate_skills:
            if any(s in js or js in s for js in job_skills):
                overlap += 1
                
        if candidate_skills:
            match_score = int((overlap / len(candidate_skills)) * 50) + int(base_score * 0.5)
        else:
            match_score = int(base_score)
            
        match_score = max(0, min(99, match_score))
        
        # Clean company name from JSearch description for the frontend
        clean_desc = job.description
        if job.source == 'JSearch' and clean_desc.startswith('**Company:**'):
            parts = clean_desc.split('\n\n', 1)
            if len(parts) > 1:
                clean_desc = parts[1]
                
        results.append({
            "id": job.id,
            "title": job.title,
            "company_name": job.company.name if job.company else (job.description.split('\n')[0].replace('**Company:**', '').strip() if job.source == 'JSearch' else "Mock Interview"),
            "location": job.location,
            "employment_type": job.employment_type,
            "work_mode": job.work_mode,
            "salary": job.salary,
            "description": clean_desc,
            "requirements": job.requirements,
            "skills": job.skills,
            "application_status": applied_job_ids.get(job.id, None),
            "created_at": job.created_at,
            "source": job.source,
            "external_link": job.external_link,
            "match_score": match_score
        })
        
    # Sort by match score
    results.sort(key=lambda x: x["match_score"], reverse=True)
    return results

@router.get("/applications", dependencies=[Depends(plan.require("applications"))])
def get_student_applications(
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_student)
):
    student = db.query(Student).filter(Student.user_id == current_user.id).first()
    
    # Filter out Mock Interviews
    applications = (
        db.query(Application)
        .filter(Application.student_id == student.id)
        .filter(Application.is_mock == False)
        .order_by(Application.created_at.desc())
        .all()
    )
    
    results = []
    for app in applications:
        job = db.query(Job).filter(Job.id == app.job_id).first()
        results.append({
            "id": app.id,
            "job_id": app.job_id,
            "status": app.status.value,
            "created_at": app.created_at,
            "job": {
                "title": job.title,
                "company_name": job.company.name if job.company else (job.description.split('\n')[0].replace('**Company:**', '').strip() if job.source == 'JSearch' else "Mock Interview"),
                "location": job.location,
                "employment_type": job.employment_type
            }
        })
    return results

@router.get("/mock-interviews", dependencies=[Depends(plan.require("mock_interviews"))])
def get_student_mock_interviews(
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_student)
):
    student = db.query(Student).filter(Student.user_id == current_user.id).first()
    
    applications = (
        db.query(Application)
        .filter(Application.student_id == student.id)
        .filter(Application.is_mock == True)
        .order_by(Application.created_at.desc())
        .all()
    )
    
    results = []
    import json
    for app in applications:
        job = db.query(Job).filter(Job.id == app.job_id).first()
        interviews = db.query(Interview).filter(Interview.application_id == app.id).order_by(Interview.created_at.desc()).all()
        
        attempts = []
        for interview in interviews:
            evaluation = None
            if interview.report_json:
                try:
                    data = json.loads(interview.report_json)
                    evaluation = data.get("evaluation", {})
                except:
                    pass
            
            attempts.append({
                "id": interview.id,
                "status": interview.status,
                "overall_score": interview.overall_score,
                "fluency_score": evaluation.get("fluency_score") if evaluation else None,
                "technical_score": evaluation.get("technical_score") if evaluation else None,
                "problem_solving_score": evaluation.get("problem_solving_score") if evaluation else None,
                "conceptual_score": evaluation.get("conceptual_score") if evaluation else None,
                "created_at": interview.created_at,
                "evaluation_summary": evaluation.get("executive_summary") if evaluation else None,
                "speech_and_fluency_improvements": evaluation.get("speech_and_fluency_improvements") if evaluation else [],
                "strengths": evaluation.get("strengths") if evaluation else [],
                "weaknesses": evaluation.get("weaknesses") if evaluation else []
            })
            
        results.append({
            "id": app.id,
            "job_id": app.job_id,
            "status": app.status.value,
            "created_at": app.created_at,
            "job": {
                "title": job.title,
                "company_name": "Mock Interview",
                "location": job.location,
                "employment_type": job.employment_type
            },
            "attempts": attempts
        })
    return results

@router.post("/jobs/{job_id}/apply", dependencies=[Depends(plan.require("jobs"))])
def apply_to_job(
    job_id: int,
    app_in: ApplicationCreate,
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_student)
):
    student = db.query(Student).filter(Student.user_id == current_user.id).first()
    job = db.query(Job).filter(Job.id == job_id).first()
    
    if not job or not job.is_active:
        raise HTTPException(status_code=404, detail="Job not found or inactive")
        
    existing_app = db.query(Application).filter(
        Application.job_id == job_id,
        Application.student_id == student.id
    ).first()
    
    if existing_app:
        raise HTTPException(status_code=400, detail="Already applied to this job")
        
    application = Application(
        student_id=student.id,
        job_id=job.id,
        resume_id=app_in.resume_id,
        status=ApplicationStatus.APPLIED,
        is_mock=app_in.is_mock
    )
    db.add(application)
    db.commit()
    db.refresh(application)
    
    return application

from fastapi import UploadFile, File
from app.models.all_models import Resume
import PyPDF2
import io
from app.worker.tasks import analyze_resume

@router.post("/resumes/upload", dependencies=[Depends(plan.require("overview"))])
def upload_resume(
    file: UploadFile = File(...),
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_student)
):
    student = db.query(Student).filter(Student.user_id == current_user.id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student profile not found")

    if not file.filename.endswith('.pdf'):
        raise HTTPException(status_code=400, detail="Only PDF files are supported")

    content = file.file.read()  # sync endpoint: runs in a worker thread, not blocking others
    
    # Extract text using PyPDF2
    text = ""
    try:
        pdf_reader = PyPDF2.PdfReader(io.BytesIO(content))
        for page in pdf_reader.pages:
            page_text = page.extract_text()
            if page_text:
                text += page_text + "\n"
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to parse PDF: {str(e)}")

    # Monthly resume analysis limit (raises 429 when used up)
    from app.services import usage
    usage_event = usage.reserve(db, student.id, usage.RESUME_ANALYSIS)

    # Save the file to disk so it can be downloaded later
    import os
    import time
    uploads_dir = os.path.join(os.getcwd(), "uploads", "resumes")
    os.makedirs(uploads_dir, exist_ok=True)
    
    # Clean the filename and make it unique
    safe_filename = "".join([c for c in file.filename if c.isalpha() or c.isdigit() or c=='.']).rstrip()
    unique_filename = f"resume_student_{student.id}_{int(time.time())}_{safe_filename}"
    filepath = os.path.join(uploads_dir, unique_filename)
    
    with open(filepath, "wb") as f:
        f.write(content)
        
    relative_url = f"/uploads/resumes/{unique_filename}"

    # Create Resume record
    resume = Resume(
        student_id=student.id,
        file_url=relative_url,
        extracted_text=text,
        overall_score=0.0 # Will be updated by AI worker
    )
    db.add(resume)
    db.flush()
    usage_event.ref_id = resume.id
    db.commit()
    db.refresh(resume)

    # Trigger AI analysis background task
    analyze_resume.delay(resume.id)

    return {"message": "Resume uploaded successfully, AI analysis started", "resume_id": resume.id}

from app.models.all_models import Interview
@router.get("/interviews", dependencies=[Depends(plan.require("mock_interviews"))])
def get_student_interviews(
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_student)
):
    student = db.query(Student).filter(Student.user_id == current_user.id).first()
    
    # Get all applications for this student
    applications = db.query(Application).filter(Application.student_id == student.id).all()
    app_ids = [app.id for app in applications]
    
    if not app_ids:
        return []
        
    interviews = db.query(Interview).filter(Interview.application_id.in_(app_ids)).order_by(Interview.created_at.desc()).all()
    
    results = []
    import json
    for interview in interviews:
        app = next((a for a in applications if a.id == interview.application_id), None)
        job = db.query(Job).filter(Job.id == app.job_id).first() if app else None
        
        evaluation = None
        if interview.report_json:
            try:
                data = json.loads(interview.report_json)
                evaluation = data.get("evaluation", {})
            except:
                pass
                
        results.append({
            "id": interview.id,
            "application_id": interview.application_id,
            "job_title": job.title if job else "Unknown",
            "company_name": job.company.name if (job and job.company) else (job.description.split('\n')[0].replace('**Company:**', '').strip() if (job and job.source == 'JSearch') else "Unknown"),
            "status": interview.status,
            "overall_score": interview.overall_score,
            "fluency_score": evaluation.get("fluency_score") if evaluation else None,
            "technical_score": evaluation.get("technical_score") if evaluation else None,
            "problem_solving_score": evaluation.get("problem_solving_score") if evaluation else None,
            "conceptual_score": evaluation.get("conceptual_score") if evaluation else None,
            "created_at": interview.created_at,
            "evaluation_summary": evaluation.get("executive_summary") if evaluation else None,
            "speech_and_fluency_improvements": evaluation.get("speech_and_fluency_improvements") if evaluation else [],
            "strengths": evaluation.get("strengths") if evaluation else [],
            "weaknesses": evaluation.get("weaknesses") if evaluation else []
        })
        
    return results


@router.get("/usage", dependencies=[Depends(plan.require("overview"))])
def get_my_usage(
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_student)
):
    """Interviews left this week and resume analyses left this month."""
    from app.services import usage
    student = db.query(Student).filter(Student.user_id == current_user.id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student profile not found")
    return usage.get_usage(db, student.id)


class EmailPreferences(BaseModel):
    job_emails: bool


@router.get("/me/email-preferences")
def get_email_preferences(
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_student)
):
    student = db.query(Student).filter(Student.user_id == current_user.id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student profile not found")
    return {"job_emails": bool(student.job_emails)}


@router.put("/me/email-preferences")
def update_email_preferences(
    prefs: EmailPreferences,
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_student)
):
    student = db.query(Student).filter(Student.user_id == current_user.id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student profile not found")
    student.job_emails = prefs.job_emails
    db.commit()
    return {"job_emails": bool(student.job_emails)}


def _unsubscribe(db: Session, u: int, t: str) -> bool:
    from app.services import job_emails
    if not job_emails.check_unsubscribe_token(u, t):
        return False
    student = db.query(Student).filter(Student.id == u).first()
    if not student:
        return False
    student.job_emails = False
    db.commit()
    return True


def _unsubscribe_page(ok: bool):
    from fastapi.responses import HTMLResponse
    msg = ("You're unsubscribed from Interview Agent job emails. You can turn them back on anytime in Settings."
           if ok else "This unsubscribe link isn't valid. You can turn job emails off in Settings.")
    return HTMLResponse(
        f"""<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1">
        <title>Interview Agent</title></head>
        <body style="font-family:Arial,sans-serif;background:#f1f5f9;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;">
        <div style="background:#fff;padding:32px;border-radius:12px;max-width:420px;text-align:center;box-shadow:0 2px 8px rgba(0,0,0,.06);">
        <h2 style="color:#1B3B5C;margin-top:0;">Interview Agent</h2><p style="color:#374151;">{msg}</p></div></body></html>""",
        status_code=200 if ok else 400,
    )


@router.get("/email/unsubscribe")
def unsubscribe_from_job_emails_link(u: int, t: str, db: Session = Depends(deps.get_db)):
    """Unsubscribe link in job emails (no login needed)."""
    return _unsubscribe_page(_unsubscribe(db, u, t))


@router.post("/email/unsubscribe")
def unsubscribe_from_job_emails_one_click(u: int, t: str, db: Session = Depends(deps.get_db)):
    """One-click unsubscribe (List-Unsubscribe-Post) used by Gmail and Yahoo."""
    return _unsubscribe_page(_unsubscribe(db, u, t))

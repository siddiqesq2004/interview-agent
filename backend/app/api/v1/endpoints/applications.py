from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.api import deps
from app.models.user import User
from app.models.all_models import Company, Application, ApplicationStatus, Interview
from pydantic import BaseModel

router = APIRouter()

@router.get("/company/jobs/{job_id}/applications")
def get_job_applications(
    job_id: int,
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_company)
):
    company = db.query(Company).filter(Company.user_id == current_user.id).first()
    applications = db.query(Application).filter(
        Application.job_id == job_id,
        Application.job.has(company_id=company.id)
    ).all()
    return applications

def _own_application(db: Session, user: User, app_id: int) -> Application:
    """The application, if it is for one of this company's jobs (404 otherwise)."""
    company = db.query(Company).filter(Company.user_id == user.id).first()
    app = db.query(Application).filter(Application.id == app_id).first()
    if not company or not app or not app.job or app.job.company_id != company.id:
        raise HTTPException(status_code=404, detail="Application not found")
    return app

@router.post("/{app_id}/shortlist")
def shortlist_application(
    app_id: int,
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_company)
):
    app = _own_application(db, current_user, app_id)
    app.status = ApplicationStatus.SHORTLISTED
    db.commit()
    
    # Trigger interview availability logic here
    # E.g. app.status = ApplicationStatus.INTERVIEW_AVAILABLE
    
    return {"message": "Application shortlisted"}

@router.post("/{app_id}/waitlist")
def waitlist_application(
    app_id: int,
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_company)
):
    app = _own_application(db, current_user, app_id)
    app.status = ApplicationStatus.WAITLISTED
    db.commit()
    return {"message": "Application waitlisted"}

@router.post("/{app_id}/hire")
def hire_application(
    app_id: int,
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_company)
):
    app = _own_application(db, current_user, app_id)
    app.status = ApplicationStatus.HIRED
    db.commit()
    return {"message": "Applicant hired"}

@router.post("/{app_id}/reject")
def reject_application(
    app_id: int,
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_company)
):
    app = _own_application(db, current_user, app_id)
    app.status = ApplicationStatus.REJECTED
    db.commit()
    return {"message": "Applicant rejected"}

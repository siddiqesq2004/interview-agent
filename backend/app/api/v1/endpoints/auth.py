from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from app.db.session import SessionLocal
from app.api import deps
from app.core import security
from app.core.config import settings
from app.models.user import User, UserRole
from app.models.all_models import Company, Student
from pydantic import BaseModel, EmailStr
from typing import Optional
import random
import secrets
import uuid
import redis
from app.services import files
from app.services.google_auth import GoogleProfile, verify_google_credential
from app.services.turnstile import require_turnstile
from app.worker.email_tasks import send_verification_email, send_password_reset_email

redis_client = redis.from_url(settings.REDIS_URL, decode_responses=True)

router = APIRouter()

class Token(BaseModel):
    access_token: str
    token_type: str

class CompanyRegister(BaseModel):
    email: EmailStr
    password: str
    name: str
    phone: str
    company_size: str
    accept_terms: bool = False
    accept_privacy: bool = False

class StudentRegister(BaseModel):
    email: EmailStr
    password: str
    name: str
    college: str
    accept_terms: bool = False
    accept_privacy: bool = False

class GoogleCredential(BaseModel):
    credential: str

class GoogleRegister(GoogleCredential):
    name: str
    college: str
    accept_terms: bool = False
    accept_privacy: bool = False

class GoogleLoginResult(BaseModel):
    # With an account: the token. Without one: what to prefill on the last sign-up step.
    access_token: Optional[str] = None
    token_type: str = "bearer"
    needs_registration: bool = False
    email: Optional[str] = None
    name: Optional[str] = None

class VerifyEmail(BaseModel):
    email: EmailStr
    otp: str

class ForgotPassword(BaseModel):
    email: EmailStr

class ResetPassword(BaseModel):
    token: str
    new_password: str

def require_consent(accept_terms: bool, accept_privacy: bool) -> None:
    """New accounts are only created once both sign-up boxes are ticked."""
    if not (accept_terms and accept_privacy):
        raise HTTPException(
            status_code=400,
            detail="Please accept the terms and agree to the use of your data to create an account.",
        )

@router.post("/login", response_model=Token, dependencies=[Depends(require_turnstile)])
def login_access_token(
    db: Session = Depends(deps.get_db),
    form_data: OAuth2PasswordRequestForm = Depends()
):
    user = db.query(User).filter(User.email == form_data.username).first()
    if not user or not security.verify_password(form_data.password, user.hashed_password):
        raise HTTPException(status_code=400, detail="Incorrect email or password")
    elif not user.is_active:
        raise HTTPException(status_code=400, detail="Inactive user")
    elif not user.is_email_verified and user.role == UserRole.STUDENT:
        otp = "".join([str(random.randint(0, 9)) for _ in range(6)])
        redis_client.setex(f"auth:otp:{user.email}", 600, otp)
        send_verification_email.delay(user.email, otp)
        raise HTTPException(status_code=403, detail="Email not verified. A new verification code has been sent.")
    
    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = security.create_access_token(
        user.id, expires_delta=access_token_expires
    )
    return {"access_token": access_token, "token_type": "bearer"}

def _google_user(db: Session, profile: GoogleProfile) -> Optional[User]:
    """The account this Google user signs in to, linking one with the same email."""
    user = db.query(User).filter(User.google_sub == profile.sub).first()
    if not user:
        # Older accounts keep the email as it was typed, so ignore upper/lower case.
        user = (
            db.query(User)
            .filter(func.lower(User.email) == profile.email)
            .order_by(User.is_email_verified.desc().nullslast(), User.id)
            .first()
        )
        if not user:
            return None
        if user.google_sub or not profile.owns_mailbox:
            raise HTTPException(
                status_code=400,
                detail="An account with this email already exists. Please sign in with your password.",
            )
        if user.role == UserRole.STUDENT and not user.is_email_verified:
            # Whoever registered never proved the email was theirs. Drop their
            # password so they can't share the account with its real owner.
            user.hashed_password = security.get_password_hash(secrets.token_urlsafe(32))
        user.google_sub = profile.sub
        if user.role == UserRole.STUDENT:
            user.is_email_verified = True
        db.commit()
    if not user.is_active:
        raise HTTPException(status_code=400, detail="Inactive user")
    return user

@router.get("/google/config")
def google_config():
    return {"client_id": settings.GOOGLE_CLIENT_ID}

@router.post("/google", response_model=GoogleLoginResult)
def google_login(data: GoogleCredential, db: Session = Depends(deps.get_db)):
    """Sign in with Google. Never creates an account: that needs /google/register."""
    profile = verify_google_credential(data.credential)
    user = _google_user(db, profile)
    if not user:
        return GoogleLoginResult(needs_registration=True, email=profile.email, name=profile.name)
    return GoogleLoginResult(access_token=security.create_access_token(user.id))

@router.post("/google/register", response_model=Token)
def google_register(data: GoogleRegister, db: Session = Depends(deps.get_db)):
    """Create a student account for a Google user. The email needs no code: Google verified it."""
    profile = verify_google_credential(data.credential)
    user = _google_user(db, profile)
    if not user:
        name, college = data.name.strip(), data.college.strip()
        if not name or not college:
            raise HTTPException(status_code=400, detail="Please enter your name and college.")
        require_consent(data.accept_terms, data.accept_privacy)
        user = User(
            email=profile.email,
            google_sub=profile.sub,
            # Unknown to anyone. "Forgot password" lets the student set their own.
            hashed_password=security.get_password_hash(secrets.token_urlsafe(32)),
            role=UserRole.STUDENT,
            is_email_verified=True,
            terms_accepted_at=datetime.utcnow(),
            terms_version=settings.TERMS_VERSION,
        )
        db.add(user)
        try:
            db.flush()
            db.add(Student(
                user_id=user.id,
                name=name,
                college=college,
                plan="free",
                trial_ends_at=datetime.utcnow() + timedelta(days=settings.FREE_TRIAL_DAYS),
            ))
            db.commit()
        except IntegrityError:  # Double click: the other request created the account.
            db.rollback()
            user = _google_user(db, profile)
            if not user:
                raise HTTPException(status_code=400, detail="Email already registered")
    return {"access_token": security.create_access_token(user.id), "token_type": "bearer"}

@router.post("/me/profile-picture")
def upload_profile_picture(
    file: UploadFile = File(...),
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_user)
):
    import os
    import time
    
    if not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="File must be an image")
        
    uploads_dir = os.path.join(os.getcwd(), "uploads", "profile_pics")
    os.makedirs(uploads_dir, exist_ok=True)
    
    safe_filename = "".join([c for c in file.filename if c.isalpha() or c.isdigit() or c=='.']).rstrip()
    unique_filename = f"user_{current_user.id}_{int(time.time())}_{safe_filename}"
    filepath = os.path.join(uploads_dir, unique_filename)
    
    content = file.file.read()
    with open(filepath, "wb") as f:
        f.write(content)
        
    relative_url = f"/uploads/profile_pics/{unique_filename}"
    
    # Update DB
    previous_url = current_user.profile_pic_url
    current_user.profile_pic_url = relative_url
    db.commit()
    if previous_url and previous_url != relative_url:
        files.remove([previous_url])
    db.refresh(current_user)
    
    return {"message": "Profile picture updated successfully", "url": files.signed_url(relative_url)}

@router.post("/register/company", dependencies=[Depends(require_turnstile)])
def register_company(
    company_in: CompanyRegister,
    db: Session = Depends(deps.get_db)
):
    require_consent(company_in.accept_terms, company_in.accept_privacy)
    if db.query(User).filter(User.email == company_in.email).first():
        raise HTTPException(status_code=400, detail="Email already registered")
        
    user = User(
        email=company_in.email,
        hashed_password=security.get_password_hash(company_in.password),
        role=UserRole.COMPANY,
        terms_accepted_at=datetime.utcnow(),
        terms_version=settings.TERMS_VERSION,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    
    company = Company(
        user_id=user.id,
        name=company_in.name,
        official_email=company_in.email,
        phone=company_in.phone,
        company_size=company_in.company_size,
    )
    db.add(company)
    db.commit()
    
    return {"message": "Company registered successfully. Pending Admin Approval."}

@router.post("/register/student", dependencies=[Depends(require_turnstile)])
def register_student(
    student_in: StudentRegister,
    db: Session = Depends(deps.get_db)
):
    require_consent(student_in.accept_terms, student_in.accept_privacy)
    if db.query(User).filter(User.email == student_in.email).first():
        raise HTTPException(status_code=400, detail="Email already registered")
        
    user = User(
        email=student_in.email,
        hashed_password=security.get_password_hash(student_in.password),
        role=UserRole.STUDENT,
        is_email_verified=False,
        terms_accepted_at=datetime.utcnow(),
        terms_version=settings.TERMS_VERSION,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    
    student = Student(
        user_id=user.id,
        name=student_in.name,
        college=student_in.college,
        plan="free",
        trial_ends_at=datetime.utcnow() + timedelta(days=settings.FREE_TRIAL_DAYS),
    )
    db.add(student)
    db.commit()
    
    # Generate 6-digit OTP
    otp = "".join([str(random.randint(0, 9)) for _ in range(6)])
    redis_client.setex(f"auth:otp:{student_in.email}", 600, otp)
    
    # Send email asynchronously
    send_verification_email.delay(student_in.email, otp)
    
    return {"message": "Verification code sent to email."}

@router.post("/verify-email", response_model=Token)
def verify_email(
    data: VerifyEmail,
    db: Session = Depends(deps.get_db)
):
    stored_otp = redis_client.get(f"auth:otp:{data.email}")
    if not stored_otp or stored_otp != data.otp:
        raise HTTPException(status_code=400, detail="Invalid or expired verification code")
        
    user = db.query(User).filter(User.email == data.email).first()
    if not user:
        raise HTTPException(status_code=400, detail="User not found")
        
    user.is_email_verified = True
    db.commit()
    
    redis_client.delete(f"auth:otp:{data.email}")
    
    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = security.create_access_token(
        user.id, expires_delta=access_token_expires
    )
    return {"access_token": access_token, "token_type": "bearer"}

@router.post("/forgot-password", dependencies=[Depends(require_turnstile)])
def forgot_password(
    data: ForgotPassword,
    db: Session = Depends(deps.get_db)
):
    user = db.query(User).filter(User.email == data.email).first()
    if not user:
        return {"message": "If that email exists, a reset link has been sent."}
        
    token = str(uuid.uuid4())
    redis_client.setex(f"auth:reset:{token}", 3600, data.email)
    
    send_password_reset_email.delay(data.email, token)
    return {"message": "If that email exists, a reset link has been sent."}

@router.post("/reset-password")
def reset_password(
    data: ResetPassword,
    db: Session = Depends(deps.get_db)
):
    email = redis_client.get(f"auth:reset:{data.token}")
    if not email:
        raise HTTPException(status_code=400, detail="Invalid or expired reset token")
        
    user = db.query(User).filter(User.email == email).first()
    if not user:
        raise HTTPException(status_code=400, detail="User not found")
        
    user.hashed_password = security.get_password_hash(data.new_password)
    db.commit()
    
    redis_client.delete(f"auth:reset:{data.token}")
    return {"message": "Password updated successfully"}

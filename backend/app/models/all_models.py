from sqlalchemy import Column, Integer, String, Boolean, Enum, ForeignKey, Text, DateTime, Float, Date
from sqlalchemy.orm import relationship
import enum
from datetime import datetime
from app.db.base_class import Base
from app.models.user import User

class CompanyStatus(str, enum.Enum):
    PENDING = "PENDING"
    APPROVED = "APPROVED"
    SUSPENDED = "SUSPENDED"

class ApplicationStatus(str, enum.Enum):
    APPLIED = "APPLIED"
    UNDER_REVIEW = "UNDER_REVIEW"
    SHORTLISTED = "SHORTLISTED"
    INTERVIEW_AVAILABLE = "INTERVIEW_AVAILABLE"
    INTERVIEW_IN_PROGRESS = "INTERVIEW_IN_PROGRESS"
    INTERVIEW_COMPLETED = "INTERVIEW_COMPLETED"
    FINAL_REVIEW = "FINAL_REVIEW"
    HIRED = "HIRED"
    WAITLISTED = "WAITLISTED"
    REJECTED = "REJECTED"

class Company(Base):
    __tablename__ = "companies"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), unique=True)
    name = Column(String, index=True)
    official_email = Column(String)
    phone = Column(String)
    website = Column(String)
    industry = Column(String)
    company_size = Column(String)
    description = Column(Text)
    address = Column(Text)
    city = Column(String)
    state = Column(String)
    country = Column(String)
    logo = Column(String, nullable=True)
    recruiter_name = Column(String)
    recruiter_designation = Column(String)
    status = Column(Enum(CompanyStatus), default=CompanyStatus.PENDING)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    user = relationship("User", backref="company_profile")
    jobs = relationship("Job", back_populates="company")

class SubscriptionPlan(Base):
    __tablename__ = "subscription_plans"
    
    id = Column(Integer, primary_key=True, index=True)
    plan_name = Column(String)
    price = Column(Float)
    currency = Column(String, default="INR")
    trial_days = Column(Integer, default=7)
    billing_cycle = Column(String)  # monthly, yearly
    auto_renew = Column(Boolean, default=True)
    status = Column(Boolean, default=True)

class Student(Base):
    __tablename__ = "students"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), unique=True)
    name = Column(String)
    phone = Column(String)
    college = Column(String)
    degree = Column(String)
    department = Column(String)
    graduation_year = Column(Integer)
    location = Column(String)
    resume_score = Column(Float, default=0.0)
    current_streak = Column(Integer, default=0)
    highest_streak = Column(Integer, default=0)
    last_active_date = Column(DateTime, nullable=True)
    total_points = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)
    # Plan: "free" (7-day trial, then locked) or "paid" until paid_until.
    plan = Column(String, default="free", nullable=False, server_default="free")
    trial_ends_at = Column(DateTime, nullable=True)
    paid_until = Column(DateTime, nullable=True)
    # Student's choice in Settings: "Email me about new jobs".
    job_emails = Column(Boolean, default=True, nullable=False, server_default="true")
    
    user = relationship("User", backref="student_profile")
    resumes = relationship("Resume", back_populates="student")
    applications = relationship("Application", back_populates="student")
    prep_notes = relationship("PrepNote", back_populates="student")

class Job(Base):
    __tablename__ = "jobs"
    
    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"))
    title = Column(String, index=True)
    department = Column(String)
    employment_type = Column(String)
    work_mode = Column(String)
    location = Column(String)
    salary = Column(String)
    vacancies = Column(Integer)
    application_deadline = Column(DateTime)
    description = Column(Text)
    responsibilities = Column(Text)
    requirements = Column(Text)
    preferred_qualifications = Column(Text)
    skills = Column(String)
    education = Column(String)
    experience = Column(String)
    benefits = Column(Text)
    is_active = Column(Boolean, default=True)
    source = Column(String, default="Internal") # Internal, Admin, JSearch, LinkedIn
    external_link = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    company = relationship("Company", back_populates="jobs")
    applications = relationship("Application", back_populates="job")

class Resume(Base):
    __tablename__ = "resumes"
    
    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id"))
    file_url = Column(String)
    extracted_text = Column(Text, nullable=True)
    ai_analysis_json = Column(Text, nullable=True)  # Store JSON as text
    overall_score = Column(Float, default=0.0)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    student = relationship("Student", back_populates="resumes")

class Application(Base):
    __tablename__ = "applications"
    
    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id"))
    job_id = Column(Integer, ForeignKey("jobs.id"))
    resume_id = Column(Integer, ForeignKey("resumes.id"))
    status = Column(Enum(ApplicationStatus), default=ApplicationStatus.APPLIED)
    match_score = Column(Float, default=0.0)
    ai_suitability_explanation = Column(Text, nullable=True)
    is_mock = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    student = relationship("Student", back_populates="applications")
    job = relationship("Job", back_populates="applications")
    resume = relationship("Resume")
    interviews = relationship("Interview", back_populates="application")

class Interview(Base):
    __tablename__ = "interviews"
    
    id = Column(Integer, primary_key=True, index=True)
    application_id = Column(Integer, ForeignKey("applications.id"))
    status = Column(String) # SCHEDULED, IN_PROGRESS, COMPLETED
    overall_score = Column(Float, default=0.0)
    report_json = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    application = relationship("Application", back_populates="interviews")
    questions = relationship("InterviewQuestion", back_populates="interview")

class InterviewQuestion(Base):
    __tablename__ = "interview_questions"
    
    id = Column(Integer, primary_key=True, index=True)
    interview_id = Column(Integer, ForeignKey("interviews.id"))
    question_number = Column(Integer)
    question_text = Column(Text)
    answer_audio_url = Column(String, nullable=True)
    answer_transcript = Column(Text, nullable=True)
    ai_evaluation_score = Column(Float, nullable=True)
    ai_feedback = Column(Text, nullable=True)
    
    interview = relationship("Interview", back_populates="questions")

class AIUsageLog(Base):
    __tablename__ = "ai_usage_logs"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    operation = Column(String)
    model = Column(String)
    input_tokens = Column(Integer)
    output_tokens = Column(Integer)
    cost_estimate = Column(Float)
    timestamp = Column(DateTime, default=datetime.utcnow)

class JSearchUsage(Base):
    __tablename__ = "jsearch_usage"
    
    id = Column(Integer, primary_key=True, index=True)
    year_month = Column(String, index=True, unique=True) # Format: YYYY-MM
    request_count = Column(Integer, default=0)
    last_sync = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

class PrepNote(Base):
    __tablename__ = "prep_notes"
    
    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id"))
    content = Column(Text)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    student = relationship("Student", back_populates="prep_notes")

class DailyPlan(Base):
    __tablename__ = "daily_plans"
    
    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id"))
    plan_date = Column(Date, nullable=False)
    plan_json = Column(Text)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    student = relationship("Student")

class UsageEvent(Base):
    """One row per unit of limited AI usage (an interview or a resume analysis).

    student_id is deliberately not a foreign key, so deleting a student never
    fails because of usage history.
    """
    __tablename__ = "usage_events"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, index=True, nullable=False)
    kind = Column(String, index=True, nullable=False)  # INTERVIEW, RESUME_ANALYSIS
    ref_id = Column(Integer, nullable=True, index=True)  # interviews.id or resumes.id
    status = Column(String, default="COUNTED", nullable=False)  # COUNTED, REFUNDED
    created_at = Column(DateTime, default=datetime.utcnow, index=True)


class JobEmailSent(Base):
    """One row per job included in a job email to a student.

    Used so a student is never sent the same job twice, and to count how many
    emails went out in the last 24 hours (mailbox sending limits). student_id
    and job_id are not foreign keys, so deleting a student or job never fails.
    """
    __tablename__ = "job_emails_sent"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, index=True, nullable=False)
    job_id = Column(Integer, index=True, nullable=False)
    kind = Column(String, nullable=False)  # MATCHES (paid) or NEW_OPENINGS (free / expired)
    sent_at = Column(DateTime, default=datetime.utcnow, index=True, nullable=False)

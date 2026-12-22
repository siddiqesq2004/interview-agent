import os
from typing import List, Union, Optional
from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import AnyHttpUrl, validator

class Settings(BaseSettings):
    PROJECT_NAME: str = "AI Recruitment Platform"
    API_V1_STR: str = "/api/v1"
    
    # CORS Configuration
    BACKEND_CORS_ORIGINS: List[AnyHttpUrl] = []
    
    @validator("BACKEND_CORS_ORIGINS", pre=True)
    def assemble_cors_origins(cls, v: Union[str, List[str]]) -> Union[List[str], str]:
        if isinstance(v, str) and not v.startswith("["):
            return [i.strip() for i in v.split(",")]
        elif isinstance(v, (list, str)):
            return v
        raise ValueError(v)

    # Database Configuration
    DATABASE_URL: str
    
    # Redis Configuration
    REDIS_URL: str
    
    # JWT Configuration
    JWT_SECRET: str
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 8  # 8 days
    
    # AI Keys
    CLAUDE_API_KEY: Optional[str] = None
    OPENAI_API_KEY: Optional[str] = None
    RAPIDAPI_KEY: Optional[str] = None
    
    # SMTP Configuration
    SMTP_HOST: str = "smtp.hostinger.com"
    SMTP_PORT: int = 587
    SMTP_USERNAME: str = "hiringagent@radinfotec.com"
    SMTP_PASSWORD: str = ""
    FRONTEND_URL: str = "http://localhost:3000"

    # Cloudflare Turnstile (bot check on sign-in, register, forgot password).
    # Set the secret in the server .env; while empty the check is skipped.
    TURNSTILE_SECRET_KEY: str = ""
    TURNSTILE_TIMEOUT_SECONDS: float = 8.0

    # Google sign-in. The client ID is public (every visitor's browser sees it).
    GOOGLE_CLIENT_ID: str = "53032442479-eqo8ht8gnrb9ds7hbrq0ktc2o8q9ff83.apps.googleusercontent.com"

    # --- Outgoing email ---
    # Name and address students see. EMAIL_FROM_ADDRESS defaults to SMTP_USERNAME;
    # set it when the SMTP login differs from the sender (e.g. Amazon SES, Brevo).
    EMAIL_FROM_NAME: str = "Interview Agent"
    EMAIL_FROM_ADDRESS: str = ""
    EMAIL_REPLY_TO: str = ""
    # Public site address used in email links (unsubscribe, upgrade, dashboard).
    PUBLIC_SITE_URL: str = "https://interview-agent.rademics.ai"
    # Job emails sent per rolling 24 hours. Hostinger mailboxes allow 1,000
    # (Business Starter) or 3,000 (Standard/Premium) per day, counting OTP and
    # password emails too, so keep headroom. Students not reached this run are
    # first in line next run.
    JOB_EMAILS_DAILY_LIMIT: int = 800
    # Pause between emails, so the mail server never sees a burst.
    JOB_EMAILS_SECONDS_BETWEEN: float = 1.5
    # Emails sent over one SMTP connection before reconnecting.
    JOB_EMAILS_PER_CONNECTION: int = 40

    # Version (date) of the terms and privacy policy people agree to when they
    # register. Keep in step with BUSINESS.updated in frontend legal.ts.
    TERMS_VERSION: str = "2026-12-22"
    # How long links to uploaded files (resumes, snapshots, photos) keep working.
    FILE_LINK_HOURS: int = 12

    # Per-student usage limits (resume-based and role-based interviews count together)
    INTERVIEW_WEEKLY_LIMIT: int = 2
    RESUME_ANALYSIS_MONTHLY_LIMIT: int = 4

    # Free trial length for new students (only Daily Prep is open during it).
    FREE_TRIAL_DAYS: int = 7

    # --- Scaling ---
    # Database connections kept open by EACH backend/worker process (PgBouncer
    # multiplexes them onto a small number of real Postgres connections).
    # (pool size + overflow) matches THREADPOOL_SIZE so a request never fails
    # waiting for a connection inside the process; PgBouncer queues the rest.
    DB_POOL_SIZE: int = 20
    DB_MAX_OVERFLOW: int = 40
    # Max simultaneous requests a backend process works on at once.
    THREADPOOL_SIZE: int = 60

    # Speech (voice to text, text to voice).
    #   "local":  run Whisper/Kokoro inside the API process (old behaviour, used
    #             when the speech_worker container is not running, e.g. on a laptop)
    #   "worker": send the work to the separate speech_worker container
    SPEECH_MODE: str = "local"
    SPEECH_TRANSCRIBE_TIMEOUT_SECONDS: int = 240
    SPEECH_TTS_TIMEOUT_SECONDS: int = 120
    # CPU threads each speech process may use.
    SPEECH_TORCH_THREADS: int = 2

    # Interview waiting room: how many live voice interviews run at the same time.
    # Everyone else waits in line and starts automatically when a slot opens.
    MAX_ACTIVE_INTERVIEWS: int = 12
    # Starting guess for the wait-time estimate (it learns from real interviews).
    AVG_INTERVIEW_MINUTES: int = 15

    # How long the prep page waits for AI questions before marking the interview failed.
    QUESTION_GENERATION_TIMEOUT_SECONDS: int = 180

    model_config = SettingsConfigDict(
        env_file=".env",
        env_ignore_empty=True,
        extra="ignore",
    )

settings = Settings()

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.api.v1.api import api_router
from app.db.base import Base
from app.db.session import engine

# Create tables, columns and indexes. Several API processes start at the same
# time, so a database lock makes them take turns instead of colliding.
from sqlalchemy import text

_INDEXES = [
    "CREATE INDEX IF NOT EXISTS ix_applications_student_id ON applications (student_id)",
    "CREATE INDEX IF NOT EXISTS ix_applications_job_id ON applications (job_id)",
    "CREATE INDEX IF NOT EXISTS ix_interviews_application_id ON interviews (application_id)",
    "CREATE INDEX IF NOT EXISTS ix_interview_questions_interview_id ON interview_questions (interview_id)",
    "CREATE INDEX IF NOT EXISTS ix_resumes_student_id ON resumes (student_id)",
    "CREATE INDEX IF NOT EXISTS ix_prep_notes_student_id ON prep_notes (student_id)",
    "CREATE INDEX IF NOT EXISTS ix_daily_plans_student_id ON daily_plans (student_id)",
    "CREATE INDEX IF NOT EXISTS ix_jobs_is_active_created ON jobs (is_active, created_at)",
    "CREATE INDEX IF NOT EXISTS ix_students_points ON students (total_points DESC, current_streak DESC)",
]

# If the database is unreachable this raises, the container restarts and tries again.
with engine.begin() as conn:
    conn.execute(text("SELECT pg_advisory_xact_lock(724501)"))
    Base.metadata.create_all(bind=conn)

try:
    with engine.begin() as conn:
        # Auto-migration for profile_pic_url (safe zero-touch deployment)
        conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS profile_pic_url VARCHAR;"))
        conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS is_email_verified BOOLEAN DEFAULT FALSE;"))
        conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS terms_accepted_at TIMESTAMP;"))
        conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS terms_version VARCHAR;"))
except Exception as e:
    print(f"Migration error (safe to ignore if column exists): {e}")

# Google sign-in.
try:
    with engine.begin() as conn:
        conn.execute(text("SELECT pg_advisory_xact_lock(724501)"))
        conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS google_sub VARCHAR;"))
        conn.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS ix_users_google_sub ON users (google_sub);"))
except Exception as e:
    print(f"Migration error (safe to ignore if column exists): {e}")

# Free trial / paid plan columns. Existing students get a trial that ends
# FREE_TRIAL_DAYS after they signed up.
try:
    with engine.begin() as conn:
        conn.execute(text("SELECT pg_advisory_xact_lock(724501)"))
        conn.execute(text("ALTER TABLE students ADD COLUMN IF NOT EXISTS plan VARCHAR NOT NULL DEFAULT 'free';"))
        conn.execute(text("ALTER TABLE students ADD COLUMN IF NOT EXISTS trial_ends_at TIMESTAMP;"))
        conn.execute(text("ALTER TABLE students ADD COLUMN IF NOT EXISTS paid_until TIMESTAMP;"))
        conn.execute(text("ALTER TABLE students ADD COLUMN IF NOT EXISTS job_emails BOOLEAN NOT NULL DEFAULT TRUE;"))
        conn.execute(
            text("UPDATE students SET trial_ends_at = COALESCE(created_at, NOW()) + make_interval(days => :d) WHERE trial_ends_at IS NULL"),
            {"d": settings.FREE_TRIAL_DAYS},
        )
except Exception as e:
    print(f"Migration error (safe to ignore if column exists): {e}")

# Indexes keep student pages fast as the tables grow to many thousands of rows.
for _stmt in _INDEXES:
    try:
        with engine.begin() as conn:
            conn.execute(text("SELECT pg_advisory_xact_lock(724501)"))
            conn.execute(text(_stmt))
    except Exception as e:
        print(f"Index creation skipped: {e}")

app = FastAPI(
    title=settings.PROJECT_NAME,
    openapi_url=f"{settings.API_V1_STR}/openapi.json"
)

# Set all CORS enabled origins
if settings.BACKEND_CORS_ORIGINS:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[str(origin) for origin in settings.BACKEND_CORS_ORIGINS],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

app.include_router(api_router, prefix=settings.API_V1_STR)


@app.on_event("startup")
async def _raise_threadpool_limit():
    # Each normal (non-async) request runs in a worker thread. The default of 40
    # threads per process is too low when hundreds of students are online.
    import anyio
    anyio.to_thread.current_default_thread_limiter().total_tokens = settings.THREADPOOL_SIZE

import os
from fastapi import HTTPException
from fastapi.responses import FileResponse
from app.services import files
os.makedirs("uploads/snapshots", exist_ok=True)


@app.get("/uploads/{file_path:path}", include_in_schema=False)
def get_uploaded_file(file_path: str, e: int = 0, s: str = ""):
    url = files.UPLOADS_URL + file_path
    path = files.local_path(url) if files.is_valid(url, e, s) else None
    if not path or not os.path.isfile(path):
        raise HTTPException(status_code=404, detail="File not found or link expired")
    headers = {"Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff"}
    if not path.lower().endswith(".pdf"):
        # An uploaded image (such as an SVG) must never run scripts on our site.
        headers["Content-Security-Policy"] = "default-src 'none'; style-src 'unsafe-inline'; sandbox"
    return FileResponse(path, headers=headers)

@app.get("/")
def root():
    return {"message": "Welcome to AI Recruitment Platform API"}

@app.get("/health")
def health_check():
    return {"status": "healthy"}

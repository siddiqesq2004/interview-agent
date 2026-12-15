"""Create load-test students (and ready-to-run interviews) in the database.

Run inside the backend image, e.g.
  docker run --rm --network interview-agent_ai_network -v $PWD/loadtest:/loadtest -w /app -e PYTHONPATH=/app \
    -e DATABASE_URL=postgresql://postgres:postgres@pgbouncer:5432/ai_recruitment \
    -e REDIS_URL=redis://redis:6379/0 -e JWT_SECRET=supersecretkey \
    interview-agent-backend-lite python /loadtest/seed.py 2000 60

Writes /loadtest/seed_output.json with tokens and interview ids for the test client.
Only for a local copy of the site. Never run against the live database.
"""
import json
import sys
from datetime import datetime

from app.core.security import get_password_hash, create_access_token
from app.db.session import SessionLocal
from app.db.base import Base  # noqa: F401  (registers models)
from app.models.user import User, UserRole
from app.models.all_models import Student, Resume, Job, Application, Interview, InterviewQuestion

N_STUDENTS = int(sys.argv[1]) if len(sys.argv) > 1 else 1000
N_INTERVIEWS = int(sys.argv[2]) if len(sys.argv) > 2 else 40
PASSWORD = "LoadTest#2026"

db = SessionLocal()
pw_hash = get_password_hash(PASSWORD)

# A few jobs so job pages have content
if db.query(Job).filter(Job.source == "LOADTEST").count() == 0:
    for i in range(40):
        db.add(Job(title=f"Software Engineer {i}", department="Engineering", location="Chennai",
                   skills="python, sql, react, docker", description="Load-test job", source="LOADTEST",
                   is_active=True, vacancies=3))
    db.commit()
job = db.query(Job).filter(Job.source == "LOADTEST").first()

students = []
existing = {u.email: u for u in db.query(User).filter(User.email.like("loadtest+%")).all()}
for i in range(N_STUDENTS):
    email = f"loadtest+{i}@example.com"
    user = existing.get(email)
    if not user:
        user = User(email=email, hashed_password=pw_hash, role=UserRole.STUDENT,
                    is_active=True, is_email_verified=True)
        db.add(user)
        db.flush()
        st = Student(user_id=user.id, name=f"Load Test {i}", college="Test College", total_points=i % 500)
        db.add(st)
        db.flush()
        db.add(Resume(student_id=st.id, file_url="", extracted_text="Python developer with SQL and React.",
                      ai_analysis_json=json.dumps({"strengths": ["python", "sql", "react"]}), overall_score=72.0))
    students.append(user)
    if i % 500 == 0:
        db.commit()
db.commit()

out = {"password": PASSWORD, "students": [], "interviews": []}
for i, user in enumerate(students):
    out["students"].append({"email": user.email, "token": create_access_token(user.id)})

# Interviews with 5 questions each, ready to enter the room
for i in range(N_INTERVIEWS):
    user = students[i]
    st = db.query(Student).filter(Student.user_id == user.id).first()
    resume = db.query(Resume).filter(Resume.student_id == st.id).first()
    app = Application(student_id=st.id, job_id=job.id, resume_id=resume.id, is_mock=True,
                      status="INTERVIEW_AVAILABLE")
    db.add(app)
    db.flush()
    iv = Interview(application_id=app.id, status="IN_PROGRESS", created_at=datetime.utcnow())
    db.add(iv)
    db.flush()
    for n in range(1, 6):
        db.add(InterviewQuestion(interview_id=iv.id, question_number=n,
                                 question_text=f"Question {n}: explain a project where you used Python."))
    out["interviews"].append({"interview_id": iv.id, "token": create_access_token(user.id)})
db.commit()
db.close()

with open("/loadtest/seed_output.json", "w") as f:
    json.dump(out, f)
print(f"Seeded {len(out['students'])} students and {len(out['interviews'])} interviews")

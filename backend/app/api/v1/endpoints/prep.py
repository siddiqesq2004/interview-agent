from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from pydantic import BaseModel
import json

from app.api import deps
from app.services import plan
from app.models.user import User
from app.models.all_models import Student, PrepNote, Resume, Interview, Application
from app.core.config import settings
import requests

router = APIRouter()

class NoteCreate(BaseModel):
    content: str

@router.get("/daily-plan", dependencies=[Depends(plan.require("daily_prep"))])
def get_daily_prep_plan(
    plan_date: str = None,
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_student)
):
    from datetime import datetime
    from app.models.all_models import DailyPlan
    
    student = db.query(Student).filter(Student.user_id == current_user.id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student profile not found")
        
    target_date = datetime.utcnow().date()
    if plan_date:
        try:
            target_date = datetime.strptime(plan_date, "%Y-%m-%d").date()
        except ValueError:
            pass
            
    # Check if we already have a plan for this date
    existing_plan = db.query(DailyPlan).filter(
        DailyPlan.student_id == student.id, 
        DailyPlan.plan_date == target_date
    ).first()
    
    if existing_plan:
        return json.loads(existing_plan.plan_json)
        
    # If it's in the past and no plan exists, return empty
    if target_date < datetime.utcnow().date():
        return {
            "focus_area": "No plan generated",
            "reason": "You did not generate an AI prep plan on this date.",
            "action_items": []
        }
        
    # Get latest resume analysis
    latest_resume = db.query(Resume).filter(Resume.student_id == student.id).order_by(Resume.created_at.desc()).first()
    resume_analysis = latest_resume.ai_analysis_json if latest_resume else "No resume analysis available."
    
    # Get latest interview score
    latest_interview = db.query(Interview).join(Application).filter(Application.student_id == student.id).order_by(Interview.created_at.desc()).first()
    interview_score = latest_interview.overall_score if latest_interview else "No previous interviews."
    interview_report = latest_interview.report_json if latest_interview else ""
    student_id = student.id
    # End the database transaction before the (slow) AI call, so this request
    # doesn't hold a database connection while it waits for Claude.
    db.commit()

    # If generating failed a few minutes ago (e.g. AI busy), don't call Claude on
    # every dashboard refresh: show the general plan for a while instead.
    fail_key = f"dailyplan:fail:{student_id}:{target_date.isoformat()}"
    try:
        import redis
        _r = redis.Redis.from_url(settings.REDIS_URL, socket_timeout=2)
        recently_failed = _r.get(fail_key) is not None
    except Exception:
        _r, recently_failed = None, False
    
    prompt = f"""
    You are an AI interview coach. Based on the student's data, generate a short, actionable daily practice plan for them.
    
    CRITICAL: ALWAYS include one specific, actionable bullet point in the action_items about how to give a self-introduction efficiently without taking much time (e.g. keeping it under 60-90 seconds, focusing on 2-3 key highlights, etc.).
    
    Resume Analysis: {resume_analysis}
    Last Interview Score: {interview_score}
    Last Interview Report: {interview_report}
    
    Format the response strictly in JSON with these keys:
    "focus_area": string (e.g., "Behavioral Introduction", "React Technical Questions"),
    "reason": string (Why this was chosen based on their data),
    "action_items": list of strings (3 actionable things to practice today, including the mandatory self-intro point)
    """
    
    try:
        if recently_failed:
            raise Exception("recent generation failed, using the general plan for now")
        api_key = settings.CLAUDE_API_KEY
        if not api_key:
            raise Exception("CLAUDE_API_KEY missing")
            
        headers = {
            "x-api-key": api_key,
            "anthropic-version": "2023-06-01",
            "content-type": "application/json"
        }
        
        payload = {
            "model": "claude-haiku-4-5-20251001",
            "max_tokens": 1024,
            "messages": [
                {
                    "role": "user",
                    "content": prompt
                }
            ]
        }
        
        response = requests.post(
            "https://api.anthropic.com/v1/messages",
            headers=headers,
            json=payload,
            timeout=30
        )
        response.raise_for_status()
        plan_json = response.json()["content"][0]["text"]
        
        # Find json block if markdown is present
        if "```json" in plan_json:
            plan_json = plan_json.split("```json")[1].split("```")[0].strip()
        elif "```" in plan_json:
            plan_json = plan_json.split("```")[1].strip()
            
        parsed_plan = json.loads(plan_json)
        
        # Save to DB
        new_plan = DailyPlan(
            student_id=student_id,
            plan_date=target_date,
            plan_json=json.dumps(parsed_plan)
        )
        db.add(new_plan)
        db.commit()
        
        return parsed_plan
    except Exception as e:
        db.rollback()
        if not recently_failed:
            print(f"Error generating daily plan: {e}")
            if _r is not None:
                try:
                    _r.set(fail_key, "1", ex=900)
                except Exception:
                    pass
        return {
            "focus_area": "General Interview Prep", 
            "reason": "Consistent practice makes perfect.", 
            "action_items": [
                "Practice your 60-second introduction: highlight your major, 2 key skills, and 1 relevant project.", 
                "Review a recent project and your contribution.", 
                "Do a short mock interview."
            ]
        }

@router.get("/notes", dependencies=[Depends(plan.require("notes"))])
def get_notes(
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_student)
):
    student = db.query(Student).filter(Student.user_id == current_user.id).first()
    notes = db.query(PrepNote).filter(PrepNote.student_id == student.id).order_by(PrepNote.created_at.desc()).all()
    return [{"id": n.id, "content": n.content, "created_at": n.created_at.isoformat()} for n in notes]

@router.post("/notes", dependencies=[Depends(plan.require("notes"))])
def create_note(
    note_in: NoteCreate,
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_student)
):
    student = db.query(Student).filter(Student.user_id == current_user.id).first()
    note = PrepNote(student_id=student.id, content=note_in.content)
    db.add(note)
    db.commit()
    db.refresh(note)
    return {"id": note.id, "content": note.content, "created_at": note.created_at.isoformat()}

@router.delete("/notes/{note_id}", dependencies=[Depends(plan.require("notes"))])
def delete_note(
    note_id: int,
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_student)
):
    student = db.query(Student).filter(Student.user_id == current_user.id).first()
    note = db.query(PrepNote).filter(PrepNote.id == note_id, PrepNote.student_id == student.id).first()
    if not note:
        raise HTTPException(status_code=404, detail="Note not found")
    
    db.delete(note)
    db.commit()
    return {"message": "Note deleted"}

@router.put("/notes/{note_id}", dependencies=[Depends(plan.require("notes"))])
def update_note(
    note_id: int,
    note_in: NoteCreate,
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_student)
):
    student = db.query(Student).filter(Student.user_id == current_user.id).first()
    note = db.query(PrepNote).filter(PrepNote.id == note_id, PrepNote.student_id == student.id).first()
    if not note:
        raise HTTPException(status_code=404, detail="Note not found")
    
    note.content = note_in.content
    db.commit()
    db.refresh(note)
    return {"id": note.id, "content": note.content, "created_at": note.created_at.isoformat()}

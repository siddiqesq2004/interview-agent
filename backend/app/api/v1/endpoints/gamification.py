from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from datetime import datetime, date, timedelta
from typing import List, Dict

from app.api import deps
from app.services import plan
from app.models.user import User
from app.models.all_models import Student

router = APIRouter()

@router.post("/record-activity", dependencies=[Depends(plan.require("overview"))])
def record_activity(
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_student)
):
    """
    Record daily login/activity. Updates streaks and awards daily points.
    """
    student = db.query(Student).filter(Student.user_id == current_user.id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student profile not found")

    today = date.today()
    
    if student.last_active_date:
        last_active = student.last_active_date.date()
        
        if last_active == today:
            # Already active today, no new streak increment
            return {"message": "Activity already recorded today", "current_streak": student.current_streak, "total_points": student.total_points}
        
        elif last_active == today - timedelta(days=1):
            # Consecutive day!
            student.current_streak += 1
            student.total_points += 10 # 10 points for daily login
        else:
            # Streak broken
            student.current_streak = 1
            student.total_points += 10
    else:
        # First time activity
        student.current_streak = 1
        student.total_points += 10

    # Update highest streak
    if student.current_streak > student.highest_streak:
        student.highest_streak = student.current_streak

    student.last_active_date = datetime.utcnow()
    db.commit()
    db.refresh(student)

    return {
        "message": "Activity recorded successfully",
        "current_streak": student.current_streak,
        "highest_streak": student.highest_streak,
        "total_points": student.total_points,
        "points_earned": 10
    }

@router.get("/leaderboard", dependencies=[Depends(plan.require("leaderboard"))])
def get_leaderboard(
    db: Session = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_active_student)
):
    """
    Get top 10 students based on total_points and streaks.
    """
    top_students = db.query(Student).order_by(
        Student.total_points.desc(), 
        Student.current_streak.desc()
    ).limit(10).all()
    
    leaderboard = []
    for rank, student in enumerate(top_students, 1):
        leaderboard.append({
            "rank": rank,
            "name": student.name,
            "current_streak": student.current_streak,
            "total_points": student.total_points,
            "is_me": student.user_id == current_user.id
        })
        
    return leaderboard

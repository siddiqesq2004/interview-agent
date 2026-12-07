import os
import sys

# Add the backend directory to python path
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from app.db.session import SessionLocal
from app.models.user import User, UserRole
from app.core.security import get_password_hash

def create_admin():
    db = SessionLocal()
    try:
        email = "admin@interviewagent.ai"
        password = os.environ.get("ADMIN_PASSWORD")
        if not password:
            print("Set ADMIN_PASSWORD env var first.")
            return
        
        # Check if exists
        user = db.query(User).filter(User.email == email).first()
        if user:
            print(f"Admin user {email} already exists.")
            return
        
        hashed_password = get_password_hash(password)
        new_admin = User(
            email=email,
            hashed_password=hashed_password,
            role=UserRole.SUPER_ADMIN,
            is_active=True
        )
        db.add(new_admin)
        db.commit()
        print(f"Successfully created admin user: {email} with password: {password}")
    except Exception as e:
        print(f"An error occurred: {e}")
        db.rollback()
    finally:
        db.close()

if __name__ == "__main__":
    create_admin()

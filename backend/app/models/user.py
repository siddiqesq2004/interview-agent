from sqlalchemy import Column, Integer, String, Boolean, DateTime, Enum
import enum
from app.db.base_class import Base

class UserRole(str, enum.Enum):
    SUPER_ADMIN = "SUPER_ADMIN"
    COMPANY = "COMPANY"
    STUDENT = "STUDENT"

class User(Base):
    __tablename__ = "users"
    
    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    role = Column(Enum(UserRole), nullable=False)
    is_active = Column(Boolean(), default=True)
    is_email_verified = Column(Boolean(), default=False)
    # Google's permanent id for the account, once the person has used Google sign-in.
    google_sub = Column(String, unique=True, index=True, nullable=True)
    profile_pic_url = Column(String, nullable=True)
    # Proof of consent at sign-up: when, and which version of the terms and
    # privacy policy. Empty for accounts created before this was recorded.
    terms_accepted_at = Column(DateTime, nullable=True)
    terms_version = Column(String, nullable=True)

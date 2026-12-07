from fastapi import APIRouter
from app.api.v1.endpoints import auth, admin, company, student, applications, interviews, gamification, prep

api_router = APIRouter()

api_router.include_router(auth.router, prefix="/auth", tags=["auth"])
api_router.include_router(admin.router, prefix="/admin", tags=["admin"])
api_router.include_router(company.router, prefix="/company", tags=["company"])
api_router.include_router(student.router, prefix="/students", tags=["student"])
api_router.include_router(applications.router, prefix="/applications", tags=["applications"])
api_router.include_router(interviews.router, prefix="/interviews", tags=["interviews"])
api_router.include_router(gamification.router, prefix="/gamification", tags=["gamification"])
api_router.include_router(prep.router, prefix="/prep", tags=["prep"])

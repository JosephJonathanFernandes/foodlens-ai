"""Personalization endpoints: personalized scan analysis, substitutions."""

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from database.session import SessionLocal
from schemas import user as schemas
from services.personalization_service import PersonalizationService
from services.user_service import UserService

router = APIRouter()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@router.get("/scans/{scan_id}/personalized", response_model=schemas.PersonalizedScanOut, tags=["personalization"])
def get_personalized_report(
    scan_id: str,
    user_id: Optional[str] = None,
    db: Session = Depends(get_db),
):
    svc = PersonalizationService(db)
    result = svc.analyze_scan(scan_id=scan_id, user_id=user_id)
    if not result:
        raise HTTPException(status_code=404, detail="Scan not found")
    return result


@router.get("/users/{user_id}/dietary", response_model=schemas.DietaryProfileOut, tags=["personalization"])
def get_user_dietary_profile(user_id: str, db: Session = Depends(get_db)):
    svc = UserService(db)
    profile = svc.get_dietary_profile(user_id)
    if not profile:
        # Return empty default profile
        return schemas.DietaryProfileOut(
            id="",
            user_id=user_id,
        )
    return profile

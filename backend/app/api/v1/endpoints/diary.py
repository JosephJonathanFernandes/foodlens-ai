"""Nutrition diary endpoints: entries, daily summary, goals."""

from datetime import date
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from database.session import SessionLocal
from schemas import user as schemas
from services.diary_service import DiaryService

router = APIRouter()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@router.post("/entries", response_model=schemas.DiaryEntryOut, tags=["diary"])
def add_entry(request: schemas.DiaryEntryCreate, db: Session = Depends(get_db)):
    svc = DiaryService(db)
    data = request.model_dump()
    user_id = data.pop("user_id")
    product_name = data.pop("product_name")
    return svc.add_entry(user_id, product_name, **data)


@router.get("/entries", response_model=List[schemas.DiaryEntryOut], tags=["diary"])
def get_entries(user_id: str, entry_date: Optional[date] = None, db: Session = Depends(get_db)):
    svc = DiaryService(db)
    return svc.get_entries(user_id, entry_date)


@router.delete("/entries/{entry_id}", tags=["diary"])
def delete_entry(entry_id: str, db: Session = Depends(get_db)):
    svc = DiaryService(db)
    if not svc.delete_entry(entry_id):
        raise HTTPException(status_code=404, detail="Entry not found")
    return {"detail": "Entry deleted"}


@router.get("/summary", response_model=schemas.DiarySummary, tags=["diary"])
def get_summary(user_id: str, entry_date: Optional[date] = None, db: Session = Depends(get_db)):
    svc = DiaryService(db)
    return svc.get_summary(user_id, entry_date)


@router.post("/from-scan", response_model=schemas.DiaryEntryOut, tags=["diary"])
def add_from_scan(user_id: str, scan_id: str, meal_type: str = "snack", db: Session = Depends(get_db)):
    """Create a diary entry from a scan's extracted nutrition."""
    svc = DiaryService(db)
    entry = svc.add_from_scan(user_id, scan_id, meal_type)
    if not entry:
        raise HTTPException(status_code=404, detail="Scan not found")
    return entry


@router.get("/weekly", tags=["diary"])
def get_weekly(user_id: str, db: Session = Depends(get_db)):
    """7-day nutrition trend with simple insights."""
    svc = DiaryService(db)
    return svc.get_weekly(user_id)


@router.get("/streak", tags=["diary"])
def get_streak(user_id: str, db: Session = Depends(get_db)):
    """Consecutive-day logging streak."""
    svc = DiaryService(db)
    return svc.get_streak(user_id)


@router.get("/goals", response_model=schemas.NutritionGoalOut, tags=["diary"])
def get_goals(user_id: str, db: Session = Depends(get_db)):
    svc = DiaryService(db)
    goal = svc.get_goal(user_id)
    if not goal:
        return schemas.NutritionGoalOut(user_id=user_id)
    return goal


@router.put("/goals", response_model=schemas.NutritionGoalOut, tags=["diary"])
def set_goals(request: schemas.NutritionGoalIn, db: Session = Depends(get_db)):
    svc = DiaryService(db)
    data = request.model_dump()
    user_id = data.pop("user_id")
    return svc.set_goal(user_id, **data)

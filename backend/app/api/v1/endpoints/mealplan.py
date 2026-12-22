"""Meal planner endpoints."""

from datetime import date
from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from database.session import SessionLocal
from schemas import user as schemas
from services.mealplan_service import MealPlanService

router = APIRouter()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@router.post("", response_model=schemas.MealPlanEntryOut, tags=["mealplan"])
def add_entry(request: schemas.MealPlanEntryCreate, db: Session = Depends(get_db)):
    svc = MealPlanService(db)
    return svc.add_entry(
        user_id=request.user_id,
        plan_date=request.plan_date,
        recipe_name=request.recipe_name,
        meal_type=request.meal_type,
        recipe_id=request.recipe_id,
        notes=request.notes,
    )


@router.get("", response_model=schemas.MealPlanWeek, tags=["mealplan"])
def get_week(user_id: str, week_start: date, db: Session = Depends(get_db)):
    svc = MealPlanService(db)
    return svc.get_week(user_id, week_start)


@router.delete("/{entry_id}", tags=["mealplan"])
def delete_entry(entry_id: str, db: Session = Depends(get_db)):
    svc = MealPlanService(db)
    if not svc.delete_entry(entry_id):
        raise HTTPException(status_code=404, detail="Meal plan entry not found")
    return {"detail": "Meal plan entry deleted"}


@router.get("/shopping-list", response_model=List[schemas.MealPlanShoppingItem], tags=["mealplan"])
def shopping_list(user_id: str, week_start: date, db: Session = Depends(get_db)):
    svc = MealPlanService(db)
    return svc.shopping_list(user_id, week_start)

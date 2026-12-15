"""Nutrition diary service: daily entries, totals, and goals."""

import uuid
from datetime import date
from typing import Dict, List, Optional

from sqlalchemy.orm import Session

from models import diary as models


NUTRIENTS = [
    "calories", "sugar_g", "added_sugar_g", "sodium_mg", "fat_g",
    "sat_fat_g", "carbs_g", "protein_g", "fibre_g",
]


class DiaryService:
    def __init__(self, db: Session):
        self.db = db

    def add_entry(self, user_id: str, product_name: str, **kwargs) -> models.DiaryEntry:
        entry = models.DiaryEntry(
            id=str(uuid.uuid4()),
            user_id=user_id,
            product_name=product_name,
            entry_date=kwargs.pop("entry_date", None) or date.today(),
            **{k: v for k, v in kwargs.items() if hasattr(models.DiaryEntry, k)},
        )
        self.db.add(entry)
        self.db.commit()
        self.db.refresh(entry)
        return entry

    def get_entries(self, user_id: str, entry_date: Optional[date] = None) -> List[models.DiaryEntry]:
        q = self.db.query(models.DiaryEntry).filter(models.DiaryEntry.user_id == user_id)
        if entry_date:
            q = q.filter(models.DiaryEntry.entry_date == entry_date)
        return q.order_by(models.DiaryEntry.created_at.desc()).all()

    def delete_entry(self, entry_id: str) -> bool:
        entry = self.db.query(models.DiaryEntry).filter(models.DiaryEntry.id == entry_id).first()
        if not entry:
            return False
        self.db.delete(entry)
        self.db.commit()
        return True

    def get_summary(self, user_id: str, entry_date: Optional[date] = None) -> dict:
        entry_date = entry_date or date.today()
        entries = self.get_entries(user_id, entry_date)

        totals: Dict[str, Optional[float]] = {}
        for nutrient in NUTRIENTS:
            vals = [getattr(e, nutrient) for e in entries if getattr(e, nutrient) is not None]
            totals[nutrient] = round(sum(vals), 2) if vals else None

        goal = self.get_goal(user_id)
        goals: Dict[str, Optional[float]] = {}
        percent: Dict[str, Optional[float]] = {}
        if goal:
            for nutrient in NUTRIENTS:
                target = getattr(goal, nutrient, None)
                goals[nutrient] = target
                total = totals.get(nutrient)
                if target and total is not None:
                    percent[nutrient] = round((total / target) * 100, 1)
                else:
                    percent[nutrient] = None

        return {
            "date": entry_date,
            "totals": totals,
            "goals": goals or None,
            "percent_of_goal": percent,
            "entries_count": len(entries),
        }

    def get_goal(self, user_id: str) -> Optional[models.NutritionGoal]:
        return (
            self.db.query(models.NutritionGoal)
            .filter(models.NutritionGoal.user_id == user_id)
            .first()
        )

    def set_goal(self, user_id: str, **kwargs) -> models.NutritionGoal:
        goal = self.get_goal(user_id)
        if not goal:
            goal = models.NutritionGoal(id=str(uuid.uuid4()), user_id=user_id)
            self.db.add(goal)
        for key, value in kwargs.items():
            if value is not None and hasattr(goal, key):
                setattr(goal, key, value)
        self.db.commit()
        self.db.refresh(goal)
        return goal

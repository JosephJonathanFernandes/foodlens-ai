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

    def add_from_scan(self, user_id: str, scan_id: str, meal_type: str = "snack") -> Optional[models.DiaryEntry]:
        """Create a diary entry from a scan's extracted nutrition."""
        from models import scan as scan_models

        scan = self.db.query(scan_models.Scan).filter(scan_models.Scan.id == scan_id).first()
        if not scan:
            return None

        values = {}
        for n in (
            self.db.query(scan_models.ExtractedNutrition)
            .filter(scan_models.ExtractedNutrition.scan_id == scan_id)
            .all()
        ):
            if n.value is None:
                continue
            try:
                num = float(str(n.value).replace(",", "."))
            except (ValueError, TypeError):
                continue
            field = {
                "energy": "calories",
                "sugar": "sugar_g",
                "added_sugar": "added_sugar_g",
                "sodium": "sodium_mg",
                "fat": "fat_g",
                "sat_fat": "sat_fat_g",
                "carb": "carbs_g",
                "protein": "protein_g",
                "fibre": "fibre_g",
            }.get(n.nutrient)
            if field:
                values[field] = num

        entry = models.DiaryEntry(
            id=str(uuid.uuid4()),
            user_id=user_id,
            scan_id=scan_id,
            product_name=scan.product_name or "Scanned product",
            meal_type=meal_type,
            entry_date=date.today(),
            **values,
        )
        self.db.add(entry)
        self.db.commit()
        self.db.refresh(entry)
        return entry

    def get_weekly(self, user_id: str, end_date: Optional[date] = None) -> dict:
        """Aggregate the last 7 days of diary totals for trend insights."""
        from datetime import timedelta

        end = end_date or date.today()
        start = end - timedelta(days=6)
        entries = (
            self.db.query(models.DiaryEntry)
            .filter(
                models.DiaryEntry.user_id == user_id,
                models.DiaryEntry.entry_date >= start,
                models.DiaryEntry.entry_date <= end,
            )
            .all()
        )

        days = []
        for offset in range(7):
            d = start + timedelta(days=offset)
            day_entries = [e for e in entries if e.entry_date == d]
            totals = {}
            for nutrient in ("calories", "sugar_g", "sodium_mg", "protein_g", "fibre_g"):
                vals = [getattr(e, nutrient) for e in day_entries if getattr(e, nutrient) is not None]
                totals[nutrient] = round(sum(vals), 1) if vals else 0
            days.append({"date": d, "totals": totals, "entries": len(day_entries)})

        # Insights
        insights = []
        avg_sugar = sum(d["totals"]["sugar_g"] for d in days) / 7
        avg_sodium = sum(d["totals"]["sodium_mg"] for d in days) / 7
        avg_protein = sum(d["totals"]["protein_g"] for d in days) / 7
        if avg_sugar > 25:
            insights.append("Average sugar is high (>25 g/day) - consider reducing sweet snacks.")
        if avg_sodium > 2000:
            insights.append("Average sodium is high (>2000 mg/day) - watch packaged and salty foods.")
        if avg_protein < 40:
            insights.append("Protein looks low - add dal, eggs, paneer or other protein sources.")
        if not insights:
            insights.append("Your week looks balanced. Keep it up!")

        return {"days": days, "insights": insights, "average_sugar": round(avg_sugar, 1),
                "average_sodium": round(avg_sodium, 1), "average_protein": round(avg_protein, 1)}

    def get_streak(self, user_id: str) -> dict:
        """Consecutive days (ending today or yesterday) with at least one entry."""
        from datetime import timedelta

        rows = (
            self.db.query(models.DiaryEntry.entry_date)
            .filter(models.DiaryEntry.user_id == user_id)
            .distinct()
            .all()
        )
        dates = {r[0] for r in rows if r[0] is not None}
        today = date.today()

        streak = 0
        d = today if today in dates else today - timedelta(days=1)
        while d in dates:
            streak += 1
            d -= timedelta(days=1)

        return {
            "streak": streak,
            "has_entry_today": today in dates,
            "total_days_logged": len(dates),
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

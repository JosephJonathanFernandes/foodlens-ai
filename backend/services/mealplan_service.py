"""Meal planner service: weekly plans, and shopping lists from the plan."""

import uuid
from datetime import date, timedelta
from typing import Dict, List, Optional

from sqlalchemy.orm import Session

from models import mealplan as models
from services.pantry_service import PantryService


class MealPlanService:
    def __init__(self, db: Session):
        self.db = db

    def add_entry(
        self,
        user_id: str,
        plan_date: date,
        recipe_name: str,
        meal_type: str = "dinner",
        recipe_id: Optional[str] = None,
        notes: Optional[str] = None,
    ) -> models.MealPlanEntry:
        entry = models.MealPlanEntry(
            id=str(uuid.uuid4()),
            user_id=user_id,
            plan_date=plan_date,
            meal_type=meal_type,
            recipe_id=recipe_id,
            recipe_name=recipe_name,
            notes=notes,
        )
        self.db.add(entry)
        self.db.commit()
        self.db.refresh(entry)
        return entry

    def get_week(self, user_id: str, week_start: date) -> dict:
        week_end = week_start + timedelta(days=6)
        entries = (
            self.db.query(models.MealPlanEntry)
            .filter(
                models.MealPlanEntry.user_id == user_id,
                models.MealPlanEntry.plan_date >= week_start,
                models.MealPlanEntry.plan_date <= week_end,
            )
            .order_by(models.MealPlanEntry.plan_date, models.MealPlanEntry.meal_type)
            .all()
        )
        days = []
        for offset in range(7):
            d = week_start + timedelta(days=offset)
            days.append({
                "date": d,
                "entries": [e for e in entries if e.plan_date == d],
            })
        return {"week_start": week_start, "week_end": week_end, "days": days}

    def delete_entry(self, entry_id: str) -> bool:
        entry = (
            self.db.query(models.MealPlanEntry)
            .filter(models.MealPlanEntry.id == entry_id)
            .first()
        )
        if not entry:
            return False
        self.db.delete(entry)
        self.db.commit()
        return True

    def shopping_list(self, user_id: str, week_start: date) -> List[dict]:
        """Aggregate missing ingredients from every recipe in the week's plan."""
        week = self.get_week(user_id, week_start)
        pantry = PantryService(self.db)
        recipes = {r["id"]: r for r in pantry.suggest_recipes(user_id, limit=100)}

        # Also load the raw recipe database so planned recipes not in suggestions still resolve
        raw_recipes = {r.get("id", r["name"]): r for r in pantry._recipes}

        aggregated: Dict[str, dict] = {}
        for day in week["days"]:
            for entry in day["entries"]:
                recipe = None
                if entry.recipe_id:
                    recipe = raw_recipes.get(entry.recipe_id)
                    if not recipe:
                        sug = recipes.get(entry.recipe_id)
                        if sug:
                            recipe = sug
                if not recipe:
                    recipe = next(
                        (r for r in raw_recipes.values() if r["name"] == entry.recipe_name),
                        None,
                    )
                if not recipe:
                    continue

                ingredients = recipe.get("ingredients", [])
                for ing in ingredients:
                    # Missing relative to the pantry
                    in_pantry = any(
                        PantryService._ingredient_present(ing.lower(), i.name.lower())
                        for i in pantry.get_items(user_id)
                    )
                    if in_pantry:
                        continue
                    item = aggregated.setdefault(
                        ing, {"name": ing, "quantity": 0, "from_recipes": []}
                    )
                    item["quantity"] += 1
                    if recipe["name"] not in item["from_recipes"]:
                        item["from_recipes"].append(recipe["name"])

        return sorted(aggregated.values(), key=lambda x: (-x["quantity"], x["name"]))

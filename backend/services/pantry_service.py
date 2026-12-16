"""Pantry service: inventory management and recipe suggestions."""

import json
import uuid
from datetime import date
from pathlib import Path
from typing import List, Optional

from sqlalchemy.orm import Session

from models import pantry as models

RECIPES_PATH = Path(__file__).resolve().parents[1] / "knowledge_base" / "recipes.json"


class PantryService:
    def __init__(self, db: Session):
        self.db = db
        self._recipes = []
        self._load_recipes()

    def _load_recipes(self):
        try:
            with open(RECIPES_PATH, "r", encoding="utf-8") as f:
                self._recipes = json.load(f).get("recipes", [])
        except FileNotFoundError:
            self._recipes = []

    # ---- CRUD ----

    def add_item(self, user_id: str, name: str, **kwargs) -> models.PantryItem:
        item = models.PantryItem(
            id=str(uuid.uuid4()),
            user_id=user_id,
            name=name,
            quantity=kwargs.get("quantity", 1),
            unit=kwargs.get("unit"),
            category=kwargs.get("category"),
            expiry_date=kwargs.get("expiry_date"),
        )
        self.db.add(item)
        self.db.commit()
        self.db.refresh(item)
        return item

    def get_items(self, user_id: str) -> List[models.PantryItem]:
        return (
            self.db.query(models.PantryItem)
            .filter(models.PantryItem.user_id == user_id)
            .order_by(models.PantryItem.created_at.desc())
            .all()
        )

    def update_item(self, item_id: str, **kwargs) -> Optional[models.PantryItem]:
        item = self.db.query(models.PantryItem).filter(models.PantryItem.id == item_id).first()
        if not item:
            return None
        for key, value in kwargs.items():
            if value is not None and hasattr(item, key):
                setattr(item, key, value)
        self.db.commit()
        self.db.refresh(item)
        return item

    def delete_item(self, item_id: str) -> bool:
        item = self.db.query(models.PantryItem).filter(models.PantryItem.id == item_id).first()
        if not item:
            return False
        self.db.delete(item)
        self.db.commit()
        return True

    # ---- Recipes ----

    def suggest_recipes(self, user_id: str, limit: int = 10) -> List[dict]:
        """Match pantry items against the local recipe database.

        A recipe ingredient is 'available' if a pantry item name overlaps with it.
        """
        pantry_items = [i.name.lower().strip() for i in self.get_items(user_id)]
        suggestions = []

        for recipe in self._recipes:
            ingredients = [ing.lower() for ing in recipe.get("ingredients", [])]
            if not ingredients:
                continue
            available, missing = [], []
            for original, ing in zip(recipe["ingredients"], ingredients):
                if any(self._ingredient_present(ing, p) for p in pantry_items):
                    available.append(original)
                else:
                    missing.append(original)

            match_percent = int((len(available) / len(ingredients)) * 100)
            if match_percent < 40:
                continue  # not enough to be useful

            suggestions.append({
                "id": recipe.get("id", recipe["name"]),
                "name": recipe["name"],
                "description": recipe.get("description"),
                "ingredients": recipe.get("ingredients", []),
                "available": available,
                "missing": missing,
                "match_percent": match_percent,
                "steps": recipe.get("steps", []),
                "tags": recipe.get("tags", []),
            })

        suggestions.sort(key=lambda r: r["match_percent"], reverse=True)
        return suggestions[:limit]

    @staticmethod
    def _ingredient_present(recipe_ingredient: str, pantry_name: str) -> bool:
        """Fuzzy match between a recipe ingredient and a pantry item name."""
        if not recipe_ingredient or not pantry_name:
            return False
        a = recipe_ingredient.lower().strip()
        b = pantry_name.lower().strip()
        return a in b or b in a or a.split()[0] == b.split()[0]

    def add_from_scan(self, user_id: str, scan_id: str) -> List[models.PantryItem]:
        """Add all extracted ingredients from a scan to the pantry (deduplicated)."""
        from models import scan as scan_models

        ingredients = (
            self.db.query(scan_models.ExtractedIngredient)
            .filter(scan_models.ExtractedIngredient.scan_id == scan_id)
            .all()
        )
        existing = {i.name.lower() for i in self.get_items(user_id)}
        added = []
        for ing in ingredients:
            name = ing.raw_name.strip()
            if not name or name.lower() in existing:
                continue
            item = models.PantryItem(
                id=str(uuid.uuid4()),
                user_id=user_id,
                name=name,
                quantity=1,
                unit="pcs",
            )
            self.db.add(item)
            existing.add(name.lower())
            added.append(item)
        if added:
            self.db.commit()
        return added

    def get_expiring(self, user_id: str, days: int = 3) -> List[models.PantryItem]:
        """Pantry items expiring within N days."""
        items = self.get_items(user_id)
        result = []
        for item in items:
            if item.expiry_date:
                remaining = (item.expiry_date - date.today()).days
                if 0 <= remaining <= days:
                    result.append(item)
        return result

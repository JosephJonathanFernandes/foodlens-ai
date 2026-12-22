"""Pydantic schemas for users, dietary preferences, products, shopping, expiry."""

import json
from datetime import date, datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, ConfigDict, field_validator


# ---- User ----

class UserBase(BaseModel):
    id: str
    email: Optional[str] = None
    name: Optional[str] = None
    language: str = "en"

    model_config = ConfigDict(from_attributes=True)


class UserCreate(BaseModel):
    id: str
    email: Optional[str] = None
    name: Optional[str] = None
    language: str = "en"


class UserOut(UserBase):
    pass


# ---- Dietary Profile ----

class DietaryProfileBase(BaseModel):
    id: str
    user_id: str
    avoid_milk: bool = False
    avoid_peanuts: bool = False
    avoid_tree_nuts: bool = False
    avoid_soy: bool = False
    avoid_wheat: bool = False
    avoid_eggs: bool = False
    avoid_fish: bool = False
    avoid_crustaceans: bool = False
    avoid_sesame: bool = False
    avoid_mustard: bool = False
    avoid_gluten: bool = False
    is_vegetarian: bool = False
    is_vegan: bool = False
    is_halal: bool = False
    is_kosher: bool = False
    is_low_sugar: bool = False
    is_low_sodium: bool = False
    is_low_fat: bool = False
    is_high_protein: bool = False
    is_diabetes_friendly: bool = False
    custom_allergens: Optional[list] = None
    custom_avoid_ingredients: Optional[list] = None

    model_config = ConfigDict(from_attributes=True)

    @field_validator("custom_allergens", "custom_avoid_ingredients", mode="before")
    @classmethod
    def parse_json_list(cls, v):
        """Convert JSON text stored in the DB into a list."""
        if isinstance(v, str):
            try:
                return json.loads(v)
            except Exception:
                return None
        return v


class DietaryProfileCreate(BaseModel):
    user_id: str
    avoid_milk: bool = False
    avoid_peanuts: bool = False
    avoid_tree_nuts: bool = False
    avoid_soy: bool = False
    avoid_wheat: bool = False
    avoid_eggs: bool = False
    avoid_fish: bool = False
    avoid_crustaceans: bool = False
    avoid_sesame: bool = False
    avoid_mustard: bool = False
    avoid_gluten: bool = False
    is_vegetarian: bool = False
    is_vegan: bool = False
    is_halal: bool = False
    is_kosher: bool = False
    is_low_sugar: bool = False
    is_low_sodium: bool = False
    is_low_fat: bool = False
    is_high_protein: bool = False
    is_diabetes_friendly: bool = False
    custom_allergens: Optional[list] = None
    custom_avoid_ingredients: Optional[list] = None


class DietaryProfileUpdate(BaseModel):
    avoid_milk: Optional[bool] = None
    avoid_peanuts: Optional[bool] = None
    avoid_tree_nuts: Optional[bool] = None
    avoid_soy: Optional[bool] = None
    avoid_wheat: Optional[bool] = None
    avoid_eggs: Optional[bool] = None
    avoid_fish: Optional[bool] = None
    avoid_crustaceans: Optional[bool] = None
    avoid_sesame: Optional[bool] = None
    avoid_mustard: Optional[bool] = None
    avoid_gluten: Optional[bool] = None
    is_vegetarian: Optional[bool] = None
    is_vegan: Optional[bool] = None
    is_halal: Optional[bool] = None
    is_kosher: Optional[bool] = None
    is_low_sugar: Optional[bool] = None
    is_low_sodium: Optional[bool] = None
    is_low_fat: Optional[bool] = None
    is_high_protein: Optional[bool] = None
    is_diabetes_friendly: Optional[bool] = None
    custom_allergens: Optional[list] = None
    custom_avoid_ingredients: Optional[list] = None


class DietaryProfileOut(DietaryProfileBase):
    pass


# ---- Product ----

class ProductBase(BaseModel):
    id: str
    barcode: Optional[str] = None
    product_name: Optional[str] = None
    brand: Optional[str] = None
    manufacturer: Optional[str] = None
    category: Optional[str] = None
    ingredients_text: Optional[str] = None
    nutrition_text: Optional[str] = None
    allergens_text: Optional[str] = None
    claims_text: Optional[str] = None
    image_url: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


class ProductCreate(BaseModel):
    barcode: Optional[str] = None
    product_name: Optional[str] = None
    brand: Optional[str] = None
    manufacturer: Optional[str] = None
    category: Optional[str] = None
    ingredients_text: Optional[str] = None
    nutrition_text: Optional[str] = None
    allergens_text: Optional[str] = None
    claims_text: Optional[str] = None
    image_url: Optional[str] = None


class ProductOut(ProductBase):
    pass


class ProductSubstitutionOut(BaseModel):
    id: str
    product_id: str
    substitute_product_id: str
    reason: Optional[str] = None
    confidence: Optional[int] = None
    substitute: Optional[ProductOut] = None

    model_config = ConfigDict(from_attributes=True)


# ---- Shopping ----

class ShoppingItemBase(BaseModel):
    id: str
    user_id: str
    product_name: str
    brand: Optional[str] = None
    quantity: int = 1
    unit: Optional[str] = None
    purchased: bool = False
    priority: str = "medium"
    notes: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


class ShoppingItemCreate(BaseModel):
    user_id: str
    product_name: str
    brand: Optional[str] = None
    quantity: int = 1
    unit: Optional[str] = None
    purchased: bool = False
    priority: str = "medium"
    notes: Optional[str] = None


class ShoppingItemUpdate(BaseModel):
    product_name: Optional[str] = None
    brand: Optional[str] = None
    quantity: Optional[int] = None
    unit: Optional[str] = None
    purchased: Optional[bool] = None
    priority: Optional[str] = None
    notes: Optional[str] = None


class ShoppingItemOut(ShoppingItemBase):
    pass


# ---- Expiry ----

class ExpiryItemBase(BaseModel):
    id: str
    user_id: str
    product_name: str
    brand: Optional[str] = None
    expiry_date: date
    days_remaining: Optional[int] = None
    notified: bool = False
    scan_id: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


class ExpiryItemCreate(BaseModel):
    user_id: str
    product_name: str
    brand: Optional[str] = None
    expiry_date: date
    notified: bool = False
    scan_id: Optional[str] = None


class ExpiryItemUpdate(BaseModel):
    product_name: Optional[str] = None
    brand: Optional[str] = None
    expiry_date: Optional[date] = None
    notified: Optional[bool] = None
    scan_id: Optional[str] = None


class ExpiryItemOut(ExpiryItemBase):
    pass


# ---- Personalization ----

class IngredientFlag(BaseModel):
    ingredient_name: str
    matched_kb_ingredient: Optional[str] = None
    reason: str  # e.g., "contains_milk", "vegan_violation", "high_sugar"
    severity: str  # "warning", "caution", "info"
    message: str


class PersonalizedScanOut(BaseModel):
    scan_id: str
    product_name: Optional[str] = None
    brand: Optional[str] = None
    ingredients: List[dict] = []
    allergens: List[dict] = []
    nutrition: List[dict] = []
    claims: List[dict] = []
    warnings: List[IngredientFlag] = []
    substitutions: List[dict] = []
    summary: Optional[str] = None
    safety_score: Optional[int] = None  # 0-100
    language: str = "en"


class SubstitutionRequest(BaseModel):
    product_id: str
    user_id: str


class SubstitutionOut(BaseModel):
    original_product: Optional[dict] = None
    substitutes: List[dict] = []


# ---- Favorites ----

class FavoriteProductCreate(BaseModel):
    user_id: str
    product_id: Optional[str] = None
    product_name: Optional[str] = None
    brand: Optional[str] = None
    barcode: Optional[str] = None


class FavoriteProductOut(BaseModel):
    id: str
    user_id: str
    product_id: Optional[str] = None
    product_name: Optional[str] = None
    brand: Optional[str] = None
    barcode: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


# ---- Nutrition Diary ----

class DiaryEntryCreate(BaseModel):
    user_id: str
    product_name: str
    meal_type: str = "snack"
    serving_desc: Optional[str] = None
    entry_date: Optional[date] = None
    scan_id: Optional[str] = None
    calories: Optional[float] = None
    sugar_g: Optional[float] = None
    added_sugar_g: Optional[float] = None
    sodium_mg: Optional[float] = None
    fat_g: Optional[float] = None
    sat_fat_g: Optional[float] = None
    carbs_g: Optional[float] = None
    protein_g: Optional[float] = None
    fibre_g: Optional[float] = None


class DiaryEntryOut(BaseModel):
    id: str
    user_id: str
    scan_id: Optional[str] = None
    product_name: str
    meal_type: Optional[str] = None
    serving_desc: Optional[str] = None
    entry_date: date
    calories: Optional[float] = None
    sugar_g: Optional[float] = None
    added_sugar_g: Optional[float] = None
    sodium_mg: Optional[float] = None
    fat_g: Optional[float] = None
    sat_fat_g: Optional[float] = None
    carbs_g: Optional[float] = None
    protein_g: Optional[float] = None
    fibre_g: Optional[float] = None

    model_config = ConfigDict(from_attributes=True)


class NutritionGoalIn(BaseModel):
    user_id: str
    calories: Optional[float] = None
    sugar_g: Optional[float] = None
    sodium_mg: Optional[float] = None
    fat_g: Optional[float] = None
    protein_g: Optional[float] = None
    fibre_g: Optional[float] = None
    carbs_g: Optional[float] = None


class NutritionGoalOut(BaseModel):
    id: Optional[str] = None
    user_id: str
    calories: Optional[float] = None
    sugar_g: Optional[float] = None
    sodium_mg: Optional[float] = None
    fat_g: Optional[float] = None
    protein_g: Optional[float] = None
    fibre_g: Optional[float] = None
    carbs_g: Optional[float] = None

    model_config = ConfigDict(from_attributes=True)


class DiarySummary(BaseModel):
    date: date
    totals: Dict[str, Optional[float]]
    goals: Optional[Dict[str, Optional[float]]] = None
    percent_of_goal: Dict[str, Optional[float]]
    entries_count: int


# ---- Pantry ----

class PantryItemCreate(BaseModel):
    user_id: str
    name: str
    quantity: float = 1
    unit: Optional[str] = None
    category: Optional[str] = None
    expiry_date: Optional[date] = None


class PantryItemUpdate(BaseModel):
    name: Optional[str] = None
    quantity: Optional[float] = None
    unit: Optional[str] = None
    category: Optional[str] = None
    expiry_date: Optional[date] = None


class PantryItemOut(BaseModel):
    id: str
    user_id: str
    name: str
    quantity: float
    unit: Optional[str] = None
    category: Optional[str] = None
    expiry_date: Optional[date] = None

    model_config = ConfigDict(from_attributes=True)


class RecipeOut(BaseModel):
    id: str
    name: str
    description: Optional[str] = None
    ingredients: List[str] = []
    available: List[str] = []
    missing: List[str] = []
    match_percent: int = 0
    steps: List[str] = []
    tags: List[str] = []


# ---- Meal Planner ----

class MealPlanEntryCreate(BaseModel):
    user_id: str
    plan_date: date
    meal_type: str = "dinner"
    recipe_id: Optional[str] = None
    recipe_name: str
    notes: Optional[str] = None


class MealPlanEntryOut(BaseModel):
    id: str
    user_id: str
    plan_date: date
    meal_type: Optional[str] = None
    recipe_id: Optional[str] = None
    recipe_name: str
    notes: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


class MealPlanDay(BaseModel):
    date: date
    entries: List[MealPlanEntryOut] = []


class MealPlanWeek(BaseModel):
    week_start: date
    week_end: date
    days: List[MealPlanDay] = []


class MealPlanShoppingItem(BaseModel):
    name: str
    quantity: int = 1
    from_recipes: List[str] = []


class BackupExport(BaseModel):
    user_id: str
    exported_at: str
    data: Dict[str, Any]

"""SQLAlchemy models for users, dietary preferences, products, shopping, and expiry tracking."""

import json
from datetime import datetime, date, timedelta

from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    Float,
)
from sqlalchemy.orm import relationship

from database.session import Base


class User(Base):
    __tablename__ = "users"

    id = Column(String, primary_key=True, index=True)
    email = Column(String, nullable=True, unique=True, index=True)
    name = Column(String, nullable=True)
    language = Column(String, default="en")
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Dietary preferences & restrictions
    dietary_profile = relationship(
        "DietaryProfile", back_populates="user", uselist=False, cascade="all, delete-orphan"
    )
    scans = relationship("Scan", back_populates="user", cascade="all, delete-orphan")
    shopping_items = relationship(
        "ShoppingItem", back_populates="user", cascade="all, delete-orphan"
    )
    expiry_items = relationship(
        "ExpiryItem", back_populates="user", cascade="all, delete-orphan"
    )
    favorite_products = relationship(
        "FavoriteProduct", back_populates="user", cascade="all, delete-orphan"
    )


class DietaryProfile(Base):
    __tablename__ = "dietary_profiles"

    id = Column(String, primary_key=True, index=True)
    user_id = Column(String, ForeignKey("users.id"), nullable=False, unique=True)

    # Allergens
    avoid_milk = Column(Boolean, default=False)
    avoid_peanuts = Column(Boolean, default=False)
    avoid_tree_nuts = Column(Boolean, default=False)
    avoid_soy = Column(Boolean, default=False)
    avoid_wheat = Column(Boolean, default=False)
    avoid_eggs = Column(Boolean, default=False)
    avoid_fish = Column(Boolean, default=False)
    avoid_crustaceans = Column(Boolean, default=False)
    avoid_sesame = Column(Boolean, default=False)
    avoid_mustard = Column(Boolean, default=False)
    avoid_gluten = Column(Boolean, default=False)

    # Dietary preferences
    is_vegetarian = Column(Boolean, default=False)
    is_vegan = Column(Boolean, default=False)
    is_halal = Column(Boolean, default=False)
    is_kosher = Column(Boolean, default=False)
    is_low_sugar = Column(Boolean, default=False)
    is_low_sodium = Column(Boolean, default=False)
    is_low_fat = Column(Boolean, default=False)
    is_high_protein = Column(Boolean, default=False)
    is_diabetes_friendly = Column(Boolean, default=False)

    # Custom additional allergens/ingredients to avoid
    custom_allergens = Column(Text, nullable=True)  # JSON list
    custom_avoid_ingredients = Column(Text, nullable=True)  # JSON list

    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    user = relationship("User", back_populates="dietary_profile")

    def get_custom_allergens(self) -> list:
        if self.custom_allergens:
            try:
                return json.loads(self.custom_allergens)
            except Exception:
                return []
        return []

    def get_custom_avoid_ingredients(self) -> list:
        if self.custom_avoid_ingredients:
            try:
                return json.loads(self.custom_avoid_ingredients)
            except Exception:
                return []
        return []

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "user_id": self.user_id,
            "avoid_milk": self.avoid_milk,
            "avoid_peanuts": self.avoid_peanuts,
            "avoid_tree_nuts": self.avoid_tree_nuts,
            "avoid_soy": self.avoid_soy,
            "avoid_wheat": self.avoid_wheat,
            "avoid_eggs": self.avoid_eggs,
            "avoid_fish": self.avoid_fish,
            "avoid_crustaceans": self.avoid_crustaceans,
            "avoid_sesame": self.avoid_sesame,
            "avoid_mustard": self.avoid_mustard,
            "avoid_gluten": self.avoid_gluten,
            "is_vegetarian": self.is_vegetarian,
            "is_vegan": self.is_vegan,
            "is_halal": self.is_halal,
            "is_kosher": self.is_kosher,
            "is_low_sugar": self.is_low_sugar,
            "is_low_sodium": self.is_low_sodium,
            "is_low_fat": self.is_low_fat,
            "is_high_protein": self.is_high_protein,
            "is_diabetes_friendly": self.is_diabetes_friendly,
            "custom_allergens": self.get_custom_allergens(),
            "custom_avoid_ingredients": self.get_custom_avoid_ingredients(),
        }


class Product(Base):
    __tablename__ = "products"

    id = Column(String, primary_key=True, index=True)
    barcode = Column(String, nullable=True, unique=True, index=True)
    product_name = Column(String, nullable=True)
    brand = Column(String, nullable=True)
    manufacturer = Column(String, nullable=True)
    category = Column(String, nullable=True)
    ingredients_text = Column(Text, nullable=True)
    nutrition_text = Column(Text, nullable=True)
    allergens_text = Column(Text, nullable=True)
    claims_text = Column(Text, nullable=True)
    image_url = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    scans = relationship("Scan", back_populates="product")
    substitutions = relationship(
        "ProductSubstitution", back_populates="product", cascade="all, delete-orphan"
    )


class ProductSubstitution(Base):
    __tablename__ = "product_substitutions"

    id = Column(String, primary_key=True, index=True)
    product_id = Column(String, ForeignKey("products.id"), nullable=False)
    substitute_product_id = Column(String, ForeignKey("products.id"), nullable=False)
    reason = Column(String, nullable=True)  # e.g., "lower_sugar", "allergen_free", "healthier"
    confidence = Column(Integer, nullable=True)  # 0-100
    created_at = Column(DateTime, default=datetime.utcnow)

    product = relationship("Product", foreign_keys=[product_id], back_populates="substitutions")
    substitute_product = relationship("Product", foreign_keys=[substitute_product_id])


class Scan(Base):
    __tablename__ = "scans"

    id = Column(String, primary_key=True, index=True)
    user_id = Column(String, ForeignKey("users.id"), nullable=True)
    product_id = Column(String, ForeignKey("products.id"), nullable=True)
    product_name = Column(String, nullable=True)
    brand = Column(String, nullable=True)
    status = Column(String, default="idle")
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    user = relationship("User", back_populates="scans")
    product = relationship("Product", back_populates="scans")
    images = relationship("ScanImage", back_populates="scan", cascade="all, delete-orphan")
    report = relationship("ScanReport", back_populates="scan", uselist=False, cascade="all, delete-orphan")


class ShoppingItem(Base):
    __tablename__ = "shopping_items"

    id = Column(String, primary_key=True, index=True)
    user_id = Column(String, ForeignKey("users.id"), nullable=False)
    product_name = Column(String, nullable=False)
    brand = Column(String, nullable=True)
    quantity = Column(Integer, default=1)
    unit = Column(String, nullable=True)  # pcs, kg, g, ml, l
    purchased = Column(Boolean, default=False)
    priority = Column(String, default="medium")  # low, medium, high
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    user = relationship("User", back_populates="shopping_items")


class ExpiryItem(Base):
    __tablename__ = "expiry_items"

    id = Column(String, primary_key=True, index=True)
    user_id = Column(String, ForeignKey("users.id"), nullable=False)
    product_name = Column(String, nullable=False)
    brand = Column(String, nullable=True)
    expiry_date = Column(Date, nullable=False)
    days_remaining = Column(Integer, nullable=True)
    notified = Column(Boolean, default=False)
    scan_id = Column(String, ForeignKey("scans.id"), nullable=True)

    user = relationship("User", back_populates="expiry_items")
    scan = relationship("Scan")

    def update_days_remaining(self):
        if self.expiry_date:
            delta = self.expiry_date - date.today()
            self.days_remaining = delta.days
        return self.days_remaining


class FavoriteProduct(Base):
    __tablename__ = "favorite_products"

    id = Column(String, primary_key=True, index=True)
    user_id = Column(String, ForeignKey("users.id"), nullable=False)
    product_id = Column(String, ForeignKey("products.id"), nullable=True)
    product_name = Column(String, nullable=True)
    brand = Column(String, nullable=True)
    barcode = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="favorite_products")
    product = relationship("Product")


class ScanReport(Base):
    __tablename__ = "scan_reports"

    id = Column(String, primary_key=True, index=True)
    scan_id = Column(String, ForeignKey("scans.id"), nullable=False, unique=True)
    product_overview = Column(Text, nullable=True)
    summary = Column(Text, nullable=True)
    raw_ocr_text = Column(Text, nullable=True)
    language = Column(String, default="en")
    created_at = Column(DateTime, default=datetime.utcnow)

    scan = relationship("Scan", back_populates="report")


class OcrResult(Base):
    __tablename__ = "ocr_results"

    id = Column(String, primary_key=True, index=True)
    image_id = Column(String, ForeignKey("scan_images.id"), nullable=False)
    text = Column(Text, nullable=False)
    confidence = Column(Integer, nullable=True)  # 0-100
    box_json = Column(Text, nullable=True)  # JSON: [x1, y1, x2, y2]
    created_at = Column(DateTime, default=datetime.utcnow)

    image = relationship("ScanImage", back_populates="ocr_results")

    def get_box(self):
        if self.box_json:
            try:
                return json.loads(self.box_json)
            except Exception:
                return None
        return None


class ScanImage(Base):
    __tablename__ = "scan_images"

    id = Column(String, primary_key=True, index=True)
    scan_id = Column(String, ForeignKey("scans.id"), nullable=False)
    uri = Column(String, nullable=False)
    type = Column(String, nullable=False)  # front, back, side, closeup, other
    width = Column(Integer, nullable=True)
    height = Column(Integer, nullable=True)
    quality_json = Column(Text, nullable=True)  # JSON: blur_score, brightness, contrast, is_blurry
    created_at = Column(DateTime, default=datetime.utcnow)

    scan = relationship("Scan", back_populates="images")
    ocr_results = relationship("OcrResult", back_populates="image", cascade="all, delete-orphan")

    def get_quality(self) -> dict:
        if self.quality_json:
            try:
                return json.loads(self.quality_json)
            except Exception:
                return {}
        return {}

    def set_quality(self, quality: dict):
        self.quality_json = json.dumps(quality)


class ExtractedIngredient(Base):
    __tablename__ = "extracted_ingredients"

    id = Column(String, primary_key=True, index=True)
    scan_id = Column(String, ForeignKey("scans.id"), nullable=False)
    raw_name = Column(String, nullable=False)
    matched = Column(Boolean, default=False)
    confidence = Column(Integer, nullable=True)  # 0-100
    kb_id = Column(String, nullable=True)  # knowledge base id if matched
    source_image_id = Column(String, ForeignKey("scan_images.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    scan = relationship("Scan")
    source_image = relationship("ScanImage")


class ExtractedNutrition(Base):
    __tablename__ = "extracted_nutrition"

    id = Column(String, primary_key=True, index=True)
    scan_id = Column(String, ForeignKey("scans.id"), nullable=False)
    nutrient = Column(String, nullable=False)  # energy, protein, fat, etc.
    value = Column(String, nullable=True)
    unit = Column(String, nullable=True)
    basis = Column(String, nullable=True)  # per_serving, per_100g, per_pack
    raw_line = Column(Text, nullable=True)
    normalized_value = Column(String, nullable=True)  # per 100g normalized
    created_at = Column(DateTime, default=datetime.utcnow)

    scan = relationship("Scan")


class ExtractedAllergen(Base):
    __tablename__ = "extracted_allergens"

    id = Column(String, primary_key=True, index=True)
    scan_id = Column(String, ForeignKey("scans.id"), nullable=False)
    allergen = Column(String, nullable=False)  # milk, peanuts, etc.
    declared = Column(Boolean, default=False)
    warning_type = Column(String, nullable=True)  # declared, may_contain, cross_contamination
    matched_keywords = Column(Text, nullable=True)  # JSON list
    created_at = Column(DateTime, default=datetime.utcnow)

    scan = relationship("Scan")


class ExtractedClaim(Base):
    __tablename__ = "extracted_claims"

    id = Column(String, primary_key=True, index=True)
    scan_id = Column(String, ForeignKey("scans.id"), nullable=False)
    claim = Column(String, nullable=False)  # natural, organic, sugar_free, etc.
    meaning = Column(Text, nullable=True)
    caveat = Column(Text, nullable=True)
    verified = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    scan = relationship("Scan")

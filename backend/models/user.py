"""SQLAlchemy models for users, dietary preferences, products, shopping, and expiry tracking."""

import json
from datetime import datetime, date

from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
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

    substitutions = relationship(
        "ProductSubstitution",
        back_populates="product",
        foreign_keys="ProductSubstitution.product_id",
        cascade="all, delete-orphan",
    )


class ProductSubstitution(Base):
    __tablename__ = "product_substitutions"

    id = Column(String, primary_key=True, index=True)
    product_id = Column(String, ForeignKey("products.id"), nullable=False)
    substitute_product_id = Column(String, ForeignKey("products.id"), nullable=False)
    reason = Column(String, nullable=True)
    confidence = Column(Integer, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    product = relationship("Product", foreign_keys=[product_id], back_populates="substitutions")
    substitute_product = relationship("Product", foreign_keys=[substitute_product_id])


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

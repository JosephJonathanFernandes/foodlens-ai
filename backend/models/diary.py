"""SQLAlchemy models for the daily nutrition diary and goals."""

from datetime import datetime, date

from sqlalchemy import Column, Date, DateTime, Float, ForeignKey, Integer, String, Text

from database.session import Base


class DiaryEntry(Base):
    __tablename__ = "diary_entries"

    id = Column(String, primary_key=True, index=True)
    user_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    scan_id = Column(String, ForeignKey("scans.id"), nullable=True)
    product_name = Column(String, nullable=False)
    meal_type = Column(String, default="snack")  # breakfast, lunch, dinner, snack
    serving_desc = Column(String, nullable=True)
    entry_date = Column(Date, default=date.today, index=True)
    # Nutrition values for this entry
    calories = Column(Float, nullable=True)
    sugar_g = Column(Float, nullable=True)
    added_sugar_g = Column(Float, nullable=True)
    sodium_mg = Column(Float, nullable=True)
    fat_g = Column(Float, nullable=True)
    sat_fat_g = Column(Float, nullable=True)
    carbs_g = Column(Float, nullable=True)
    protein_g = Column(Float, nullable=True)
    fibre_g = Column(Float, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)


class NutritionGoal(Base):
    __tablename__ = "nutrition_goals"

    id = Column(String, primary_key=True, index=True)
    user_id = Column(String, ForeignKey("users.id"), nullable=False, unique=True, index=True)
    calories = Column(Float, nullable=True)
    sugar_g = Column(Float, nullable=True)
    sodium_mg = Column(Float, nullable=True)
    fat_g = Column(Float, nullable=True)
    protein_g = Column(Float, nullable=True)
    fibre_g = Column(Float, nullable=True)
    carbs_g = Column(Float, nullable=True)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

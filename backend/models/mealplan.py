"""SQLAlchemy model for the weekly meal planner."""

from datetime import datetime

from sqlalchemy import Column, Date, DateTime, ForeignKey, String, Text

from database.session import Base


class MealPlanEntry(Base):
    __tablename__ = "meal_plan_entries"

    id = Column(String, primary_key=True, index=True)
    user_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    plan_date = Column(Date, nullable=False, index=True)
    meal_type = Column(String, default="dinner")  # breakfast, lunch, dinner, snack
    recipe_id = Column(String, nullable=True)
    recipe_name = Column(String, nullable=False)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

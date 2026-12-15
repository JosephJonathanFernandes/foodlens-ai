"""SQLAlchemy models for pantry inventory."""

from datetime import datetime, date

from sqlalchemy import Column, Date, DateTime, Float, ForeignKey, Integer, String

from database.session import Base


class PantryItem(Base):
    __tablename__ = "pantry_items"

    id = Column(String, primary_key=True, index=True)
    user_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    name = Column(String, nullable=False)
    quantity = Column(Float, default=1)
    unit = Column(String, nullable=True)  # pcs, g, kg, ml, l
    category = Column(String, nullable=True)  # vegetable, dairy, grain, spice, etc.
    expiry_date = Column(Date, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

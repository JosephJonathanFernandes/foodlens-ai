"""Database models package."""

from models.scan import (
    Scan,
    ScanImage,
    ScanReport,
    OcrResult,
    ExtractedIngredient,
    ExtractedNutrition,
    ExtractedAllergen,
    ExtractedClaim,
)
from models.user import (
    User,
    DietaryProfile,
    Product,
    ProductSubstitution,
    ShoppingItem,
    ExpiryItem,
    FavoriteProduct,
)

__all__ = [
    "Scan",
    "ScanImage",
    "ScanReport",
    "OcrResult",
    "ExtractedIngredient",
    "ExtractedNutrition",
    "ExtractedAllergen",
    "ExtractedClaim",
    "User",
    "DietaryProfile",
    "Product",
    "ProductSubstitution",
    "ShoppingItem",
    "ExpiryItem",
    "FavoriteProduct",
]

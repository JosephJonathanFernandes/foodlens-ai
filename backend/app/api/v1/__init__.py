"""API router aggregation for v1."""

from fastapi import APIRouter

from app.api.v1.endpoints import (
    compare,
    diary,
    expiry,
    health,
    ingredients,
    mealplan,
    pantry,
    personalization,
    product,
    scan,
    shopping,
    translate,
    user,
)

api_router = APIRouter()

api_router.include_router(health.router, prefix="/health", tags=["health"])
api_router.include_router(scan.router, prefix="/scan", tags=["scan"])
api_router.include_router(translate.router, prefix="/translate", tags=["translate"])
api_router.include_router(compare.router, prefix="/compare", tags=["compare"])
api_router.include_router(ingredients.router, prefix="/ingredients", tags=["ingredients"])
api_router.include_router(user.router, prefix="/user", tags=["user"])
api_router.include_router(product.router, prefix="/product", tags=["product"])
api_router.include_router(shopping.router, prefix="/shopping", tags=["shopping"])
api_router.include_router(expiry.router, prefix="/expiry", tags=["expiry"])
api_router.include_router(personalization.router, prefix="/personalization", tags=["personalization"])
api_router.include_router(diary.router, prefix="/diary", tags=["diary"])
api_router.include_router(pantry.router, prefix="/pantry", tags=["pantry"])
api_router.include_router(mealplan.router, prefix="/mealplan", tags=["mealplan"])

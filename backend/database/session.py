"""Database session and base model setup."""

from sqlalchemy import create_engine, text, inspect
from sqlalchemy.orm import declarative_base, sessionmaker

from app.core.config import settings

engine = create_engine(
    settings.DATABASE_URL,
    connect_args={"check_same_thread": False} if settings.DATABASE_URL.startswith("sqlite") else {},
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def ensure_schema():
    """Add missing tables/columns for SQLite (simple migration for MVP)."""
    if not settings.DATABASE_URL.startswith("sqlite"):
        return
    inspector = inspect(engine)
    existing_tables = set(inspector.get_table_names())

    # Create ocr_results table if missing
    if "ocr_results" not in existing_tables:
        with engine.connect() as conn:
            conn.execute(text("""
                CREATE TABLE IF NOT EXISTS ocr_results (
                    id VARCHAR PRIMARY KEY,
                    image_id VARCHAR NOT NULL,
                    text TEXT NOT NULL,
                    confidence INTEGER,
                    box_json TEXT,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY(image_id) REFERENCES scan_images (id)
                )
            """))
            conn.commit()

    # Add quality_json column to scan_images if missing
    if "scan_images" in existing_tables:
        columns = {col["name"] for col in inspector.get_columns("scan_images")}
        if "quality_json" not in columns:
            with engine.connect() as conn:
                conn.execute(text("ALTER TABLE scan_images ADD COLUMN quality_json TEXT"))
                conn.commit()

    # Create users table
    if "users" not in existing_tables:
        with engine.connect() as conn:
            conn.execute(text("""
                CREATE TABLE IF NOT EXISTS users (
                    id VARCHAR PRIMARY KEY,
                    email VARCHAR UNIQUE,
                    name VARCHAR,
                    language VARCHAR DEFAULT 'en',
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )
            """))
            conn.commit()

    # Create dietary_profiles table
    if "dietary_profiles" not in existing_tables:
        with engine.connect() as conn:
            conn.execute(text("""
                CREATE TABLE IF NOT EXISTS dietary_profiles (
                    id VARCHAR PRIMARY KEY,
                    user_id VARCHAR NOT NULL UNIQUE,
                    avoid_milk BOOLEAN DEFAULT 0,
                    avoid_peanuts BOOLEAN DEFAULT 0,
                    avoid_tree_nuts BOOLEAN DEFAULT 0,
                    avoid_soy BOOLEAN DEFAULT 0,
                    avoid_wheat BOOLEAN DEFAULT 0,
                    avoid_eggs BOOLEAN DEFAULT 0,
                    avoid_fish BOOLEAN DEFAULT 0,
                    avoid_crustaceans BOOLEAN DEFAULT 0,
                    avoid_sesame BOOLEAN DEFAULT 0,
                    avoid_mustard BOOLEAN DEFAULT 0,
                    avoid_gluten BOOLEAN DEFAULT 0,
                    is_vegetarian BOOLEAN DEFAULT 0,
                    is_vegan BOOLEAN DEFAULT 0,
                    is_halal BOOLEAN DEFAULT 0,
                    is_kosher BOOLEAN DEFAULT 0,
                    is_low_sugar BOOLEAN DEFAULT 0,
                    is_low_sodium BOOLEAN DEFAULT 0,
                    is_low_fat BOOLEAN DEFAULT 0,
                    is_high_protein BOOLEAN DEFAULT 0,
                    is_diabetes_friendly BOOLEAN DEFAULT 0,
                    custom_allergens TEXT,
                    custom_avoid_ingredients TEXT,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY(user_id) REFERENCES users (id)
                )
            """))
            conn.commit()

    # Create products table
    if "products" not in existing_tables:
        with engine.connect() as conn:
            conn.execute(text("""
                CREATE TABLE IF NOT EXISTS products (
                    id VARCHAR PRIMARY KEY,
                    barcode VARCHAR UNIQUE,
                    product_name VARCHAR,
                    brand VARCHAR,
                    manufacturer VARCHAR,
                    category VARCHAR,
                    ingredients_text TEXT,
                    nutrition_text TEXT,
                    allergens_text TEXT,
                    claims_text TEXT,
                    image_url VARCHAR,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )
            """))
            conn.commit()

    # Create product_substitutions table
    if "product_substitutions" not in existing_tables:
        with engine.connect() as conn:
            conn.execute(text("""
                CREATE TABLE IF NOT EXISTS product_substitutions (
                    id VARCHAR PRIMARY KEY,
                    product_id VARCHAR NOT NULL,
                    substitute_product_id VARCHAR NOT NULL,
                    reason VARCHAR,
                    confidence INTEGER,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY(product_id) REFERENCES products (id),
                    FOREIGN KEY(substitute_product_id) REFERENCES products (id)
                )
            """))
            conn.commit()

    # Add user_id / product_id columns to scans if missing
    if "scans" in existing_tables:
        columns = {col["name"] for col in inspector.get_columns("scans")}
        with engine.connect() as conn:
            if "user_id" not in columns:
                conn.execute(text("ALTER TABLE scans ADD COLUMN user_id VARCHAR"))
                conn.execute(text("CREATE INDEX IF NOT EXISTS ix_scans_user_id ON scans (user_id)"))
                conn.commit()
            if "product_id" not in columns:
                conn.execute(text("ALTER TABLE scans ADD COLUMN product_id VARCHAR"))
                conn.commit()

    # Create shopping_items table
    if "shopping_items" not in existing_tables:
        with engine.connect() as conn:
            conn.execute(text("""
                CREATE TABLE IF NOT EXISTS shopping_items (
                    id VARCHAR PRIMARY KEY,
                    user_id VARCHAR NOT NULL,
                    product_name VARCHAR NOT NULL,
                    brand VARCHAR,
                    quantity INTEGER DEFAULT 1,
                    unit VARCHAR,
                    purchased BOOLEAN DEFAULT 0,
                    priority VARCHAR DEFAULT 'medium',
                    notes TEXT,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY(user_id) REFERENCES users (id)
                )
            """))
            conn.commit()

    # Create expiry_items table
    if "expiry_items" not in existing_tables:
        with engine.connect() as conn:
            conn.execute(text("""
                CREATE TABLE IF NOT EXISTS expiry_items (
                    id VARCHAR PRIMARY KEY,
                    user_id VARCHAR NOT NULL,
                    product_name VARCHAR NOT NULL,
                    brand VARCHAR,
                    expiry_date DATE NOT NULL,
                    days_remaining INTEGER,
                    notified BOOLEAN DEFAULT 0,
                    scan_id VARCHAR,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY(user_id) REFERENCES users (id),
                    FOREIGN KEY(scan_id) REFERENCES scans (id)
                )
            """))
            conn.commit()

    # Create favorite_products table
    if "favorite_products" not in existing_tables:
        with engine.connect() as conn:
            conn.execute(text("""
                CREATE TABLE IF NOT EXISTS favorite_products (
                    id VARCHAR PRIMARY KEY,
                    user_id VARCHAR NOT NULL,
                    product_id VARCHAR,
                    product_name VARCHAR,
                    brand VARCHAR,
                    barcode VARCHAR,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY(user_id) REFERENCES users (id),
                    FOREIGN KEY(product_id) REFERENCES products (id)
                )
            """))
            conn.commit()


def get_db():
    """Yield a database session and close it after use."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

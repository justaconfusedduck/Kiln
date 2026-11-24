import os

DATABASE_URL = os.environ.get(
    "DATABASE_URL", "postgresql+psycopg://restro:restro@localhost:5432/restro"
)
TEST_DATABASE_URL = os.environ.get(
    "TEST_DATABASE_URL", "postgresql+psycopg://restro:restro@localhost:5432/restro_test"
)
JWT_SECRET = os.environ.get("JWT_SECRET", "dev-secret-change-me")
JWT_ALGORITHM = "HS256"
JWT_EXPIRY_HOURS = 24
BUSINESS_TZ = "Asia/Kolkata"


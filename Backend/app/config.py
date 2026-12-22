import os
from datetime import timedelta
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parents[1]
load_dotenv(BACKEND_DIR / ".env")


def _env_bool(name, default=False):
    value = os.getenv(name)
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


def database_url(name):
    """Hosts such as Neon give a postgres:// or postgresql:// address. SQLAlchemy also needs the driver name."""
    url = os.getenv(name, "").strip()
    for prefix in ("postgres://", "postgresql://"):
        if url.startswith(prefix):
            return "postgresql+psycopg://" + url[len(prefix):]
    return url


class Config:
    APP_NAME = "B2B Platform"
    # Vercel stops the server after the response, so nothing may run in the background there.
    SERVERLESS = bool(os.getenv("VERCEL"))
    APP_ENV = os.getenv("APP_ENV", "production").strip().lower()
    SECRET_KEY = os.getenv("SECRET_KEY", "")
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "")
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(minutes=int(os.getenv("JWT_ACCESS_TOKEN_EXPIRES_MINUTES", "60")))

    SQLALCHEMY_DATABASE_URI = database_url("DATABASE_URL")
    SQLALCHEMY_ENGINE_OPTIONS = {
        "pool_pre_ping": True,  # Neon closes idle connections when it goes to sleep
        "pool_recycle": 280,
        # Prepared statements are off, because they can fail behind a connection pooler such as Neon's.
        "connect_args": {"connect_timeout": 15, "prepare_threshold": None},
    }

    FRONTEND_ORIGINS = [
        origin.strip().rstrip("/")
        for origin in os.getenv("FRONTEND_ORIGIN", "http://localhost:5174").split(",")
        if origin.strip()
    ]

    # Vercel refuses requests above 4.5 MB. Also change MAX_UPLOAD_MB in Frontend/src/config/app.js.
    MAX_UPLOAD_MB = int(os.getenv("MAX_UPLOAD_MB", "4"))
    MAX_CONTENT_LENGTH = MAX_UPLOAD_MB * 1024 * 1024 + 64 * 1024  # allow for the multipart envelope

    # Public product photos. Private documents are stored in the database.
    CLOUDINARY_CLOUD_NAME = os.getenv("CLOUDINARY_CLOUD_NAME", "").strip()
    CLOUDINARY_API_KEY = os.getenv("CLOUDINARY_API_KEY", "").strip()
    CLOUDINARY_API_SECRET = os.getenv("CLOUDINARY_API_SECRET", "").strip()
    CLOUDINARY_FOLDER = os.getenv("CLOUDINARY_FOLDER", "").strip().strip("/") or "b2b_platform"

    RATELIMIT_DEFAULT = os.getenv("RATELIMIT_DEFAULT", "2000 per hour")
    RATELIMIT_STORAGE_URI = os.getenv("RATELIMIT_STORAGE_URI", "memory://")
    TRUSTED_PROXIES = int(os.getenv("TRUSTED_PROXIES", "0"))

    MAIL_SERVER = os.getenv("MAIL_SERVER", "").strip()
    MAIL_PORT = int(os.getenv("MAIL_PORT", "587"))
    MAIL_USE_TLS = _env_bool("MAIL_USE_TLS", True)
    MAIL_USE_SSL = _env_bool("MAIL_USE_SSL", False)
    MAIL_USERNAME = os.getenv("MAIL_USERNAME") or None
    MAIL_PASSWORD = os.getenv("MAIL_PASSWORD") or None
    MAIL_DEFAULT_SENDER = os.getenv("MAIL_DEFAULT_SENDER") or MAIL_USERNAME

    VERIFICATION_CODE_MINUTES = 10
    PASSWORD_RESET_EXPIRY_MINUTES = int(os.getenv("PASSWORD_RESET_EXPIRY_MINUTES", "30"))

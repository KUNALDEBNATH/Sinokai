"""
Django settings — intentionally minimal. No admin, no auth app, no ORM
usage anywhere in `guide/` — this backend only ever returns JSON from a
few endpoints, so there's nothing here that needs a real database.
"""
import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent

SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY", "dev-only-insecure-key-change-me")
DEBUG = os.environ.get("DJANGO_DEBUG", "false").lower() == "true"

# Render sets RENDER_EXTERNAL_HOSTNAME automatically on web services.
_render_host = os.environ.get("RENDER_EXTERNAL_HOSTNAME")
ALLOWED_HOSTS = [h for h in (
    _render_host, "localhost", "127.0.0.1",
    *os.environ.get("DJANGO_ALLOWED_HOSTS", "").split(","),
) if h]

INSTALLED_APPS = [
    "django.contrib.staticfiles",
    "corsheaders",
    "guide",
]

MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.common.CommonMiddleware",
]

ROOT_URLCONF = "sinokai_backend.urls"
WSGI_APPLICATION = "sinokai_backend.wsgi.application"

# The frontend is a SEPARATE deployment (its own Render Static Site, or any
# static host). Set FRONTEND_ORIGIN to that URL so the browser is allowed
# to call this API cross-origin. Comma-separate multiple origins.
_frontend_origins = os.environ.get("FRONTEND_ORIGIN", "")
_allowed_origins = (
    "https://sinokai-frontend.onrender.com,"
    "http://localhost:8765,"
    "http://127.0.0.1:8765,"
    "http://localhost:5500,"
    + _frontend_origins
)
CORS_ALLOWED_ORIGINS = list(dict.fromkeys(
    o.strip() for o in _allowed_origins.split(",") if o.strip()
))

# No models anywhere in this project; a DB is configured only because
# Django's startup checks expect DATABASES to exist. It is never touched.
DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.sqlite3",
        "NAME": BASE_DIR / "db.sqlite3",
    }
}

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
USE_TZ = True

# Where a trained, int8-exported model lives (see training/export_int8.py).
# If this file doesn't exist, the service still runs — it just answers
# from retrieved company text directly instead of generating through the
# LLM (see guide/guide_service.py's `model=None` fallback).
GUIDE_MODEL_DIR = BASE_DIR / "guide" / "production"

CONTACT_INBOX_EMAIL = os.environ.get(
    "CONTACT_INBOX_EMAIL",
    "kunaldebnathofficial843@gmail.com",
)
GMAIL_SMTP_USER = os.environ.get("GMAIL_SMTP_USER", CONTACT_INBOX_EMAIL)
GMAIL_APP_PASSWORD = "".join(os.environ.get("GMAIL_APP_PASSWORD", "").split())
EMAIL_HOST = "smtp.gmail.com"
EMAIL_PORT = 587
EMAIL_USE_TLS = True
EMAIL_TIMEOUT = 15

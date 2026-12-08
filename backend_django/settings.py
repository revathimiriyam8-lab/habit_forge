"""
Django settings for HabitForge — Habit and Goal Builder.
STRICTLY ZERO DATABASE: DATABASES = {}, no Django ORM, no auth/admin/session tables.
All state persists in local JSON files under HabitForgeData/.
"""
from pathlib import Path
import os
import secrets

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_ROOT = Path(os.environ.get("HABITFORGE_DATA_DIR", BASE_DIR / "HabitForgeData")).resolve()

# Runtime-generated ephemeral secret key if env var not provided (never hardcoded)
SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY") or secrets.token_urlsafe(32)

DEBUG = os.environ.get("DJANGO_DEBUG", "false").lower() == "true"

ALLOWED_HOSTS = ["127.0.0.1", "localhost", "testserver", "*"]

# Zero database apps — no admin, no auth, no contenttypes, no sessions
INSTALLED_APPS = [
    "django.contrib.staticfiles",
    "habitforge_api",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "django.middleware.common.CommonMiddleware",
    "habitforge_api.middleware.LocalBearerAuthMiddleware",
]

ROOT_URLCONF = "backend_django.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
            ],
        },
    },
]

WSGI_APPLICATION = "backend_django.wsgi.application"

# Strictly NO DATABASE
DATABASES = {}

LANGUAGE_CODE = "en-us"
TIME_ZONE = "UTC"
USE_I18N = False
USE_TZ = True

STATIC_URL = "/static/"
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# Local Flask Analytics Service endpoint (loopback only)
FLASK_ANALYTICS_URL = os.environ.get("FLASK_ANALYTICS_URL", "http://127.0.0.1:8002")

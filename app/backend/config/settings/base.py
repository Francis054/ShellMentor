from pathlib import Path

from decouple import Csv, config

BASE_DIR = Path(__file__).resolve().parent.parent.parent
CONTENT_DIR = Path(config("CONTENT_DIR", default=str(BASE_DIR.parent / "content")))

SECRET_KEY = config("DJANGO_SECRET_KEY")
DEBUG = False
ALLOWED_HOSTS = config("ALLOWED_HOSTS", default="localhost", cast=Csv())
CSRF_TRUSTED_ORIGINS = config("CSRF_TRUSTED_ORIGINS", default="https://localhost:8443", cast=Csv())
DEFAULT_PROTOCOL = "https"

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "rest_framework",
    "accounts",
    "audit",
    "llm",
    "tutor",
    "learning",
    "practice",
    "intel",
    "labs",
    "guide",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"
WSGI_APPLICATION = "config.wsgi.application"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ]
        },
    }
]

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": config("POSTGRES_DB", default="dhgh"),
        "USER": config("POSTGRES_USER", default="dhgh"),
        "PASSWORD": config("POSTGRES_PASSWORD"),
        "HOST": config("POSTGRES_HOST", default="db"),
        "PORT": config("POSTGRES_PORT", default="5432"),
    }
}

AUTH_USER_MODEL = "accounts.User"
AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator", "OPTIONS": {"min_length": 10}},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

LANGUAGE_CODE = "en-gb"
TIME_ZONE = "Africa/Accra"
USE_I18N = True
USE_TZ = True

STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# --- security: secure in ALL environments (PD table) ---
CSRF_COOKIE_SECURE = True
CSRF_COOKIE_NAME = "__Host-csrftoken"
CSRF_COOKIE_HTTPONLY = False  # the SPA reads it to send X-CSRFToken
CSRF_COOKIE_SAMESITE = "Lax"
SESSION_COOKIE_SECURE = True
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = "Lax"
SESSION_COOKIE_NAME = "__Host-sessionid"
SESSION_EXPIRE_AT_BROWSER_CLOSE = True
SESSION_COOKIE_AGE = config("SESSION_COOKIE_AGE", default=60 * 60 * 8, cast=int)
X_FRAME_OPTIONS = "DENY"
SECURE_BROWSER_XSS_FILTER = True
SECURE_CONTENT_TYPE_NOSNIFF = True
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SECURE_REFERRER_POLICY = "same-origin"

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": ["rest_framework.authentication.SessionAuthentication"],
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.IsAuthenticated"],
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer", "llm.sse.EventStreamRenderer"],
    "DEFAULT_THROTTLE_CLASSES": ["rest_framework.throttling.UserRateThrottle", "rest_framework.throttling.AnonRateThrottle"],
    "DEFAULT_THROTTLE_RATES": {"user": "600/hour", "anon": "60/hour", "login": "10/minute"},
}

# --- Celery / Redis ---
CELERY_BROKER_URL = config("REDIS_URL", default="redis://redis:6379/0")
CELERY_RESULT_BACKEND = None
CELERY_TASK_ACKS_LATE = True
CELERY_WORKER_PREFETCH_MULTIPLIER = 1
CELERY_TIMEZONE = TIME_ZONE

# --- Local edition (installed on the learner's own computer by installer/install.sh) ---
LOCAL_EDITION = config("LOCAL_EDITION", default=False, cast=bool)
# Jenkins-style first run: the installer prints this code; whoever enters it on
# /install creates the first admin account. Unused once an admin exists.
SETUP_UNLOCK_CODE = config("SETUP_UNLOCK_CODE", default="")
# The model the installer downloaded, offered first in the install wizard.
LOCAL_RECOMMENDED_MODEL = config("LOCAL_RECOMMENDED_MODEL", default="")

# --- LLM (no model hard-coded: the instructor picks one in Settings) ---
OLLAMA_URL = config("OLLAMA_URL", default="http://ollama:11434")
# The Ollama already running on the host, reached through the host-ollama-bridge service.
HOST_OLLAMA_URL = config("HOST_OLLAMA_URL", default="http://host.docker.internal:11435")
# LM Studio's server on the host (127.0.0.1:1234), reached through host-lmstudio-bridge.
# Signs browser-terminal tickets; term-gateway verifies them with the same secret.
TERM_TICKET_SECRET = config("TERM_TICKET_SECRET", default="")
HOST_LMSTUDIO_URL = config("HOST_LMSTUDIO_URL", default="http://host.docker.internal:11436/v1")
# FreeLLMAPI (local edition only): a gateway to free cloud AI tiers, run as the
# `freellmapi` compose service with the learner's own free keys. Empty = not offered.
FREELLMAPI_URL = config("FREELLMAPI_URL", default="")
FREELLMAPI_DASHBOARD_URL = config("FREELLMAPI_DASHBOARD_URL", default="http://localhost:3001")
LLM_TIMEOUT_S = config("LLM_TIMEOUT_S", default=300, cast=int)

# --- labs ---
SANDBOX_RUNNER_URL = config("SANDBOX_RUNNER_URL", default="http://sandbox-runner:8090")
SANDBOX_RUNNER_TOKEN = config("SANDBOX_RUNNER_TOKEN", default="")

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "handlers": {"console": {"class": "logging.StreamHandler"}},
    "root": {"handlers": ["console"], "level": "INFO"},
}

CELERY_BEAT_SCHEDULE = {
    "fetch-feeds-hourly": {"task": "intel.tasks.fetch_all_feeds", "schedule": 60 * 60},
    "daily-digest": {"task": "intel.tasks.make_daily_digest", "schedule": 6 * 60 * 60},
    "expire-labs": {"task": "labs.tasks.expire_labs", "schedule": 5 * 60},
}

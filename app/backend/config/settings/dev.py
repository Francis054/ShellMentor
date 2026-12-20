from .base import *  # noqa: F401,F403
from .base import INSTALLED_APPS, REST_FRAMEWORK

DEBUG = True
ALLOWED_HOSTS = ["localhost", "127.0.0.1", "web", "nginx"]
SESSION_EXPIRE_AT_BROWSER_CLOSE = True
INSTALLED_APPS = [*INSTALLED_APPS, "drf_yasg"]
SWAGGER_USE_COMPAT_RENDERERS = False
REST_FRAMEWORK = {**REST_FRAMEWORK, "DEFAULT_THROTTLE_RATES": {"user": "5000/hour", "anon": "1000/hour", "login": "60/minute"}}

from .base import *  # noqa: F401,F403

DEBUG = False
SECURE_HSTS_SECONDS = 31536000
SECURE_HSTS_INCLUDE_SUBDOMAINS = True
SECURE_HSTS_PRELOAD = True
SECURE_SSL_REDIRECT = True  # Nginx redirects too; this is the second layer
if LOCAL_EDITION:  # noqa: F405 — https://localhost on the learner's own computer
    # HSTS on "localhost" would stick to every other local site the learner runs.
    SECURE_HSTS_SECONDS = 0
    SECURE_HSTS_INCLUDE_SUBDOMAINS = SECURE_HSTS_PRELOAD = False

"""Settings are chosen by DEPLOYMENT_TARGET (DEVELOPMENT or PRODUCTION).
base.py is strict; dev.py only relaxes what the PD table allows."""
from decouple import config

_target = config("DEPLOYMENT_TARGET", default="PRODUCTION").upper()

if _target == "DEVELOPMENT":
    from .dev import *  # noqa: F401,F403
else:
    from .prod import *  # noqa: F401,F403

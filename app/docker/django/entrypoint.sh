#!/bin/sh
# Web container start-up: migrate and load the curriculum (idempotent), then run the server.
set -e
if [ "${RUN_MIGRATIONS:-0}" = "1" ]; then
  python manage.py migrate --noinput
  python manage.py load_content
  if [ "${DEPLOYMENT_TARGET}" = "PRODUCTION" ]; then
    python manage.py collectstatic --noinput
  fi
fi
exec "$@"

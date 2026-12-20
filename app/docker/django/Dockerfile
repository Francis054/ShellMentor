# Django API image. Python dependencies are baked in at build time (PD rule:
# never pip install inside a running container).
# Python 3.14: the newest release Django 5.2 LTS supports (3.15 is not yet supported by 5.2).
FROM python:3.14-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1
RUN useradd --create-home --uid 1000 app
WORKDIR /srv/backend

COPY backend/requirements.txt /tmp/requirements.txt
RUN pip install -r /tmp/requirements.txt

COPY backend/ /srv/backend/
COPY content/ /srv/content/
COPY docker/django/entrypoint.sh /usr/local/bin/entrypoint.sh
# collectstatic (production) writes here as the app user
RUN mkdir -p /srv/backend/staticfiles && chown app:app /srv/backend/staticfiles
ENV CONTENT_DIR=/srv/content

USER app
ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]
EXPOSE 8000
CMD ["gunicorn", "config.wsgi:application", "--bind", "0.0.0.0:8000", "--worker-class", "gthread", "--workers", "3", "--threads", "8", "--timeout", "330"]

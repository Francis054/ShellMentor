#!/usr/bin/env bash
# Builds the chop-express container configuration (Dockerfiles + docker-compose.yml).
# Deterministic and offline. The hard-coded API key is assembled from pieces so this
# script itself never contains a real-looking secret.
set -euo pipefail
umask 022
R=chop-express
rm -rf "$R"; mkdir -p "$R/web" "$R/api" "$R/worker"; cd "$R"

cat > README.md <<'MD'
# chop-express

Order platform for **Akwaaba Eats** (fictional), a food delivery service in Kumasi.

| Folder    | What it is                                         |
|-----------|----------------------------------------------------|
| `web/`    | Customer website (static files served by nginx)    |
| `api/`    | Orders API (Python)                                |
| `worker/` | Background jobs: rider assignment, MoMo callbacks  |

Start everything with `docker compose up -d`.
MD

cat > .env.example <<'ENV'
# Copy to .env and fill in. Never commit the real .env file.
DB_PASSWORD=change-me
ENV

cat > docker-compose.yml <<'YML'
# Akwaaba Eats - chop-express stack (production host: kumasi-app01)
services:
  web:
    build: ./web
    ports:
      - "8080:8080"
    depends_on:
      - api
    restart: unless-stopped

  api:
    build: ./api
    expose:
      - "8000"
    environment:
      DATABASE_URL: "postgres://chop:${DB_PASSWORD}@db:5432/orders"
      REDIS_URL: "redis://cache:6379/0"
    depends_on:
      - db
      - cache
    restart: unless-stopped

  worker:
    build: ./worker
    environment:
      DATABASE_URL: "postgres://chop:${DB_PASSWORD}@db:5432/orders"
      REDIS_URL: "redis://cache:6379/1"
    depends_on:
      - db
      - cache
    restart: unless-stopped

  db:
    image: postgres:16.4-alpine
    environment:
      POSTGRES_USER: chop
      POSTGRES_DB: orders
      POSTGRES_PASSWORD: "${DB_PASSWORD}"
    ports:
      - "0.0.0.0:15432:5432"
    volumes:
      - dbdata:/var/lib/postgresql/data
    restart: unless-stopped

  cache:
    image: redis:latest
    expose:
      - "6379"
    restart: unless-stopped

  monitor:
    image: registry.akwaabaeats.example/ops/container-stats:2.3.0
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock
      - /:/rootfs:ro
    ports:
      - "127.0.0.1:9100:9100"
    restart: unless-stopped

volumes:
  dbdata:
YML

cat > web/Dockerfile <<'DF'
FROM nginx:1.27.2-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY public/ /usr/share/nginx/html/
RUN chown -R nginx:nginx /var/cache/nginx /usr/share/nginx/html
EXPOSE 8080
USER nginx
DF

# Assembled so that no literal key appears in this repository.
KEY="mck""_live""_"$(printf 'akwaaba-eats-collections' | sha256sum | cut -c1-28)
cat > api/Dockerfile <<DF
FROM python:3.12.7-slim
WORKDIR /srv/api
ENV APP_ENV=production \\
    PYTHONDONTWRITEBYTECODE=1 \\
    LOG_LEVEL=info
# Django secret key is mounted at run time, not baked in
ENV SECRET_KEY_FILE=/run/secrets/django_secret_key
# MoMo collections API (payments from customers)
ENV MOMO_COLLECTIONS_URL=https://collections.momo-provider.example/v2
ENV MOMO_COLLECTIONS_API_KEY=${KEY}
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
RUN useradd --system --uid 10001 chopapi && chown -R chopapi /srv/api
USER chopapi
EXPOSE 8000
CMD ["gunicorn", "-b", "0.0.0.0:8000", "orders.wsgi"]
DF

cat > worker/Dockerfile <<'DF'
FROM python:3.12.7-slim
WORKDIR /srv/worker
ENV QUEUE_NAME=rider-jobs \
    WORKER_CONCURRENCY=4
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
# TODO(kofi): add a non-root user before go-live
CMD ["python", "-m", "worker.main"]
DF

# --- build the SPA (production only) ---
FROM node:26-alpine AS spa
WORKDIR /build/frontend
COPY frontend/package.json frontend/package-lock.json* ./
RUN npm ci || npm install
COPY frontend/ ./
RUN npm run build

# --- shared base: nginx + njs (CSP nonce) + a self-signed dev certificate ---
FROM nginx:1.30-alpine AS base
RUN apk add --no-cache openssl \
 && mkdir -p /etc/nginx/certs \
 && openssl req -x509 -nodes -newkey rsa:2048 -days 825 \
      -keyout /etc/nginx/certs/dev.key -out /etc/nginx/certs/dev.crt \
      -subj "/CN=localhost" -addext "subjectAltName=DNS:localhost,IP:127.0.0.1"
COPY docker/nginx/nginx.conf /etc/nginx/nginx.conf
COPY docker/nginx/security-headers.conf /etc/nginx/security-headers.conf
COPY docker/nginx/njs/ /etc/nginx/njs/

FROM base AS dev
COPY docker/nginx/dev.conf /etc/nginx/conf.d/default.conf

FROM base AS prod
COPY docker/nginx/prod.conf /etc/nginx/conf.d/default.conf
COPY --from=spa /build/frontend/dist /usr/share/nginx/spa

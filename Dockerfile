# =============================================================================
# Single Multi-Target Dockerfile for ContentStudio AI
#   - target "backend"  -> FastAPI + PostgreSQL init/migrations + Pillow
#   - target "frontend" -> React/Vite static bundle served via Nginx + API proxy
#
# Run the full stack with one command:
#   docker compose up --build
# =============================================================================

# -----------------------------------------------------------------------------
# Target 1: FastAPI Backend
# -----------------------------------------------------------------------------
FROM python:3.12-slim AS backend

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

# System deps for Pillow image rendering & crisp Linux typography
RUN apt-get update && apt-get install -y --no-install-recommends \
    libjpeg62-turbo \
    zlib1g \
    libfreetype6 \
    fonts-dejavu-core \
    fonts-liberation \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY requirements.txt .
RUN pip install --upgrade pip && pip install -r requirements.txt

COPY app ./app
COPY docker/entrypoint.sh /entrypoint.sh

# Normalize line endings in case repo was checked out on Windows
RUN sed -i 's/\r$//' /entrypoint.sh && chmod +x /entrypoint.sh

RUN mkdir -p /app/media

EXPOSE 8001

ENTRYPOINT ["/entrypoint.sh"]

# -----------------------------------------------------------------------------
# Target 2 (build stage): React + Vite Production Bundle
# -----------------------------------------------------------------------------
FROM node:22-alpine AS frontend-build

WORKDIR /frontend

COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci

COPY frontend ./

# Empty string uses same-origin relative URLs proxied through Nginx (/api, /media)
ARG VITE_API_BASE_URL=""
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}

RUN npm run build

# -----------------------------------------------------------------------------
# Target 2 (runtime): Nginx serving SPA + proxying API/Media to backend:8001
# -----------------------------------------------------------------------------
FROM nginx:1.27-alpine AS frontend

COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=frontend-build /frontend/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]

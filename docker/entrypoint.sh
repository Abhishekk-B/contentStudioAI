#!/bin/sh
set -e

echo "[backend] Ensuring PostgreSQL schema and idempotent migrations are up to date..."
python -m app.init_db
python -m app.migrations.add_post_status_fields
python -m app.migrations.add_niches_and_topics
python -m app.migrations.add_reel_prompts

echo "[backend] Starting FastAPI (Uvicorn) on 0.0.0.0:8001..."
exec uvicorn app.main:app --host 0.0.0.0 --port 8001

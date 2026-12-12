#!/bin/sh
# Container entrypoint: migrate once, secure bootstrap credentials once, then hand PID 1 to uvicorn.
set -e

alembic upgrade head
python -m app.bootstrap

exec uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers "${WEB_CONCURRENCY:-2}"

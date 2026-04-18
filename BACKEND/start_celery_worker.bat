@echo off
REM ════════════════════════════════════════════════════════════════
REM  HireIQ Phase 3 — Start Celery Worker (Windows)
REM
REM  PREREQUISITES (install manually):
REM  1. Redis for Windows  →  https://github.com/tporadowski/redis/releases
REM     Run: redis-server.exe  (leave open in a separate terminal)
REM
REM  2. Python packages (inside venv):
REM     pip install celery>=5.3 redis flower
REM
REM  USAGE: Double-click this file OR run from terminal inside BACKEND/
REM ════════════════════════════════════════════════════════════════

echo.
echo  ⚡ HireIQ Celery Worker — Phase 3 Async Pipeline
echo  ═══════════════════════════════════════════════════
echo.

REM Activate virtual environment
call venv\Scripts\activate.bat

echo  Starting Celery worker...
echo  --pool=solo is required on Windows (no fork support)
echo  Exit with CTRL+C
echo.

REM Start Celery worker
REM  -A celery_worker.celery  → points at celery instance in celery_worker.py
REM  --pool=solo           → Windows-compatible single-threaded pool
REM  --loglevel=info       → verbose enough to see task progress stages
celery -A celery_worker.celery worker --pool=solo --loglevel=info -n hireiq_worker@%%h

pause

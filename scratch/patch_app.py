import os

filepath = 'e:/MINI PROJECT/HIREIQ/BACKEND/app.py'
with open(filepath, 'r', encoding='utf-8') as f:
    lines = f.readlines()

new_lines = []
imported = False
initialized = False

for line in lines:
    new_lines.append(line)
    if 'load_dotenv()' in line and not imported:
        new_lines.append('from celery_app import make_celery\n')
        imported = True
    if 'socketio.init_app(app, cors_allowed_origins="*", async_mode="eventlet")' in line and not initialized:
        new_lines.append('\n# ── Celery (Async Tasks) ──────────────────────────────────────────\n')
        new_lines.append('celery = make_celery(app)\n')
        new_lines.append("app.extensions['celery'] = celery\n")
        initialized = True

with open(filepath, 'w', encoding='utf-8') as f:
    f.writelines(new_lines)

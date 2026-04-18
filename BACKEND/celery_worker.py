import sys
import os

# Ensure the BACKEND folder is perfectly in path
backend_dir = os.path.dirname(os.path.abspath(__file__))
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

from app import app, celery

# Push app context so db, models map properly to tasks!
app.app_context().push()

if __name__ == '__main__':
    celery.start()

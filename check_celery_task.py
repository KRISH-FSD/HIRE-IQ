import sys
import os

# Append BACKEND dir to path
sys.path.append(r'e:\MINI PROJECT\HIREIQ\BACKEND')

from celery_app import make_celery
from flask import Flask

app = Flask(__name__)
app.config['CELERY_BROKER_URL'] = 'redis://localhost:6379/0'
app.config['CELERY_RESULT_BACKEND'] = 'redis://localhost:6379/1'
celery = make_celery(app)

task_id = "25e059b6-974c-45c0-a8b5-729e0d18db5f"
result = celery.AsyncResult(task_id)

print(f"Task ID: {task_id}")
print(f"Status: {result.status}")
print(f"Result: {result.result}")
print(f"Traceback: {result.traceback}")

import os
from dotenv import load_dotenv
from sqlalchemy import create_engine, inspect

load_dotenv()

db_url = os.environ.get("DATABASE_URL", "mysql+pymysql://root:%40Krish316208@127.0.0.1:3306/hireiq_db")
engine = create_engine(db_url)
inspector = inspect(engine)

columns = inspector.get_columns('users')
print("Columns in 'users' table:")
for column in columns:
    print(f"- {column['name']} ({column['type']})")

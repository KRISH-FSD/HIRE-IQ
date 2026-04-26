import os
from dotenv import load_dotenv
from sqlalchemy import create_engine, inspect

load_dotenv()

db_url = os.environ.get("DATABASE_URL")
if not db_url:
    print("Error: DATABASE_URL not found in .env")
    exit(1)

engine = create_engine(db_url)
inspector = inspect(engine)

new_tables = ["training_sessions", "training_questions", "skill_progress"]

print("=" * 50)
print("  HireIQ Phase 1 - Database Verification")
print("=" * 50)

for table in new_tables:
    if table in inspector.get_table_names():
        print(f"\n[OK] Table '{table}' exists.")
        columns = inspector.get_columns(table)
        print(f"Columns in '{table}':")
        for column in columns:
            print(f"  - {column['name']} ({column['type']})")
    else:
        print(f"\n[ERROR] Table '{table}' is MISSING!")

print("\n" + "=" * 50)

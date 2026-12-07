import os
from sqlalchemy import create_engine, text

DATABASE_URL = os.environ.get(
    "DATABASE_URL", 
    "postgresql://postgres:postgres@db:5432/ai_recruitment"
)

def check_db():
    print(f"Connecting to database at {DATABASE_URL}...")
    try:
        engine = create_engine(DATABASE_URL)
        with engine.connect() as conn:
            result = conn.execute(text("SELECT email, role FROM users;"))
            users = result.fetchall()
            print(f"Found {len(users)} users in the database:")
            for user in users:
                print(f"- {user[0]} (Role: {user[1]})")
    except Exception as e:
        print(f"Database error: {e}")

if __name__ == "__main__":
    check_db()

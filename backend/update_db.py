import os
from sqlalchemy import create_engine, text

# Get database URL from environment or use default
DATABASE_URL = os.environ.get(
    "DATABASE_URL", 
    "postgresql://postgres:postgres@db:5432/ai_recruitment"
)

def update_database():
    print(f"Connecting to database at {DATABASE_URL}...")
    engine = create_engine(DATABASE_URL)
    
    with engine.connect() as conn:
        print("Adding 'current_streak' to students...")
        try:
            conn.execute(text("ALTER TABLE students ADD COLUMN current_streak INTEGER DEFAULT 0;"))
            print("Success!")
        except Exception as e:
            print(f"Skipped: {e}")
            
        print("Adding 'highest_streak' to students...")
        try:
            conn.execute(text("ALTER TABLE students ADD COLUMN highest_streak INTEGER DEFAULT 0;"))
            print("Success!")
        except Exception as e:
            print(f"Skipped: {e}")
            
        print("Adding 'last_active_date' to students...")
        try:
            conn.execute(text("ALTER TABLE students ADD COLUMN last_active_date TIMESTAMP WITHOUT TIME ZONE;"))
            print("Success!")
        except Exception as e:
            print(f"Skipped: {e}")
            
        print("Adding 'total_points' to students...")
        try:
            conn.execute(text("ALTER TABLE students ADD COLUMN total_points INTEGER DEFAULT 0;"))
            print("Success!")
        except Exception as e:
            print(f"Skipped: {e}")
            
        print("Creating 'prep_notes' table...")
        try:
            conn.execute(text("""
                CREATE TABLE prep_notes (
                    id SERIAL PRIMARY KEY,
                    student_id INTEGER REFERENCES students(id),
                    content TEXT,
                    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP
                );
            """))
            conn.execute(text("CREATE INDEX ix_prep_notes_id ON prep_notes (id);"))
            print("Success!")
        except Exception as e:
            print(f"Skipped: {e}")

        print("Creating 'daily_plans' table...")
        try:
            conn.execute(text("""
                CREATE TABLE daily_plans (
                    id SERIAL PRIMARY KEY,
                    student_id INTEGER REFERENCES students(id),
                    plan_date DATE NOT NULL,
                    plan_json TEXT,
                    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
                    UNIQUE(student_id, plan_date)
                );
            """))
            conn.execute(text("CREATE INDEX ix_daily_plans_id ON daily_plans (id);"))
            print("Success!")
        except Exception as e:
            print(f"Skipped: {e}")

        conn.commit()
    print("Database update complete!")

if __name__ == "__main__":
    update_database()

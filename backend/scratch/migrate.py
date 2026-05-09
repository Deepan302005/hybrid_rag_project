
import sqlite3
DB_PATH = "smart_study.db"
conn = sqlite3.connect(DB_PATH)
cursor = conn.cursor()
try:
    print("Attempting to add phone column without UNIQUE constraint...")
    cursor.execute("ALTER TABLE users ADD COLUMN phone TEXT")
    conn.commit()
    print("Column added.")
except sqlite3.OperationalError as e:
    print(f"Operational Error (likely already exists): {e}")

try:
    print("Creating unique index on phone...")
    cursor.execute("CREATE UNIQUE INDEX IF NOT EXISTS idx_users_phone ON users(phone)")
    conn.commit()
    print("Index created.")
except Exception as e:
    print(f"Error creating index: {e}")

conn.close()

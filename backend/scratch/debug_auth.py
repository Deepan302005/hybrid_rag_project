
import sys
import os
sys.path.append(os.getcwd())

from app.services.db_service import init_db, get_db_connection
from datetime import datetime, timedelta
import random

def test():
    init_db()
    phone = "7826966784"
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute("SELECT id FROM users WHERE phone = ?", (phone,))
        user = cursor.fetchone()
        if not user:
            print("User not found (Expected if not registered)")
            return
            
        otp = str(random.randint(100000, 999999))
        expires_at = datetime.utcnow() + timedelta(minutes=10)
        
        cursor.execute("DELETE FROM password_resets WHERE user_id = ?", (user["id"],))
        cursor.execute("INSERT INTO password_resets (user_id, otp, expires_at) VALUES (?, ?, ?)", 
                       (user["id"], otp, expires_at))
        conn.commit()
        print("Success")
    except Exception as e:
        print(f"Error: {e}")
    finally:
        conn.close()

if __name__ == "__main__":
    test()

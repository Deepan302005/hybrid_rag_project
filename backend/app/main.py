from typing import Optional

from fastapi import FastAPI, Depends, Form, UploadFile, File, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse, FileResponse
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel
import os
import io
import random
import re
from datetime import datetime, timedelta
from dotenv import load_dotenv

load_dotenv()

from app.services.rag_service import hybrid_rag_query, generate_quiz, summarize_document, generate_flashcards, generate_essay, process_assignment_helper, solve_code_doubt
from app.services.vector_store import index_pdf
from app.services.db_service import init_db, get_db_connection
from app.services.auth_service import get_password_hash, verify_password, create_access_token, decode_access_token
from twilio.rest import Client

# ----------------------------
# Twilio Configuration
# ----------------------------
TWILIO_SID = os.getenv("TWILIO_ACCOUNT_SID")
TWILIO_AUTH = os.getenv("TWILIO_AUTH_TOKEN")
TWILIO_PHONE = os.getenv("TWILIO_PHONE_NUMBER")

def send_real_sms(to_phone: str, message: str):
    if not all([TWILIO_SID, TWILIO_AUTH, TWILIO_PHONE]):
        print("[SMS] Twilio not configured. Falling back to simulation.")
        return False
    
    try:
        # Format for India (+91) if needed
        formatted_phone = to_phone
        if not formatted_phone.startswith("+"):
            formatted_phone = f"+91{formatted_phone}"
            
        client = Client(TWILIO_SID, TWILIO_AUTH)
        client.messages.create(
            body=message,
            from_=TWILIO_PHONE,
            to=formatted_phone
        )
        print(f"[SMS] Real message sent to {formatted_phone}")
        return True
    except Exception as e:
        print(f"[SMS] Error sending real SMS: {e}")
        return False

# Initialize Database on Startup
init_db()

app = FastAPI()
security = HTTPBearer()

# ----------------------------
# CORS
# ----------------------------
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:5174", "http://127.0.0.1:5174"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ----------------------------
# Auth Dependency
# ----------------------------
async def get_current_user(auth: HTTPAuthorizationCredentials = Depends(security)):
    token = auth.credentials
    payload = decode_access_token(token)
    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    user_id = payload.get("sub")
    username = payload.get("username")
    if user_id is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found in token")
        
    return {"id": int(user_id), "username": username}

# ----------------------------
# Create upload folder
# ----------------------------
UPLOAD_DIR = "uploaded_files"
os.makedirs(UPLOAD_DIR, exist_ok=True)

# ----------------------------
# Request Models
# ----------------------------
class QueryRequest(BaseModel):
    query: str
    history: list = []
    session_id: Optional[int] = None

class QuizRequest(BaseModel):
    topic: Optional[str] = None
    filename: Optional[str] = None
    num_questions: int = 10

class SummarizeRequest(BaseModel):
    filename: Optional[str] = None
    topic: Optional[str] = None

# ----------------------------
# Root
# ----------------------------
@app.get("/")
def root():
    return {"message": "Server running ✅"}

# ----------------------------
# RAG APIs (PROTECTED)
# ----------------------------
@app.post("/rag/query")
def rag_query_api(req: QueryRequest, user=Depends(get_current_user)):
    try:
        # 1. Get AI Response
        result = hybrid_rag_query(user["id"], req.query, req.history)
        
        # 2. Handle Session & Persistence
        conn = get_db_connection()
        cursor = conn.cursor()
        session_id = req.session_id
        
        if not session_id:
            # Create new session if none exists
            title = req.query[:30] + ("..." if len(req.query) > 30 else "")
            cursor.execute("INSERT INTO chat_sessions (user_id, title, session_type) VALUES (?, ?, ?)", (user["id"], title, "chat"))
            session_id = cursor.lastrowid
        else:
            # Update last activity
            cursor.execute("UPDATE chat_sessions SET updated_at = CURRENT_TIMESTAMP WHERE id = ?", (session_id,))
            
        # 3. Save User Message
        cursor.execute("INSERT INTO chat_messages (session_id, role, content) VALUES (?, ?, ?)", (session_id, "user", req.query))
        
        # 4. Save Assistant Message
        cursor.execute("INSERT INTO chat_messages (session_id, role, content) VALUES (?, ?, ?)", (session_id, "assistant", result["answer"]))
        
        conn.commit()
        conn.close()
        
        # Return result with session_id
        result["session_id"] = session_id
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Core processing error: {str(e)}")

def save_history_session(user_id: int, title: str, session_type: str, content: str):
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("INSERT INTO chat_sessions (user_id, title, session_type) VALUES (?, ?, ?)", (user_id, title, session_type))
        session_id = cursor.lastrowid
        cursor.execute("INSERT INTO chat_messages (session_id, role, content) VALUES (?, ?, ?)", (session_id, "assistant", content))
        conn.commit()
        conn.close()
        return session_id
    except Exception as e:
        print(f"Error saving history: {e}")
        return None

@app.get("/chat/sessions")
def get_chat_sessions(type: str = "chat", user=Depends(get_current_user)):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM chat_sessions WHERE user_id = ? AND session_type = ? ORDER BY updated_at DESC", (user["id"], type))
    sessions = [dict(row) for row in cursor.fetchall()]
    conn.close()
    return sessions

@app.get("/chat/sessions/{session_id}/messages")
def get_session_messages(session_id: int, user=Depends(get_current_user)):
    conn = get_db_connection()
    cursor = conn.cursor()
    # Security: Verify session belongs to user
    cursor.execute("SELECT id FROM chat_sessions WHERE id = ? AND user_id = ?", (session_id, user["id"]))
    if not cursor.fetchone():
        conn.close()
        raise HTTPException(status_code=403, detail="Unauthorized session access")
        
    cursor.execute("SELECT role, content FROM chat_messages WHERE session_id = ? ORDER BY created_at ASC", (session_id,))
    messages = [dict(row) for row in cursor.fetchall()]
    conn.close()
    return messages

@app.delete("/chat/sessions/{session_id}")
def delete_chat_session(session_id: int, user=Depends(get_current_user)):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM chat_sessions WHERE id = ? AND user_id = ?", (session_id, user["id"]))
    conn.commit()
    conn.close()
    return {"message": "Session deleted"}

@app.post("/rag/quiz")
def quiz_api(req: QuizRequest, user=Depends(get_current_user)):
    try:
        result = generate_quiz(user["id"], req.topic, req.filename, req.num_questions)
        if result and "error" in result:
            raise HTTPException(status_code=400, detail=result["error"])
        
        # Save to history
        import json
        save_history_session(user["id"], f"Quiz: {req.topic}", "quiz", json.dumps(result))
        
        return result
    except HTTPException as he: raise he
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Intelligence engine error: {str(e)}")

@app.post("/rag/flashcards")
def flashcards_api(req: QuizRequest, user=Depends(get_current_user)):
    return generate_flashcards(user["id"], req.topic or "", req.filename)

@app.post("/rag/essay")
async def essay_api(req: QuizRequest, user=Depends(get_current_user)):
    result = generate_essay(req.topic)
    if result and "essay" in result:
        save_history_session(user["id"], f"Essay: {req.topic}", "writer", result["essay"])
    return result

class CodeRequest(BaseModel):
    code: str

class AssignmentRequest(BaseModel):
    text: str
    filename: Optional[str] = None

@app.post("/rag/assignment")
def assignment_api(req: AssignmentRequest, user=Depends(get_current_user)):
    try:
        result = process_assignment_helper(user["id"], req.text, req.filename)
        if result and "formatted" in result:
            title = req.text[:30] + "..." if len(req.text) > 30 else req.text
            save_history_session(user["id"], f"Assignment: {title}", "assignment", result["formatted"])
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/rag/code")
def code_api(req: CodeRequest, user=Depends(get_current_user)):
    result = solve_code_doubt(req.code)
    if result and "explanation" in result:
        title = req.code[:30] + "..." if len(req.code) > 30 else req.code
        save_history_session(user["id"], f"Code: {title}", "code", result["explanation"])
    return result

@app.post("/rag/summarize")
def summarize_api(req: SummarizeRequest, user=Depends(get_current_user)):
    return summarize_document(user["id"], req.filename, req.topic)

@app.post("/rag/summarize/download")
def summarize_download_api(req: SummarizeRequest = None, user=Depends(get_current_user)):
    filename = req.filename if req else None
    topic = req.topic if req else None
    result = summarize_document(user["id"], filename, topic)
    if "error" in result:
        raise HTTPException(status_code=400, detail=result["error"])
    content = result["summary"]
    buffer = io.BytesIO(content.encode("utf-8"))
    return StreamingResponse(
        buffer,
        media_type="text/plain",
        headers={"Content-Disposition": "attachment; filename=summary.txt"}
    )

# ----------------------------
# AUTH APIs
# ----------------------------
def validate_password_complexity(password: str):
    if len(password) < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters long")
    if not re.search(r"[0-9]", password):
        raise HTTPException(status_code=400, detail="Password must contain at least one number")
    if not re.search(r"[!@#$%^&*(),.?\":{}|<>]", password):
        raise HTTPException(status_code=400, detail="Password must contain at least one special character")

@app.post("/auth/register")
def register(username: str = Form(...), password: str = Form(...), phone: str = Form(...)):
    validate_password_complexity(password)
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute("SELECT id FROM users WHERE username = ? OR phone = ?", (username, phone))
        if cursor.fetchone():
            raise HTTPException(status_code=400, detail="Username or Phone already exists")
            
        hashed_pwd = get_password_hash(password)
        cursor.execute("INSERT INTO users (username, password, phone) VALUES (?, ?, ?)", (username, hashed_pwd, phone))
        conn.commit()
        return {"message": "User registered successfully", "username": username}
    finally:
        conn.close()

@app.post("/auth/login")
def login(username: str = Form(...), password: str = Form(...)):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM users WHERE username = ?", (username,))
    user = cursor.fetchone()
    conn.close()
    
    if not user or not verify_password(password, user["password"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    token = create_access_token(data={"sub": str(user["id"]), "username": user["username"]})
    
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {"id": user["id"], "username": user["username"]}
    }

@app.get("/auth/me")
def get_me(user=Depends(get_current_user)):
    return user

@app.post("/auth/forgot-password")
def forgot_password(phone: str = Form(...)):
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute("SELECT id FROM users WHERE phone = ?", (phone,))
        user = cursor.fetchone()
        if not user:
            raise HTTPException(status_code=404, detail="Phone number not registered")
            
        otp = str(random.randint(100000, 999999))
        expires_at = datetime.utcnow() + timedelta(minutes=10)
        
        cursor.execute("DELETE FROM password_resets WHERE user_id = ?", (user["id"],))
        cursor.execute("INSERT INTO password_resets (user_id, otp, expires_at) VALUES (?, ?, ?)", 
                       (user["id"], otp, expires_at))
        conn.commit()
        
        print(f"\n[AUTH] OTP generated for {phone}: {otp}\n")
        
        # Try to send real SMS
        real_sent = send_real_sms(phone, f"Your SmartMind security code is: {otp}. Do not share this code.")
        
        return {
            "message": "OTP sent successfully" if real_sent else "OTP generated (Simulated)",
            "otp_simulated": otp,
            "real_sms_sent": real_sent
        }
    finally:
        conn.close()

@app.post("/auth/verify-otp")
def verify_otp(phone: str = Form(...), otp: str = Form(...)):
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute("""
            SELECT pr.* FROM password_resets pr 
            JOIN users u ON u.id = pr.user_id 
            WHERE u.phone = ? AND pr.otp = ?
        """, (phone, otp))
        res = cursor.fetchone()
        
        if not res:
            raise HTTPException(status_code=400, detail="Invalid OTP")
            
        expires_at = datetime.strptime(res["expires_at"], "%Y-%m-%d %H:%M:%S.%f")
        if expires_at < datetime.utcnow():
            raise HTTPException(status_code=400, detail="OTP expired")
            
        return {"message": "OTP verified successfully"}
    finally:
        conn.close()

@app.post("/auth/reset-password")
def reset_password(phone: str = Form(...), otp: str = Form(...), new_password: str = Form(...)):
    validate_password_complexity(new_password)
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        # Verify OTP one last time
        cursor.execute("""
            SELECT pr.*, u.id as user_id FROM password_resets pr 
            JOIN users u ON u.id = pr.user_id 
            WHERE u.phone = ? AND pr.otp = ?
        """, (phone, otp))
        res = cursor.fetchone()
        
        if not res:
            raise HTTPException(status_code=400, detail="Unauthorized reset attempt")
            
        hashed_pwd = get_password_hash(new_password)
        cursor.execute("UPDATE users SET password = ? WHERE id = ?", (hashed_pwd, res["user_id"]))
        cursor.execute("DELETE FROM password_resets WHERE user_id = ?", (res["user_id"],))
        conn.commit()
        
        return {"message": "Password reset successfully"}
    finally:
        conn.close()

@app.post("/auth/change-password")
def change_password(
    current_password: str = Form(...), 
    new_password: str = Form(...),
    user=Depends(get_current_user)
):
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute("SELECT password FROM users WHERE id = ?", (user["id"],))
        db_user = cursor.fetchone()
        
        if not db_user or not verify_password(current_password, db_user["password"]):
            raise HTTPException(status_code=401, detail="Incorrect current password")
            
        validate_password_complexity(new_password)
        
        hashed_pwd = get_password_hash(new_password)
        cursor.execute("UPDATE users SET password = ? WHERE id = ?", (hashed_pwd, user["id"]))
        conn.commit()
        return {"message": "Password updated successfully"}
    finally:
        conn.close()

# ----------------------------
# TODO & ANALYTICS APIs
# ----------------------------
@app.get("/api/todos")
def get_todos(user=Depends(get_current_user)):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM todos WHERE user_id = ?", (user["id"],))
    todos = cursor.fetchall()
    conn.close()
    return [dict(t) for t in todos]

@app.post("/api/todos")
def add_todo(text: str = Form(...), user=Depends(get_current_user)):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("INSERT INTO todos (user_id, text) VALUES (?, ?)", (user["id"], text))
    conn.commit()
    conn.close()
    return {"message": "Todo added"}

@app.post("/api/todos/toggle/{todo_id}")
def toggle_todo(todo_id: int, user=Depends(get_current_user)):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("UPDATE todos SET done = NOT done WHERE id = ? AND user_id = ?", (todo_id, user["id"]))
    conn.commit()
    conn.close()
    return {"message": "Todo updated"}

@app.delete("/api/todos/{todo_id}")
def delete_todo_api(todo_id: int, user=Depends(get_current_user)):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM todos WHERE id = ? AND user_id = ?", (todo_id, user["id"]))
    conn.commit()
    conn.close()
    return {"message": "Todo deleted"}

@app.get("/api/analytics")
def get_analytics(user=Depends(get_current_user)):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM analytics WHERE user_id = ?", (user["id"],))
    stats = cursor.fetchall()
    conn.close()
    return [dict(s) for s in stats]

@app.post("/api/analytics/update")
def update_analytics(metric: str = Form(...), value: int = Form(...), user=Depends(get_current_user)):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT id FROM analytics WHERE user_id = ? AND metric = ?", (user["id"], metric))
    row = cursor.fetchone()
    if row:
        cursor.execute("UPDATE analytics SET value = ? WHERE id = ?", (value, row["id"]))
    else:
        cursor.execute("INSERT INTO analytics (user_id, metric, value) VALUES (?, ?, ?)", (user["id"], metric, value))
    conn.commit()
    conn.close()
    return {"message": "Analytics updated"}

@app.post("/api/analytics/quiz")
def save_quiz_result(score: int = Form(...), total: int = Form(...), weak_topics: str = Form(...), user=Depends(get_current_user)):
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Save score as a percentage metric
    accuracy = int((score/total)*100) if total > 0 else 0
    cursor.execute("INSERT INTO analytics (user_id, metric, value, metadata) VALUES (?, 'quiz_score', ?, ?)", (user["id"], accuracy, weak_topics))
    
    # Increment total quizzes
    cursor.execute("SELECT id, value FROM analytics WHERE user_id = ? AND metric = 'quizCount'", (user["id"],))
    row = cursor.fetchone()
    if row:
        cursor.execute("UPDATE analytics SET value = value + 1 WHERE id = ?", (row["id"],))
    else:
        cursor.execute("INSERT INTO analytics (user_id, metric, value) VALUES (?, 'quizCount', 1)", (user["id"],))
        
    conn.commit()
    conn.close()
    return {"message": "Quiz result archived."}

# ----------------------------
# DOCUMENT APIs (FIXED & SECURE)
# ----------------------------
@app.post("/docs/upload")
async def upload_doc(file: UploadFile = File(...), user=Depends(get_current_user)):
    try:
        user_dir = os.path.join(UPLOAD_DIR, str(user["id"]))
        os.makedirs(user_dir, exist_ok=True)
        file_path = os.path.join(user_dir, file.filename)

        with open(file_path, "wb") as f:
            f.write(await file.read())

        # Index the PDF into the FAISS vector store
        chunks_indexed = index_pdf(user["id"], file_path)

        return {
            "message": "File uploaded and indexed successfully",
            "original_name": file.filename,
            "document_id": file.filename,
            "chunks_indexed": chunks_indexed,
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/docs/list")
def list_docs(user=Depends(get_current_user)):
    user_dir = os.path.join(UPLOAD_DIR, str(user["id"]))
    if not os.path.exists(user_dir):
        return {"documents": []}
        
    files = os.listdir(user_dir)
    documents = []
    for f in files:
        file_path = os.path.join(user_dir, f)
        if os.path.isdir(file_path): continue
        stat = os.stat(file_path)
        documents.append({
            "id": f,
            "name": f,
            "uploaded_at": datetime.fromtimestamp(stat.st_mtime).isoformat(),
        })
    return {"documents": documents}

@app.delete("/docs/{filename}")
def delete_doc(filename: str, user=Depends(get_current_user)):
    user_dir = os.path.join(UPLOAD_DIR, str(user["id"]))
    file_path = os.path.join(user_dir, filename)
    if os.path.exists(file_path):
        os.remove(file_path)
        return {"message": f"Deleted {filename}"}
    raise HTTPException(status_code=404, detail="File not found")

@app.get("/docs/view/{filename}")
async def view_doc(filename: str, user=Depends(get_current_user)):
    user_dir = os.path.join(UPLOAD_DIR, str(user["id"]))
    file_path = os.path.join(user_dir, filename)
    if not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="File not found")
    return FileResponse(file_path, media_type="application/pdf")


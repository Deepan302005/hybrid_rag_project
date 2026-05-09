"""
auth/handler.py
Handles session-based authentication and password hashing.
No JWT is used — sessions are managed via Starlette's SessionMiddleware.
"""

from passlib.context import CryptContext
from fastapi import HTTPException, Request
from sqlalchemy.orm import Session
from ..models.db_models import User

# --- Password Hashing ---
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def hash_password(plain: str) -> str:
    """Hash a plain-text password using bcrypt."""
    return pwd_context.hash(plain)


def verify_password(plain: str, hashed: str) -> bool:
    """Verify a plain-text password against its bcrypt hash."""
    return pwd_context.verify(plain, hashed)


# --- Session Helpers ---

def create_user_session(request: Request, user: User) -> None:
    """Store the authenticated user's ID in the server-side session."""
    request.session["user_id"] = user.id
    request.session["username"] = user.username


def clear_user_session(request: Request) -> None:
    """Destroy the session on logout."""
    request.session.clear()


def get_current_user(request: Request, db: Session) -> User:
    """
    Dependency: reads user_id from session and fetches the User from DB.
    Raises 401 if the session is missing or user no longer exists.
    """
    user_id = request.session.get("user_id")
    if not user_id:
        raise HTTPException(status_code=401, detail="Not authenticated")

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=401, detail="User not found")

    return user


# --- Registration / Login logic ---

def register_user(username: str, password: str, db: Session) -> User:
    """Create a new user. Raises 400 if username already taken."""
    existing = db.query(User).filter(User.username == username).first()
    if existing:
        raise HTTPException(status_code=400, detail="Username already exists")

    user = User(username=username, hashed_password=hash_password(password))
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def authenticate_user(username: str, password: str, db: Session) -> User:
    """Look up user and verify password. Raises 401 on failure."""
    user = db.query(User).filter(User.username == username).first()
    if not user or not verify_password(password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    return user

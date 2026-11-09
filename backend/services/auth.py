import sqlite3
import logging
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional
import bcrypt
import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, EmailStr

try:
    from backend.core.config import get_settings
except ImportError:
    from core.config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()

VALID_ROLES = {"superadmin", "admin", "user"}

security = HTTPBearer(auto_error=False)


def _get_connection() -> sqlite3.Connection:
    Path(settings.audit_db_path).parent.mkdir(parents=True, exist_ok=True)
    con = sqlite3.connect(settings.audit_db_path)
    con.row_factory = sqlite3.Row
    return con


def init_auth_db():
    """Initialize the users SQLite table and seed default superadmin account if empty."""
    con = _get_connection()
    cursor = con.cursor()
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            email TEXT UNIQUE NOT NULL,
            hashed_password TEXT NOT NULL,
            role TEXT NOT NULL DEFAULT 'user',
            created_at TEXT NOT NULL,
            is_active INTEGER DEFAULT 1
        );
    """)
    cursor.execute("CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);")
    con.commit()

    # Seed default superadmin if no users exist
    cursor.execute("SELECT COUNT(*) FROM users")
    count = cursor.fetchone()[0]
    if count == 0:
        default_email = "superadmin@novaretail.internal"
        default_password = "SuperAdmin123!"
        hashed = hash_password(default_password)
        now_iso = datetime.now(timezone.utc).isoformat()
        cursor.execute(
            """INSERT INTO users (email, hashed_password, role, created_at, is_active)
               VALUES (?, ?, 'superadmin', ?, 1)""",
            (default_email, hashed, now_iso),
        )
        con.commit()
        logger.info(
            f"👑 Initialized default Superadmin: {default_email} (password: {default_password})"
        )

    con.close()


def hash_password(password: str) -> str:
    """Hash password using bcrypt."""
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify password against bcrypt hash."""
    try:
        return bcrypt.checkpw(
            plain_password.encode("utf-8"),
            hashed_password.encode("utf-8"),
        )
    except Exception:
        return False


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """Generate signed JWT access token containing subject and role claims."""
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + (
        expires_delta or timedelta(minutes=settings.jwt_access_token_expire_minutes)
    )
    to_encode.update({"exp": expire, "iat": datetime.now(timezone.utc)})
    return jwt.encode(to_encode, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)


def decode_access_token(token: str) -> Optional[dict]:
    """Decode and validate JWT access token."""
    try:
        payload = jwt.decode(
            token,
            settings.jwt_secret_key,
            algorithms=[settings.jwt_algorithm],
        )
        return payload
    except Exception:
        return None


def get_user_by_email(email: str) -> Optional[Dict[str, Any]]:
    """Fetch user by unique email address."""
    con = _get_connection()
    cursor = con.cursor()
    cursor.execute(
        "SELECT id, email, hashed_password, role, created_at, is_active FROM users WHERE email = ?",
        (email.lower().strip(),),
    )
    row = cursor.fetchone()
    con.close()
    if row:
        return dict(row)
    return None


def get_user_by_id(user_id: int) -> Optional[Dict[str, Any]]:
    """Fetch user by primary key ID."""
    con = _get_connection()
    cursor = con.cursor()
    cursor.execute(
        "SELECT id, email, hashed_password, role, created_at, is_active FROM users WHERE id = ?",
        (user_id,),
    )
    row = cursor.fetchone()
    con.close()
    if row:
        return dict(row)
    return None


def create_user(
    email: str,
    password: str,
    role: str = "user",
) -> Dict[str, Any]:
    """Register a new user account with role validation."""
    clean_email = email.lower().strip()
    if role not in VALID_ROLES:
        raise ValueError(f"Invalid role '{role}'. Allowed roles: {VALID_ROLES}")

    existing = get_user_by_email(clean_email)
    if existing:
        raise ValueError(f"User with email '{clean_email}' already exists")

    hashed = hash_password(password)
    now_iso = datetime.now(timezone.utc).isoformat()

    con = _get_connection()
    cursor = con.cursor()
    cursor.execute(
        """INSERT INTO users (email, hashed_password, role, created_at, is_active)
           VALUES (?, ?, ?, ?, 1)""",
        (clean_email, hashed, role, now_iso),
    )
    user_id = cursor.lastrowid
    con.commit()
    con.close()

    return {
        "id": user_id,
        "email": clean_email,
        "role": role,
        "created_at": now_iso,
        "is_active": 1,
    }


def authenticate_user(email: str, password: str) -> Optional[Dict[str, Any]]:
    """Authenticate credentials and return user dict if valid."""
    user = get_user_by_email(email)
    if not user:
        return None
    if not user["is_active"]:
        return None
    if not verify_password(password, user["hashed_password"]):
        return None
    return user


def list_users(limit: int = 100) -> List[Dict[str, Any]]:
    """List registered users (Superadmin only)."""
    con = _get_connection()
    cursor = con.cursor()
    cursor.execute(
        """SELECT id, email, role, created_at, is_active
           FROM users ORDER BY id ASC LIMIT ?""",
        (limit,),
    )
    rows = cursor.fetchall()
    con.close()
    return [dict(r) for r in rows]


def update_user_role(user_id: int, new_role: str) -> Optional[Dict[str, Any]]:
    """Update role for a user (Superadmin only)."""
    if new_role not in VALID_ROLES:
        raise ValueError(f"Invalid role '{new_role}'. Allowed: {VALID_ROLES}")

    con = _get_connection()
    cursor = con.cursor()
    cursor.execute(
        "UPDATE users SET role = ? WHERE id = ?",
        (new_role, user_id),
    )
    con.commit()
    con.close()
    return get_user_by_id(user_id)


# ---------------------------------------------------------------------------
# FastAPI Dependency Injection for RBAC
# ---------------------------------------------------------------------------
class UserContext(BaseModel):
    id: int
    email: str
    role: str
    is_active: bool = True


async def get_current_user_optional(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security),
) -> Optional[UserContext]:
    """Extract and authenticate current user from Bearer token if provided."""
    if not credentials:
        return None
    payload = decode_access_token(credentials.credentials)
    if not payload:
        return None
    user_id = payload.get("sub")
    if not user_id:
        return None
    try:
        user = get_user_by_id(int(user_id))
        if user and user["is_active"]:
            return UserContext(
                id=user["id"],
                email=user["email"],
                role=user["role"],
                is_active=bool(user["is_active"]),
            )
    except Exception:
        pass
    return None


async def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security),
) -> UserContext:
    """Enforce authentication via Bearer JWT token."""
    if not credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please provide a valid Bearer JWT token.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    payload = decode_access_token(credentials.credentials)
    if not payload or not payload.get("sub"):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired JWT token.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    try:
        user = get_user_by_id(int(payload["sub"]))
        if not user or not user["is_active"]:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User account does not exist or is inactive.",
            )
        return UserContext(
            id=user["id"],
            email=user["email"],
            role=user["role"],
            is_active=bool(user["is_active"]),
        )
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Token validation error: {str(exc)}",
        ) from exc


def require_roles(allowed_roles: List[str]):
    """Enforce Role-Based Access Control (RBAC) on route handlers."""
    async def role_checker(current_user: UserContext = Depends(get_current_user)) -> UserContext:
        if current_user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=(
                    f"Access forbidden: requires one of {allowed_roles}. "
                    f"Your current role is '{current_user.role}'."
                ),
            )
        return current_user

    return role_checker

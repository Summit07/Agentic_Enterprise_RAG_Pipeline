import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

try:
    from backend.core.config import get_settings
except ImportError:
    from core.config import get_settings

settings = get_settings()


def _get_connection() -> sqlite3.Connection:
    db_path = Path(settings.audit_db_path)
    db_path.parent.mkdir(parents=True, exist_ok=True)
    return sqlite3.connect(str(db_path))


def init_db() -> None:
    con = _get_connection()
    con.execute(
        """CREATE TABLE IF NOT EXISTS query_audit (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            created_at TEXT NOT NULL,
            question TEXT NOT NULL,
            source_used TEXT NOT NULL,
            trace_json TEXT NOT NULL
        )"""
    )
    # Automatically add observability columns if they don't exist
    cursor = con.cursor()
    cursor.execute("PRAGMA table_info(query_audit)")
    columns = [col[1] for col in cursor.fetchall()]
    if "run_id" not in columns:
        con.execute("ALTER TABLE query_audit ADD COLUMN run_id TEXT")
    if "trace_url" not in columns:
        con.execute("ALTER TABLE query_audit ADD COLUMN trace_url TEXT")
    if "feedback_score" not in columns:
        con.execute("ALTER TABLE query_audit ADD COLUMN feedback_score REAL")
    if "feedback_comment" not in columns:
        con.execute("ALTER TABLE query_audit ADD COLUMN feedback_comment TEXT")
    con.commit()
    con.close()


def write_audit(
    question: str,
    source_used: str,
    trace: list[str],
    run_id: Optional[str] = None,
    trace_url: Optional[str] = None,
) -> None:
    con = _get_connection()
    con.execute(
        "INSERT INTO query_audit(created_at, question, source_used, trace_json, run_id, trace_url) VALUES (?, ?, ?, ?, ?, ?)",
        (datetime.now(timezone.utc).isoformat(), question, source_used, json.dumps(trace), run_id, trace_url),
    )
    con.commit()
    con.close()


def update_audit_feedback(run_id: str, score: float, comment: Optional[str] = None) -> bool:
    con = _get_connection()
    cursor = con.cursor()
    cursor.execute(
        "UPDATE query_audit SET feedback_score = ?, feedback_comment = ? WHERE run_id = ?",
        (score, comment, run_id),
    )
    affected = cursor.rowcount > 0
    con.commit()
    con.close()
    return affected


def get_audit_logs(limit: int = 50) -> List[Dict[str, Any]]:
    con = _get_connection()
    cursor = con.cursor()
    cursor.execute(
        "SELECT id, created_at, question, source_used, trace_json, run_id, trace_url, feedback_score, feedback_comment FROM query_audit ORDER BY id DESC LIMIT ?",
        (limit,),
    )
    rows = cursor.fetchall()
    con.close()

    logs: List[Dict[str, Any]] = []
    for row in rows:
        row_id, created_at, question, source_used, trace_raw, run_id, trace_url, feedback_score, feedback_comment = row
        try:
            trace_data = json.loads(trace_raw) if trace_raw else []
        except Exception:
            trace_data = [trace_raw] if trace_raw else []
        logs.append({
            "id": row_id,
            "created_at": created_at,
            "question": question,
            "source_used": source_used,
            "trace": trace_data,
            "run_id": run_id,
            "trace_url": trace_url,
            "feedback_score": feedback_score,
            "feedback_comment": feedback_comment,
        })
    return logs

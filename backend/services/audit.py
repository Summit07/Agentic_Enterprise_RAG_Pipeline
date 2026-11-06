import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List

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
    con.commit()
    con.close()


def write_audit(question: str, source_used: str, trace: list[str]) -> None:
    con = _get_connection()
    con.execute(
        "INSERT INTO query_audit(created_at, question, source_used, trace_json) VALUES (?, ?, ?, ?)",
        (datetime.now(timezone.utc).isoformat(), question, source_used, json.dumps(trace)),
    )
    con.commit()
    con.close()


def get_audit_logs(limit: int = 50) -> List[Dict[str, Any]]:
    con = _get_connection()
    cursor = con.cursor()
    cursor.execute(
        "SELECT id, created_at, question, source_used, trace_json FROM query_audit ORDER BY id DESC LIMIT ?",
        (limit,),
    )
    rows = cursor.fetchall()
    con.close()

    logs: List[Dict[str, Any]] = []
    for row in rows:
        row_id, created_at, question, source_used, trace_raw = row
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
        })
    return logs


"""
Enterprise IT Support Agentic RAG Copilot - Backend Package
"""
import sys
from pathlib import Path

# Ensure backend and root directories are in sys.path
_CURRENT_DIR = Path(__file__).resolve().parent
_ROOT_DIR = _CURRENT_DIR.parent

for _path in (_ROOT_DIR, _CURRENT_DIR):
    _path_str = str(_path)
    if _path_str not in sys.path:
        sys.path.insert(0, _path_str)


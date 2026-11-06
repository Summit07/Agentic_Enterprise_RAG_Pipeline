try:
    from backend.core.config import get_settings, Settings, BASE_DIR
    from backend.core.logging import configure_logging
except ImportError:
    from core.config import get_settings, Settings, BASE_DIR
    from core.logging import configure_logging

__all__ = ["get_settings", "Settings", "BASE_DIR", "configure_logging"]


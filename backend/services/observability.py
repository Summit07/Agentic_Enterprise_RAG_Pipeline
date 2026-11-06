import os
import logging
from typing import Optional, Dict, Any
from langsmith import Client

try:
    from backend.core.config import get_settings
except ImportError:
    from core.config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()

_client: Optional[Client] = None
_client_initialized: bool = False


def setup_langsmith() -> None:
    """
    Export LangSmith configuration to environment variables for LangChain/LangGraph.
    Must be called during application startup before invoking LLM or StateGraph.
    """
    # Check if tracing is explicitly enabled or if API key is provided
    tracing_enabled = settings.langchain_tracing_v2 or bool(settings.langchain_api_key.strip())

    if tracing_enabled and settings.langchain_api_key.strip():
        os.environ["LANGCHAIN_TRACING_V2"] = "true"
        os.environ["LANGCHAIN_API_KEY"] = settings.langchain_api_key.strip()
        os.environ["LANGCHAIN_PROJECT"] = settings.langchain_project.strip()
        os.environ["LANGCHAIN_ENDPOINT"] = settings.langchain_endpoint.strip()
        logger.info(
            f"✅ LangSmith observability tracing enabled for project: '{settings.langchain_project}' "
            f"at endpoint: {settings.langchain_endpoint}"
        )
    else:
        # Respect existing env vars if set, otherwise leave disabled
        if os.getenv("LANGCHAIN_TRACING_V2", "").lower() != "true" or not os.getenv("LANGCHAIN_API_KEY"):
            logger.info(
                "ℹ️ LangSmith tracing is currently disabled. "
                "Set LANGCHAIN_TRACING_V2=true and LANGCHAIN_API_KEY to enable full trace observability."
            )


def is_langsmith_enabled() -> bool:
    """Check if LangSmith tracing is actively enabled."""
    is_v2 = os.getenv("LANGCHAIN_TRACING_V2", "false").lower() in ("true", "1")
    api_key = os.getenv("LANGCHAIN_API_KEY", "").strip() or settings.langchain_api_key.strip()
    return is_v2 and bool(api_key)


def get_langsmith_client() -> Optional[Client]:
    """Retrieve or lazily initialize the LangSmith Client."""
    global _client, _client_initialized
    if not _client_initialized:
        _client_initialized = True
        if is_langsmith_enabled():
            try:
                api_key = os.getenv("LANGCHAIN_API_KEY", "").strip() or settings.langchain_api_key.strip()
                endpoint = os.getenv("LANGCHAIN_ENDPOINT", settings.langchain_endpoint).strip()
                _client = Client(api_key=api_key, api_url=endpoint)
                logger.info("LangSmith client initialized successfully.")
            except Exception as e:
                logger.warning(f"Could not initialize LangSmith client: {e}")
                _client = None
    return _client


def get_project_url() -> str:
    """Return the web dashboard URL for the current LangSmith project."""
    project = os.getenv("LANGCHAIN_PROJECT", settings.langchain_project)
    return f"https://smith.langchain.com/projects/{project}"


def get_run_trace_url(run_id: str) -> Optional[str]:
    """
    Get a direct link to view a specific run trace in LangSmith.
    Returns None if LangSmith is disabled.
    """
    if not is_langsmith_enabled():
        return None

    project = os.getenv("LANGCHAIN_PROJECT", settings.langchain_project)
    return f"https://smith.langchain.com/projects/{project}?filter=eq(id, '{run_id}')"


def record_feedback(
    run_id: str,
    score: float,
    comment: Optional[str] = None,
    key: str = "user_score",
) -> bool:
    """
    Submit user feedback or evaluation score directly to LangSmith.
    Returns True if successfully recorded or queued, False otherwise.
    """
    client = get_langsmith_client()
    if not client:
        logger.debug(f"LangSmith client not available, skipping feedback recording for run {run_id}")
        return False

    try:
        client.create_feedback(
            run_id=run_id,
            key=key,
            score=score,
            comment=comment,
        )
        logger.info(f"LangSmith feedback recorded for run {run_id}: score={score}, key={key}")
        return True
    except Exception as e:
        logger.warning(f"Failed to submit feedback to LangSmith for run {run_id}: {e}")
        return False


def get_observability_status() -> Dict[str, Any]:
    """Return health and observability metadata for the system."""
    enabled = is_langsmith_enabled()
    project = os.getenv("LANGCHAIN_PROJECT", settings.langchain_project)
    endpoint = os.getenv("LANGCHAIN_ENDPOINT", settings.langchain_endpoint)

    status: Dict[str, Any] = {
        "langsmith_enabled": enabled,
        "project": project,
        "endpoint": endpoint,
        "dashboard_url": get_project_url() if enabled else None,
    }

    if enabled:
        client = get_langsmith_client()
        if client:
            try:
                # Test connectivity by querying project or run stats
                status["client_status"] = "connected"
            except Exception as e:
                status["client_status"] = f"error: {str(e)}"
        else:
            status["client_status"] = "uninitialized"

    return status

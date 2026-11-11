from functools import lru_cache
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parents[2]

class Settings(BaseSettings):
    app_name: str = "Enterprise IT Support Agentic RAG Copilot"
    app_env: str = "development"
    openai_api_key: str = ""
    tavily_api_key: str = ""
    chroma_persist_directory: str = str(BASE_DIR / "data" / "chromadb")
    chroma_collection_name: str = "company-it-kb"
    chroma_host: str = ""
    chroma_port: int = 8000
    embedding_model: str = "text-embedding-3-small"
    openai_model: str = "gpt-4o-mini"
    top_k: int = 4
    max_retries: int = 1
    admin_api_key: str = "change-me"
    audit_db_path: str = str(BASE_DIR / "data" / "audit.db")
    upload_dir: str = str(BASE_DIR / "uploads")
    sample_kb_dir: str = str(BASE_DIR / "data" / "sample_kb")

    # JWT Authentication & RBAC
    jwt_secret_key: str = "enterprise-rag-jwt-secret-key-2026-production-ready"
    jwt_algorithm: str = "HS256"
    jwt_access_token_expire_minutes: int = 1440  # 24 hours

    # Redis Connection & DDoS Rate Limiting
    redis_url: str = "redis://localhost:6379/0"
    rate_limit_auth_rpm: int = 5       # 5 req/min for signup & login
    rate_limit_default_rpm: int = 300  # 300 req/min for other routes

    # LangSmith Observability & Tracing
    langchain_tracing_v2: bool = False
    langchain_api_key: str = ""
    langchain_project: str = "enterprise-it-support-rag"
    langchain_endpoint: str = "https://api.smith.langchain.com"

    model_config = SettingsConfigDict(env_file=str(BASE_DIR / ".env"), extra="ignore")


@lru_cache
def get_settings() -> Settings:
    return Settings()


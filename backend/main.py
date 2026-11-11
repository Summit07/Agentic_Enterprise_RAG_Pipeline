import os
import sys
from contextlib import asynccontextmanager
from pathlib import Path

# Force polling for watchfiles on Linux systems to prevent inotify instance exhaustion (os error 24)
os.environ["WATCHFILES_FORCE_POLLING"] = "true"

# Ensure project root and backend directory are in sys.path
BACKEND_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = BACKEND_DIR.parent

for _p in (PROJECT_ROOT, BACKEND_DIR):
    _p_str = str(_p)
    if _p_str not in sys.path:
        sys.path.insert(0, _p_str)

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates

try:
    from backend.api.routes import router
    from backend.core.config import get_settings, BASE_DIR
    from backend.core.logging import configure_logging
    from backend.core.ratelimit import RateLimitMiddleware
    from backend.rag.vectorstore import seed_sample_kb_if_empty
    from backend.services.audit import init_db
    from backend.services.observability import setup_langsmith
    from backend.services.evaluation import init_eval_db
    from backend.services.auth import init_auth_db
except ImportError:
    from api.routes import router
    from core.config import get_settings, BASE_DIR
    from core.logging import configure_logging
    from core.ratelimit import RateLimitMiddleware
    from rag.vectorstore import seed_sample_kb_if_empty
    from services.audit import init_db
    from services.observability import setup_langsmith
    from services.evaluation import init_eval_db
    from services.auth import init_auth_db

# Initialize logging, database, LangSmith observability, evaluation repository, and auth DB
configure_logging()
settings = get_settings()
init_db()
init_eval_db()
init_auth_db()
setup_langsmith()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialize ChromaDB collection and seed sample enterprise IT docs if empty."""
    seed_sample_kb_if_empty()
    yield


# OpenAPI / Swagger Tags Metadata
tags_metadata = [
    {
        "name": "Authentication & RBAC",
        "description": "JWT-based signup, login, profile inspection, and role-based access control (superadmin, admin, user).",
    },
    {
        "name": "Chat & Agentic RAG",
        "description": "Endpoints to interact with the LangGraph IT Support Agent. Handles private KB retrieval, grading, web search fallback, query rewriting, and RBAC guardrails.",
    },
    {
        "name": "Knowledge Ingestion",
        "description": "Endpoints for uploading, chunking, and indexing enterprise IT documents into ChromaDB vector database.",
    },
    {
        "name": "Audit & Monitoring",
        "description": "Endpoints to inspect user queries, agent decisions, and workflow execution traces.",
    },
    {
        "name": "RAGAS Evaluation",
        "description": "Automated evaluation benchmarks using RAGAS (Faithfulness, Answer Relevancy, Context Precision, Context Recall) integrated with LangSmith.",
    },
    {
        "name": "System & Health",
        "description": "Operational health check and service status endpoints.",
    },
]

# Create FastAPI application
app = FastAPI(
    title=settings.app_name,
    description="""
# Enterprise IT Support Agentic RAG Copilot API 🚀

An autonomous, self-reflective enterprise IT support agent built with **FastAPI**, **LangGraph**, **ChromaDB**, and **OpenAI**.

---

### Core Architecture & Workflow
1. **Intelligent Router**: Directs greetings/chitchat to direct LLM response, and IT inquiries to the private Knowledge Base.
2. **Private Knowledge Base Retrieval**: Retrieves high-relevance chunks from ChromaDB.
3. **Self-Reflective Evidence Grading**: LLM grader assesses whether private KB chunks are sufficient.
4. **Web Search Fallback**: Automatically invokes Tavily search if internal knowledge is insufficient.
5. **Adaptive Query Rewriting**: Rewrites queries with technical keywords and retries retrieval up to max retries.
6. **Audit Trail**: Every request, routing decision, and execution trace is recorded in SQLite.
    """,
    version="1.0.0",
    lifespan=lifespan,
    openapi_tags=tags_metadata,
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
    contact={
        "name": "Enterprise IT Support Engineering",
    },
    license_info={
        "name": "Apache 2.0",
        "url": "https://www.apache.org/licenses/LICENSE-2.0.html",
    },
)

# Router-level DDoS Rate Limiting Middleware (5 req/min auth, 300 req/min general)
app.add_middleware(RateLimitMiddleware)

# Enable CORS for Next.js frontend (Must be outermost middleware so that all responses receive CORS headers)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:8080",
        "http://127.0.0.1:8080",
    ],
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register API router
app.include_router(router)

# Mount static files and templates if present
static_dir = BASE_DIR / "static"
if static_dir.exists():
    app.mount("/static", StaticFiles(directory=str(static_dir)), name="static")

# templates_dir = BASE_DIR / "templates"
# if templates_dir.exists():
#     templates = Jinja2Templates(directory=str(templates_dir))

#     @app.get("/", response_class=HTMLResponse, include_in_schema=False)
#     def home(request: Request):
#         return templates.TemplateResponse(
#             "index.html",
#             {"request": request, "app_name": settings.app_name},
#         )
# else:
    @app.get("/", include_in_schema=False)
    def root_redirect():
        return RedirectResponse(url="/docs")


if __name__ == "__main__":
    import os
    import uvicorn

    # Support running from either repo root or from inside backend/
    if os.path.basename(os.getcwd()) == "backend":
        target = "main:app"
        reload_dir = str(Path(".").resolve())
    else:
        target = "backend.main:app"
        reload_dir = str(BACKEND_DIR)

    uvicorn.run(
        target,
        host="127.0.0.1",
        port=8080,
        reload=True,
        reload_dirs=[reload_dir],
    )


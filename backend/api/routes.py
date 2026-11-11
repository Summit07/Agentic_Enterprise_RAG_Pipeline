import logging
from pathlib import Path
from typing import List, Optional, Dict, Any
from fastapi import APIRouter, UploadFile, File, Form, HTTPException, Header, Query, Depends, status

try:
    from backend.core.config import get_settings
    from backend.rag.workflow import ask
    from backend.rag.vectorstore import add_documents
    from backend.services.ingestion import load_file, chunk_documents, SUPPORTED
    from backend.services.audit import write_audit, get_audit_logs, update_audit_feedback
    from backend.services.observability import (
        is_langsmith_enabled,
        get_project_url,
        record_feedback,
        get_observability_status,
    )
    from backend.services.evaluation import (
        get_benchmark_dataset,
        run_benchmark_evaluation,
        get_evaluation_history,
        get_evaluation_run_details,
    )
    from backend.services.auth import (
        create_user,
        authenticate_user,
        create_access_token,
        list_users,
        update_user_role,
        get_current_user,
        get_current_user_optional,
        require_roles,
        UserContext,
    )
    from backend.api.schemas import (
        ChatRequest,
        ChatResponse,
        CitationItem,
        IngestResponse,
        SupportedFormatsResponse,
        HealthResponse,
        AuditLogResponse,
        AuditLogEntry,
        ErrorResponse,
        FeedbackRequest,
        FeedbackResponse,
        ObservabilityStatusResponse,
        BenchmarkTestCase,
        EvalRunResponse,
        EvalHistoryResponse,
        EvalHistoryItem,
        TriggerEvalRequest,
        SignupRequest,
        LoginRequest,
        TokenResponse,
        UserResponse,
        UserListResponse,
        UserRoleUpdateRequest,
    )
except ImportError:
    from core.config import get_settings
    from rag.workflow import ask
    from rag.vectorstore import add_documents
    from services.ingestion import load_file, chunk_documents, SUPPORTED
    from services.audit import write_audit, get_audit_logs, update_audit_feedback
    from services.observability import (
        is_langsmith_enabled,
        get_project_url,
        record_feedback,
        get_observability_status,
    )
    from services.evaluation import (
        get_benchmark_dataset,
        run_benchmark_evaluation,
        get_evaluation_history,
        get_evaluation_run_details,
    )
    from services.auth import (
        create_user,
        authenticate_user,
        create_access_token,
        list_users,
        update_user_role,
        get_current_user,
        get_current_user_optional,
        require_roles,
        UserContext,
    )
    from api.schemas import (
        ChatRequest,
        ChatResponse,
        CitationItem,
        IngestResponse,
        SupportedFormatsResponse,
        HealthResponse,
        AuditLogResponse,
        AuditLogEntry,
        ErrorResponse,
        FeedbackRequest,
        FeedbackResponse,
        ObservabilityStatusResponse,
        BenchmarkTestCase,
        EvalRunResponse,
        EvalHistoryResponse,
        EvalHistoryItem,
        TriggerEvalRequest,
        SignupRequest,
        LoginRequest,
        TokenResponse,
        UserResponse,
        UserListResponse,
        UserRoleUpdateRequest,
    )

logger = logging.getLogger(__name__)
settings = get_settings()

router = APIRouter(prefix="/api")


def verify_admin_or_superadmin(
    current_user: Optional[UserContext],
    x_admin_key: str,
    action_description: str,
) -> str:
    """Helper to verify administrative authorization via JWT role or X-Admin-Key."""
    if current_user and current_user.role in {"admin", "superadmin"}:
        return current_user.role
    if x_admin_key and x_admin_key == settings.admin_api_key:
        return "admin_key"
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail=(
            f"Access forbidden: Admin or Superadmin role clearance (or valid X-Admin-Key) "
            f"is required to {action_description}."
        ),
    )


# ---------------------------------------------------------------------------
# Authentication & Role-Based Access Control (RBAC)
# ---------------------------------------------------------------------------
@router.post(
    "/auth/signup",
    response_model=UserResponse,
    summary="User Registration",
    description="Register a new employee account with email, password, and assigned role (defaults to 'user').",
    tags=["Authentication & RBAC"],
)
def signup(payload: SignupRequest):
    try:
        user = create_user(
            email=payload.email,
            password=payload.password,
            role=payload.role or "user",
        )
        return UserResponse(**user)
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve)) from ve
    except Exception as exc:
        logger.exception("Error during user signup")
        raise HTTPException(status_code=500, detail=f"Registration failed: {str(exc)}") from exc


@router.post(
    "/auth/login",
    response_model=TokenResponse,
    summary="User Login",
    description="Authenticate with corporate email and password to receive a signed JWT access token.",
    tags=["Authentication & RBAC"],
)
def login(payload: LoginRequest):
    user = authenticate_user(payload.email, payload.password)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid corporate email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    access_token = create_access_token({
        "sub": str(user["id"]),
        "email": user["email"],
        "role": user["role"],
    })

    return TokenResponse(
        access_token=access_token,
        token_type="bearer",
        role=user["role"],
        email=user["email"],
        user_id=user["id"],
    )


@router.get(
    "/auth/me",
    response_model=UserResponse,
    summary="Get Current User Profile",
    description="Retrieve profile details and role clearance of the currently authenticated user.",
    tags=["Authentication & RBAC"],
)
def get_me(current_user: UserContext = Depends(get_current_user)):
    return UserResponse(
        id=current_user.id,
        email=current_user.email,
        role=current_user.role,
        created_at="",
        is_active=current_user.is_active,
    )


@router.get(
    "/auth/users",
    response_model=UserListResponse,
    summary="List Registered Users (Superadmin Only)",
    description="Retrieve all registered users and their current role clearances. Requires Superadmin role.",
    tags=["Authentication & RBAC"],
)
def get_users(
    limit: int = Query(default=100, ge=1, le=500),
    current_user: UserContext = Depends(require_roles(["superadmin"])),
):
    users = list_users(limit=limit)
    items = [UserResponse(**u) for u in users]
    return UserListResponse(total=len(items), users=items)


@router.put(
    "/auth/users/{user_id}/role",
    response_model=UserResponse,
    summary="Update User Role Clearance (Superadmin Only)",
    description="Promote or demote a user's role clearance level (superadmin, admin, user). Requires Superadmin role.",
    tags=["Authentication & RBAC"],
)
def update_role(
    user_id: int,
    payload: UserRoleUpdateRequest,
    current_user: UserContext = Depends(require_roles(["superadmin"])),
):
    try:
        updated = update_user_role(user_id, payload.role)
        if not updated:
            raise HTTPException(status_code=404, detail=f"User #{user_id} not found.")
        return UserResponse(**updated)
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve)) from ve


# ---------------------------------------------------------------------------
# System Health & Observability Status
# ---------------------------------------------------------------------------
@router.get(
    "/health",
    response_model=HealthResponse,
    summary="Health Check",
    description="Check the operational status of the Enterprise IT Support Copilot service and LangSmith observability.",
    tags=["System & Health"],
)
def health():
    enabled = is_langsmith_enabled()
    return {
        "status": "ok",
        "service": settings.app_name,
        "environment": settings.app_env,
        "version": "1.0.0",
        "langsmith_enabled": enabled,
        "langsmith_project": settings.langchain_project if enabled else None,
        "langsmith_url": get_project_url() if enabled else None,
    }


# ---------------------------------------------------------------------------
# Chat & Agentic RAG Endpoint (Protected with RBAC Retrieval Guardrails)
# ---------------------------------------------------------------------------
@router.post(
    "/chat",
    response_model=ChatResponse,
    summary="Chat with Agentic RAG Copilot",
    description=(
        "Submit an IT support question. The agent uses LangGraph to route between private knowledge base "
        "and direct answer, grades retrieved evidence, falls back to web search when necessary, "
        "rewrites queries when evidence is insufficient, and enforces RBAC so unauthorized queries are blocked."
    ),
    responses={
        500: {"model": ErrorResponse, "description": "Internal server or LLM processing failure"},
    },
    tags=["Chat & Agentic RAG"],
)
def chat(
    payload: ChatRequest,
    current_user: Optional[UserContext] = Depends(get_current_user_optional),
):
    try:
        user_role = current_user.role if current_user else "user"
        result = ask(payload.question, user_role=user_role)
        trace_data = result.get("trace", [])
        source_used = result.get("source_used", "unknown")
        run_id = result.get("run_id")
        trace_url = result.get("trace_url")

        write_audit(
            question=payload.question,
            source_used=source_used,
            trace=trace_data,
            run_id=run_id,
            trace_url=trace_url,
        )

        raw_citations = result.get("citations", [])
        citations = [
            CitationItem(
                title=c.get("title", "Document"),
                url=c.get("url", ""),
                type=c.get("type", "private_kb"),
            )
            for c in raw_citations
        ]

        return ChatResponse(
            answer=result.get("answer", ""),
            source_used=source_used,
            trace=trace_data,
            citations=citations,
            rewritten_query=result.get("current_query", payload.question),
            run_id=run_id,
            trace_url=trace_url,
        )

    except RuntimeError as rexc:
        logger.error(f"Configuration or runtime error during chat: {rexc}")
        raise HTTPException(status_code=500, detail=str(rexc)) from rexc
    except Exception as exc:
        logger.exception("Unexpected error occurred while running agent workflow")
        raise HTTPException(status_code=500, detail=str(exc)) from exc


# ---------------------------------------------------------------------------
# Knowledge Ingestion (Admin & Superadmin Protected)
# ---------------------------------------------------------------------------
@router.post(
    "/ingest",
    response_model=IngestResponse,
    summary="Ingest Document into Knowledge Base (Admin/Superadmin)",
    description=(
        "Upload a support document (PDF, TXT, Markdown, or DOCX). The file will be parsed, "
        "split into overlapping text chunks, converted into vector embeddings, and stored in ChromaDB. "
        "Requires Admin/Superadmin JWT role or valid X-Admin-Key."
    ),
    responses={
        400: {"model": ErrorResponse, "description": "Unsupported file format"},
        403: {"model": ErrorResponse, "description": "Forbidden - requires Admin/Superadmin clearance"},
        500: {"model": ErrorResponse, "description": "Document parsing or indexing failure"},
    },
    tags=["Knowledge Ingestion"],
)
async def ingest(
    file: UploadFile = File(..., description="Document file to upload and index into the private KB"),
    min_role: str = Form(default="user", description="Minimum role clearance required to access this document (user, admin, superadmin)"),
    x_admin_key: str = Header(
        default="",
        alias="X-Admin-Key",
        description="Admin API key required to authorize document ingestion if not signed in as Admin",
    ),
    current_user: Optional[UserContext] = Depends(get_current_user_optional),
):
    verify_admin_or_superadmin(current_user, x_admin_key, "ingest enterprise documentation")

    filename = file.filename or "uploaded_document"
    suffix = Path(filename).suffix.lower()
    if suffix not in SUPPORTED:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '{suffix}'. Supported formats: {', '.join(sorted(SUPPORTED))}",
        )

    try:
        upload_dir = Path(settings.upload_dir)
        upload_dir.mkdir(parents=True, exist_ok=True)
        dest = upload_dir / Path(filename).name

        content = await file.read()
        dest.write_bytes(content)

        docs = load_file(dest)
        chunks = chunk_documents(docs)
        ids = add_documents(chunks, min_role=min_role)

        return IngestResponse(
            message=f"Document indexed successfully with role clearance '{min_role}'",
            file=dest.name,
            chunks=len(chunks),
            ids_created=len(ids),
        )
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception(f"Failed to ingest file '{filename}'")
        raise HTTPException(status_code=500, detail=f"Ingestion failed: {str(exc)}") from exc


@router.get(
    "/ingest/supported-formats",
    response_model=SupportedFormatsResponse,
    summary="List Supported Document Formats",
    description="Returns the list of document file extensions accepted by the ingestion endpoint.",
    tags=["Knowledge Ingestion"],
)
def supported_formats():
    return SupportedFormatsResponse(supported_formats=sorted(list(SUPPORTED)))


# ---------------------------------------------------------------------------
# Audit Logs & Feedback (Admin & Superadmin Protected)
# ---------------------------------------------------------------------------
@router.get(
    "/audit",
    response_model=AuditLogResponse,
    summary="Get Query Audit Trail (Admin/Superadmin)",
    description="Retrieve recent query execution records including timestamps, user queries, routing sources, and reasoning traces.",
    tags=["Audit & Monitoring"],
)
def audit_logs(
    limit: int = Query(
        default=50,
        ge=1,
        le=500,
        description="Maximum number of audit records to retrieve (default: 50, max: 500)",
    ),
    x_admin_key: str = Header(default="", alias="X-Admin-Key"),
    current_user: Optional[UserContext] = Depends(get_current_user_optional),
):
    verify_admin_or_superadmin(current_user, x_admin_key, "access audit logs")

    try:
        records = get_audit_logs(limit=limit)
        entries = [
            AuditLogEntry(
                id=r["id"],
                created_at=r["created_at"],
                question=r["question"],
                source_used=r["source_used"],
                trace=r.get("trace", []),
                run_id=r.get("run_id"),
                trace_url=r.get("trace_url"),
                feedback_score=r.get("feedback_score"),
                feedback_comment=r.get("feedback_comment"),
            )
            for r in records
        ]
        return AuditLogResponse(total=len(entries), logs=entries)
    except Exception as exc:
        logger.exception("Failed to retrieve audit records")
        raise HTTPException(status_code=500, detail=f"Failed to fetch audit logs: {str(exc)}") from exc


@router.post(
    "/feedback",
    response_model=FeedbackResponse,
    summary="Submit User Feedback / Evaluation",
    description="Submit user evaluation (thumbs up/down) and qualitative feedback for a LangSmith run trace and local audit log.",
    tags=["Audit & Monitoring"],
)
def submit_feedback(payload: FeedbackRequest):
    ls_success = False
    audit_success = False

    try:
        ls_success = record_feedback(
            run_id=payload.run_id,
            score=payload.score,
            comment=payload.comment,
            key=payload.key,
        )
    except Exception as e:
        logger.warning(f"Could not record feedback to LangSmith for run {payload.run_id}: {e}")

    try:
        audit_success = update_audit_feedback(
            run_id=payload.run_id,
            score=payload.score,
            comment=payload.comment,
        )
    except Exception as e:
        logger.warning(f"Could not update audit database feedback for run {payload.run_id}: {e}")

    return FeedbackResponse(
        status="ok",
        run_id=payload.run_id,
        recorded_in_langsmith=ls_success,
        recorded_in_audit_db=audit_success,
    )


@router.get(
    "/observability/status",
    response_model=ObservabilityStatusResponse,
    summary="Get Observability / LangSmith Status",
    description="Retrieve connection status, active project details, and dashboard URLs for LangSmith tracing.",
    tags=["Audit & Monitoring"],
)
def observability_status():
    return get_observability_status()


# ---------------------------------------------------------------------------
# RAGAS Evaluation Endpoints (Admin & Superadmin Protected)
# ---------------------------------------------------------------------------
@router.get(
    "/eval/benchmark",
    response_model=List[BenchmarkTestCase],
    summary="List Golden Benchmark Test Cases",
    description="Retrieve curated golden benchmark questions, ground truths, and categories for RAGAS evaluation.",
    tags=["RAGAS Evaluation"],
)
def eval_benchmark_cases(
    x_admin_key: str = Header(default="", alias="X-Admin-Key"),
    current_user: Optional[UserContext] = Depends(get_current_user_optional),
):
    return get_benchmark_dataset()


@router.post(
    "/eval/run",
    response_model=EvalRunResponse,
    summary="Run RAGAS Evaluation Benchmark (Admin/Superadmin)",
    description=(
        "Execute the Agentic RAG pipeline across the Golden Benchmark suite, compute RAGAS metrics "
        "(Faithfulness, Answer Relevancy, Context Precision, Context Recall), and stream evaluator traces and feedback to LangSmith."
    ),
    responses={
        403: {"model": ErrorResponse, "description": "Forbidden - requires Admin/Superadmin clearance"},
        500: {"model": ErrorResponse, "description": "Evaluation execution failure"},
    },
    tags=["RAGAS Evaluation"],
)
def run_evaluation(
    payload: Optional[TriggerEvalRequest] = None,
    x_admin_key: str = Header(default="", alias="X-Admin-Key"),
    current_user: Optional[UserContext] = Depends(get_current_user_optional),
):
    verify_admin_or_superadmin(current_user, x_admin_key, "execute RAGAS evaluations")

    try:
        test_case_ids = payload.test_case_ids if payload else None
        experiment_name = payload.experiment_name if payload else None
        result = run_benchmark_evaluation(
            selected_ids=test_case_ids,
            experiment_name=experiment_name,
        )
        return result
    except Exception as exc:
        logger.exception("Failed to run RAGAS benchmark evaluation")
        raise HTTPException(status_code=500, detail=f"RAGAS evaluation failed: {str(exc)}") from exc


@router.get(
    "/eval/history",
    response_model=EvalHistoryResponse,
    summary="Get RAGAS Evaluation History (Admin/Superadmin)",
    description="Retrieve historical RAGAS benchmark runs, aggregate scores, token counts, and costs.",
    tags=["RAGAS Evaluation"],
)
def eval_history(
    limit: int = Query(default=20, ge=1, le=100, description="Maximum number of historical runs to retrieve"),
    x_admin_key: str = Header(default="", alias="X-Admin-Key"),
    current_user: Optional[UserContext] = Depends(get_current_user_optional),
):
    verify_admin_or_superadmin(current_user, x_admin_key, "view evaluation history")

    try:
        history = get_evaluation_history(limit=limit)
        items = [EvalHistoryItem(**h) for h in history]
        return EvalHistoryResponse(total=len(items), runs=items)
    except Exception as exc:
        logger.exception("Failed to retrieve evaluation history")
        raise HTTPException(status_code=500, detail=f"Failed to fetch evaluation history: {str(exc)}") from exc


@router.get(
    "/eval/history/{run_id}",
    response_model=EvalRunResponse,
    summary="Get Evaluation Run Details (Admin/Superadmin)",
    description="Retrieve detailed breakdown and individual question scores for a specific RAGAS evaluation run.",
    responses={
        403: {"model": ErrorResponse, "description": "Forbidden - requires Admin/Superadmin clearance"},
        404: {"model": ErrorResponse, "description": "Evaluation run not found"},
    },
    tags=["RAGAS Evaluation"],
)
def eval_run_details(
    run_id: int,
    x_admin_key: str = Header(default="", alias="X-Admin-Key"),
    current_user: Optional[UserContext] = Depends(get_current_user_optional),
):
    verify_admin_or_superadmin(current_user, x_admin_key, "view evaluation run breakdown")

    details = get_evaluation_run_details(run_id)
    if not details:
        raise HTTPException(status_code=404, detail=f"Evaluation run #{run_id} not found")
    return details

import logging
from pathlib import Path
from typing import List, Optional, Dict, Any
from fastapi import APIRouter, UploadFile, File, HTTPException, Header, Query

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
    )

logger = logging.getLogger(__name__)
settings = get_settings()

router = APIRouter(prefix="/api")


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


@router.post(
    "/chat",
    response_model=ChatResponse,
    summary="Chat with Agentic RAG Copilot",
    description=(
        "Submit an IT support question. The agent uses LangGraph to route between private knowledge base "
        "and direct answer, grades retrieved evidence, falls back to web search when necessary, "
        "rewrites queries when evidence is insufficient, and returns a verified answer with execution trace."
    ),
    responses={
        500: {"model": ErrorResponse, "description": "Internal server or LLM processing failure"},
    },
    tags=["Chat & Agentic RAG"],
)
def chat(payload: ChatRequest):
    try:
        result = ask(payload.question)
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


@router.post(
    "/ingest",
    response_model=IngestResponse,
    summary="Ingest Document into Knowledge Base",
    description=(
        "Upload a support document (PDF, TXT, Markdown, or DOCX). The file will be parsed, "
        "split into overlapping text chunks, converted into vector embeddings, and stored in Pinecone. "
        "Requires the admin API key passed in the 'X-Admin-Key' header."
    ),
    responses={
        400: {"model": ErrorResponse, "description": "Unsupported file format"},
        401: {"model": ErrorResponse, "description": "Unauthorized - invalid admin key"},
        500: {"model": ErrorResponse, "description": "Document parsing or indexing failure"},
    },
    tags=["Knowledge Ingestion"],
)
async def ingest(
    file: UploadFile = File(..., description="Document file to upload and index into the private KB"),
    x_admin_key: str = Header(
        default="",
        alias="X-Admin-Key",
        description="Admin API key required to authorize document ingestion",
    ),
):
    if x_admin_key != settings.admin_api_key:
        raise HTTPException(status_code=401, detail="Invalid admin key")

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
        ids = add_documents(chunks)

        return IngestResponse(
            message="Document indexed successfully",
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


@router.get(
    "/audit",
    response_model=AuditLogResponse,
    summary="Get Query Audit Trail",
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
):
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
    try:
        recorded_ls = record_feedback(
            run_id=payload.run_id,
            score=payload.score,
            comment=payload.comment,
            key=payload.key,
        )
        recorded_db = update_audit_feedback(
            run_id=payload.run_id,
            score=payload.score,
            comment=payload.comment,
        )
        return FeedbackResponse(
            status="ok",
            run_id=payload.run_id,
            recorded_in_langsmith=recorded_ls,
            recorded_in_audit_db=recorded_db,
        )
    except Exception as exc:
        logger.exception("Error recording user feedback")
        raise HTTPException(status_code=500, detail=f"Failed to submit feedback: {str(exc)}") from exc


@router.get(
    "/observability/status",
    response_model=ObservabilityStatusResponse,
    summary="LangSmith Observability Status",
    description="Inspect LangSmith connection status, active project, and dashboard link.",
    tags=["Audit & Monitoring"],
)
def observability_status():
    return get_observability_status()


# ---------------------------------------------------------------------------
# RAGAS Automated Evaluation Endpoints
# ---------------------------------------------------------------------------
@router.get(
    "/eval/benchmark",
    response_model=List[BenchmarkTestCase],
    summary="List Golden Benchmark Test Cases",
    description="Retrieve curated golden benchmark questions, ground truths, and categories for RAGAS evaluation.",
    tags=["RAGAS Evaluation"],
)
def eval_benchmark_cases():
    return get_benchmark_dataset()


@router.post(
    "/eval/run",
    response_model=EvalRunResponse,
    summary="Run RAGAS Evaluation Benchmark",
    description=(
        "Execute the Agentic RAG pipeline across the Golden Benchmark suite, compute RAGAS metrics "
        "(Faithfulness, Answer Relevancy, Context Precision, Context Recall), and stream evaluator traces and feedback to LangSmith."
    ),
    responses={
        500: {"model": ErrorResponse, "description": "Evaluation execution failure"},
    },
    tags=["RAGAS Evaluation"],
)
def run_evaluation(payload: Optional[TriggerEvalRequest] = None):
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
    summary="Get RAGAS Evaluation History",
    description="Retrieve historical RAGAS benchmark runs, aggregate scores, token counts, and costs.",
    tags=["RAGAS Evaluation"],
)
def eval_history(
    limit: int = Query(default=20, ge=1, le=100, description="Maximum number of historical runs to retrieve"),
):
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
    summary="Get Evaluation Run Details",
    description="Retrieve detailed breakdown and individual question scores for a specific RAGAS evaluation run.",
    responses={
        404: {"model": ErrorResponse, "description": "Evaluation run not found"},
    },
    tags=["RAGAS Evaluation"],
)
def eval_run_details(run_id: int):
    details = get_evaluation_run_details(run_id)
    if not details:
        raise HTTPException(status_code=404, detail=f"Evaluation run #{run_id} not found")
    return details



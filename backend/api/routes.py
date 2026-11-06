import logging
from pathlib import Path
from fastapi import APIRouter, UploadFile, File, HTTPException, Header, Query

try:
    from backend.core.config import get_settings
    from backend.rag.workflow import ask
    from backend.rag.vectorstore import add_documents
    from backend.services.ingestion import load_file, chunk_documents, SUPPORTED
    from backend.services.audit import write_audit, get_audit_logs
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
    )
except ImportError:
    from core.config import get_settings
    from rag.workflow import ask
    from rag.vectorstore import add_documents
    from services.ingestion import load_file, chunk_documents, SUPPORTED
    from services.audit import write_audit, get_audit_logs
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
    )

logger = logging.getLogger(__name__)
settings = get_settings()

router = APIRouter(prefix="/api")


@router.get(
    "/health",
    response_model=HealthResponse,
    summary="Health Check",
    description="Check the operational status of the Enterprise IT Support Copilot service.",
    tags=["System & Health"],
)
def health():
    return {
        "status": "ok",
        "service": settings.app_name,
        "environment": settings.app_env,
        "version": "1.0.0",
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
        write_audit(payload.question, source_used, trace_data)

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
            )
            for r in records
        ]
        return AuditLogResponse(total=len(entries), logs=entries)
    except Exception as exc:
        logger.exception("Failed to retrieve audit records")
        raise HTTPException(status_code=500, detail=f"Failed to fetch audit logs: {str(exc)}") from exc


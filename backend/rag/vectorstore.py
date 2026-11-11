import logging
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional
import chromadb
from chromadb.config import Settings as ChromaSettings
from langchain_openai import OpenAIEmbeddings
from langchain_chroma import Chroma
from langsmith import traceable

try:
    from backend.core.config import BASE_DIR, get_settings
    from backend.services.ingestion import SUPPORTED, chunk_documents, load_file
except ImportError:
    from core.config import BASE_DIR, get_settings
    from services.ingestion import SUPPORTED, chunk_documents, load_file

logger = logging.getLogger(__name__)
settings = get_settings()

_embeddings = None
_chroma_client = None
_vectorstore = None

EMBEDDING_DIMENSIONS = {
    "text-embedding-3-small": 1536,
    "text-embedding-3-large": 3072,
    "text-embedding-ada-002": 1536,
    "all-minilm-l6-v2": 384,
}


def get_embedding_dimension(model_name: str | None = None) -> int:
    """Resolve the vector dimension for the configured embedding model."""
    name = (model_name or settings.embedding_model or "").strip()
    if not name:
        raise RuntimeError("Embedding model is not configured")

    normalized = name.lower()
    if normalized in EMBEDDING_DIMENSIONS:
        return EMBEDDING_DIMENSIONS[normalized]
    if "text-embedding-3-small" in normalized:
        return 1536
    if "text-embedding-3-large" in normalized:
        return 3072
    if "text-embedding-ada-002" in normalized:
        return 1536
    if "all-minilm" in normalized:
        return 384

    raise ValueError(
        f"Unsupported embedding model '{model_name or settings.embedding_model}' for ChromaDB. "
        "Add the matching dimension to EMBEDDING_DIMENSIONS."
    )


def get_embeddings():
    """Return a singleton OpenAIEmbeddings instance."""
    global _embeddings
    if _embeddings is None:
        if not settings.openai_api_key:
            raise RuntimeError("OPENAI_API_KEY is missing")
        _embeddings = OpenAIEmbeddings(
            model=settings.embedding_model,
            api_key=settings.openai_api_key,
        )
    return _embeddings


def get_chroma_persist_path() -> Path:
    """Resolve the local ChromaDB persistence path cleanly relative to project root."""
    persist_path = Path(settings.chroma_persist_directory)
    if not persist_path.is_absolute():
        persist_path = BASE_DIR / persist_path
    return persist_path


def get_chroma_client():
    """Return a singleton ChromaDB client (local PersistentClient or remote HttpClient)."""
    global _chroma_client
    if _chroma_client is None:
        chroma_settings = ChromaSettings(anonymized_telemetry=False)
        if settings.chroma_host:
            _chroma_client = chromadb.HttpClient(
                host=settings.chroma_host,
                port=settings.chroma_port,
                settings=chroma_settings,
            )
        else:
            persist_path = get_chroma_persist_path()
            persist_path.mkdir(parents=True, exist_ok=True)
            _chroma_client = chromadb.PersistentClient(
                path=str(persist_path),
                settings=chroma_settings,
            )
    return _chroma_client


def ensure_collection():
    """Ensure the configured ChromaDB collection exists with matching dimension metadata."""
    client = get_chroma_client()
    desired_dimension = get_embedding_dimension()
    collection_name = settings.chroma_collection_name

    existing_names = [col.name for col in client.list_collections()]
    if collection_name in existing_names:
        existing_col = client.get_collection(name=collection_name)
        meta = existing_col.metadata or {}
        current_dimension = meta.get("embedding_dimension")
        if current_dimension is not None and int(current_dimension) != desired_dimension:
            logger.warning(
                f"ChromaDB collection '{collection_name}' dimension mismatch "
                f"({current_dimension} != {desired_dimension}); recreating collection."
            )
            client.delete_collection(name=collection_name)

    return client.get_or_create_collection(
        name=collection_name,
        metadata={
            "hnsw:space": "cosine",
            "embedding_dimension": desired_dimension,
        },
    )


def get_vectorstore() -> Chroma:
    """Return a singleton LangChain Chroma vector store backed by the persistent collection."""
    global _vectorstore
    if _vectorstore is None:
        ensure_collection()
        _vectorstore = Chroma(
            client=get_chroma_client(),
            collection_name=settings.chroma_collection_name,
            embedding_function=get_embeddings(),
            collection_metadata={
                "hnsw:space": "cosine",
                "embedding_dimension": get_embedding_dimension(),
            },
        )
    return _vectorstore


def reset_vectorstore_cache() -> None:
    """Reset cached vectorstore/client instances (primarily for testing)."""
    global _vectorstore, _chroma_client, _embeddings
    _vectorstore = None
    _chroma_client = None
    _embeddings = None


ROLE_HIERARCHY = {
    "user": {"user"},
    "admin": {"user", "admin"},
    "superadmin": {"user", "admin", "superadmin"},
}


def is_chunk_authorized(chunk, user_role: str = "user") -> bool:
    """Verify if retrieved chunk is permitted for the given user role under RBAC."""
    chunk_role = str(getattr(chunk, "metadata", {}).get("min_role", "user")).lower()
    allowed = ROLE_HIERARCHY.get(user_role.lower(), {"user"})
    return chunk_role in allowed


def _sanitize_metadata(metadata: Optional[Dict[str, Any]], min_role: str) -> Dict[str, Any]:
    """Normalize chunk metadata to ChromaDB-supported scalar types (str, int, float, bool)."""
    sanitized: Dict[str, Any] = {}
    if metadata:
        for key, value in metadata.items():
            if value is None:
                continue
            if isinstance(value, (str, int, float, bool)):
                sanitized[key] = value
            else:
                sanitized[key] = str(value)
    sanitized["min_role"] = min_role.lower()
    return sanitized


def get_retriever(k: Optional[int] = None):
    """Return a LangChain retriever backed by ChromaDB."""
    search_k = k or settings.top_k
    return get_vectorstore().as_retriever(search_kwargs={"k": search_k})


@traceable(name="chroma_add_documents", run_type="retriever")
def add_documents(chunks: Iterable[Any], min_role: str = "user") -> List[str]:
    """Sanitize metadata, tag role clearance, and persist document chunks into ChromaDB."""
    store = get_vectorstore()
    chunk_list = list(chunks)
    for chunk in chunk_list:
        raw_meta = getattr(chunk, "metadata", None)
        chunk.metadata = _sanitize_metadata(raw_meta, min_role=min_role)
    return store.add_documents(chunk_list)


def get_collection_count() -> int:
    """Return the number of indexed vector chunks in the active ChromaDB collection."""
    return ensure_collection().count()


def seed_sample_kb_if_empty() -> int:
    """Seed sample enterprise IT KB files into ChromaDB on initial startup when empty."""
    api_key = (settings.openai_api_key or "").strip()
    if not api_key or api_key.startswith("your_"):
        logger.info("Skipping sample KB auto-seed because OPENAI_API_KEY is not configured.")
        return 0

    try:
        collection = ensure_collection()
        if collection.count() > 0:
            return 0

        sample_dir = Path(settings.sample_kb_dir)
        if not sample_dir.exists():
            return 0

        total_chunks = 0
        for path in sorted(sample_dir.iterdir()):
            if path.is_file() and path.suffix.lower() in SUPPORTED:
                docs = load_file(path)
                chunks = chunk_documents(docs)
                if chunks:
                    ids = add_documents(chunks, min_role="user")
                    total_chunks += len(ids)

        if total_chunks > 0:
            logger.info(
                f"✅ Seeded {total_chunks} sample KB chunks into ChromaDB collection '{settings.chroma_collection_name}'."
            )
        return total_chunks
    except Exception as exc:
        logger.warning(f"⚠️ Could not auto-seed sample KB into ChromaDB: {exc}")
        return 0


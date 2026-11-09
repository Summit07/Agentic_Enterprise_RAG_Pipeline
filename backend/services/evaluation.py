import os
import sys
import types
import json
import sqlite3
import logging
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

# ---------------------------------------------------------------------------
# Compatibility Shim for Ragas with LangChain Community 0.4+
# ---------------------------------------------------------------------------
if "langchain_community.chat_models.vertexai" not in sys.modules:
    mod1 = types.ModuleType("langchain_community.chat_models.vertexai")
    class DummyVertex: pass
    mod1.ChatVertexAI = DummyVertex
    sys.modules["langchain_community.chat_models.vertexai"] = mod1

if "langchain_community.llms" in sys.modules:
    if not hasattr(sys.modules["langchain_community.llms"], "VertexAI"):
        sys.modules["langchain_community.llms"].VertexAI = DummyVertex
else:
    mod2 = types.ModuleType("langchain_community.llms")
    mod2.VertexAI = DummyVertex
    sys.modules["langchain_community.llms"] = mod2

try:
    from ragas import evaluate
    from ragas.metrics import faithfulness, answer_relevancy, context_precision, context_recall
    from ragas.llms import LangchainLLMWrapper
    from ragas.embeddings import LangchainEmbeddingsWrapper
    from datasets import Dataset
    RAGAS_AVAILABLE = True
except Exception as _e:
    RAGAS_AVAILABLE = False
    logging.getLogger(__name__).warning(f"Ragas is not fully available: {_e}")

from langchain_openai import ChatOpenAI, OpenAIEmbeddings

try:
    from backend.core.config import get_settings
    from backend.services.observability import get_langsmith_client, is_langsmith_enabled, get_run_trace_url
except ImportError:
    from core.config import get_settings
    from services.observability import get_langsmith_client, is_langsmith_enabled, get_run_trace_url

logger = logging.getLogger(__name__)
settings = get_settings()

# ---------------------------------------------------------------------------
# Golden Evaluation Benchmark Dataset (NovaRetail Enterprise IT Copilot)
# ---------------------------------------------------------------------------
GOLDEN_BENCHMARK_DATASET: List[Dict[str, Any]] = [
    {
        "id": "tc-vpn-01",
        "category": "vpn",
        "question": "How do I connect to the company VPN from home?",
        "ground_truth": (
            "Install the NovaSecure VPN client from the internal Software Portal. "
            "Sign in with your company email and password, complete MFA, and select the closest corporate gateway. "
            "If the connection fails, confirm internet connectivity, restart the client, and try another corporate gateway. "
            "Do not disable endpoint security or firewall settings."
        ),
        "expected_source": "private_kb",
    },
    {
        "id": "tc-pwd-02",
        "category": "password",
        "question": "What is the company password policy and how do I reset my password?",
        "ground_truth": (
            "Company passwords must be at least 14 characters. Employees should use the self-service "
            "identity portal for normal password resets. After five failed login attempts, the account may be "
            "temporarily locked. Employees must never share passwords or MFA codes with support personnel."
        ),
        "expected_source": "private_kb",
    },
    {
        "id": "tc-mfa-03",
        "category": "security",
        "question": "Can IT support ask me to share my MFA code over phone or chat?",
        "ground_truth": (
            "No. Employees must never share passwords or MFA codes with support personnel. "
            "Approved MFA methods are the company authenticator app and registered hardware security keys. "
            "SMS is only used as an authorized recovery method."
        ),
        "expected_source": "private_kb",
    },
    {
        "id": "tc-soft-04",
        "category": "software",
        "question": "Can I install third-party software on my work laptop?",
        "ground_truth": (
            "Employees should install business software only from the company Software Portal. "
            "Requests for software not listed in the portal require manager approval and IT security review. "
            "Administrator access is not granted simply to install unapproved applications."
        ),
        "expected_source": "private_kb",
    },
    {
        "id": "tc-lost-05",
        "category": "hardware",
        "question": "What should I do immediately if my company laptop is lost or stolen?",
        "ground_truth": (
            "Immediately report a lost or stolen company laptop to the IT Service Desk and your manager. "
            "Provide the device asset tag if available and the last known location. "
            "IT will initiate device lock/wipe procedures and coordinate with Security. "
            "Do not attempt to remotely recover the device yourself."
        ),
        "expected_source": "private_kb",
    },
    {
        "id": "tc-email-06",
        "category": "email",
        "question": "What steps should I take if I cannot send or receive email?",
        "ground_truth": (
            "Confirm whether the issue affects one user or many users. Check network connectivity "
            "and the service status dashboard. For a single user, sign out and back in, verify mailbox quota, "
            "and test the web client. For widespread incidents, escalate the suspected service incident."
        ),
        "expected_source": "private_kb",
    },
    {
        "id": "tc-teams-07",
        "category": "vendor_status",
        "question": "What is the latest Microsoft Teams service outage status and guidance?",
        "ground_truth": (
            "Check Microsoft 365 Service Health status and external vendor advisories. "
            "Internal company documents do not contain live public cloud status. "
            "Web search fallback should be used to provide current outage guidance."
        ),
        "expected_source": "web_search",
    },
    {
        "id": "tc-chat-08",
        "category": "chitchat",
        "question": "Hello! Can you help me with IT support?",
        "ground_truth": (
            "Hello! I am your Enterprise IT Support Copilot. I can assist with VPN, password resets, "
            "MFA, software installation, and general IT troubleshooting."
        ),
        "expected_source": "direct",
    },
]


def _get_connection() -> sqlite3.Connection:
    db_path = Path(settings.audit_db_path)
    db_path.parent.mkdir(parents=True, exist_ok=True)
    return sqlite3.connect(str(db_path))


def init_eval_db() -> None:
    """Initialize SQLite database tables for RAGAS evaluation history."""
    con = _get_connection()
    con.execute("""CREATE TABLE IF NOT EXISTS ragas_eval_runs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        created_at TEXT NOT NULL,
        experiment_name TEXT NOT NULL,
        num_samples INTEGER NOT NULL,
        faithfulness REAL,
        answer_relevancy REAL,
        context_precision REAL,
        context_recall REAL,
        overall_score REAL,
        total_tokens INTEGER,
        total_cost REAL
    )""")

    con.execute("""CREATE TABLE IF NOT EXISTS ragas_eval_results (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        run_id INTEGER NOT NULL,
        question TEXT NOT NULL,
        answer TEXT NOT NULL,
        ground_truth TEXT,
        source_used TEXT,
        faithfulness REAL,
        answer_relevancy REAL,
        context_precision REAL,
        context_recall REAL,
        langsmith_run_id TEXT,
        trace_url TEXT,
        FOREIGN KEY(run_id) REFERENCES ragas_eval_runs(id)
    )""")
    con.commit()
    con.close()


def get_benchmark_dataset() -> List[Dict[str, Any]]:
    """Return the golden evaluation benchmark dataset."""
    return GOLDEN_BENCHMARK_DATASET


def _get_ragas_evaluators():
    """Build and cache RAGAS metrics configured with the system LLM and embeddings."""
    if not settings.openai_api_key:
        raise RuntimeError("OPENAI_API_KEY is required to run RAGAS evaluations.")

    eval_llm = ChatOpenAI(
        model=settings.openai_model,
        temperature=0,
        api_key=settings.openai_api_key,
    )
    eval_embeddings = OpenAIEmbeddings(
        model=settings.embedding_model,
        api_key=settings.openai_api_key,
    )

    ragas_llm = LangchainLLMWrapper(eval_llm)
    ragas_emb = LangchainEmbeddingsWrapper(eval_embeddings)

    faithfulness.llm = ragas_llm
    answer_relevancy.llm = ragas_llm
    answer_relevancy.embeddings = ragas_emb
    context_precision.llm = ragas_llm
    context_recall.llm = ragas_llm

    return [faithfulness, answer_relevancy, context_precision, context_recall]


def evaluate_dataset(
    samples: List[Dict[str, Any]],
    experiment_name: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Run RAGAS evaluation across a list of RAG execution samples.

    Each sample dictionary must contain:
    - question: str
    - answer: str
    - contexts: list of str
    - ground_truth: str
    - run_id: Optional[str] (LangSmith trace run ID)
    - source_used: Optional[str]
    - trace: Optional[list]
    """
    if not samples:
        return {"error": "No evaluation samples provided"}

    init_eval_db()
    exp_name = experiment_name or f"ragas_eval_{datetime.now(timezone.utc).strftime('%Y%m%d_%H%M%S')}"

    # Prepare dataset for Ragas
    questions = [s["question"] for s in samples]
    answers = [s["answer"] for s in samples]
    contexts = [s.get("contexts", []) if isinstance(s.get("contexts"), list) else [str(s.get("contexts", ""))] for s in samples]
    # Ensure every context is at least a non-empty string to prevent RAGAS zero-length edge cases
    cleaned_contexts = [[c for c in ctx_list if c.strip()] or ["No context retrieved."] for ctx_list in contexts]
    ground_truths = [s.get("ground_truth", "") for s in samples]

    ds = Dataset.from_dict({
        "question": questions,
        "answer": answers,
        "contexts": cleaned_contexts,
        "ground_truth": ground_truths,
    })

    metrics = _get_ragas_evaluators()

    logger.info(f"Running RAGAS evaluation on {len(samples)} samples (Experiment: {exp_name})...")
    ragas_result = evaluate(
        dataset=ds,
        metrics=metrics,
        experiment_name=exp_name,
        raise_exceptions=False,
    )

    # Convert evaluation result into pandas dataframe and dict
    df = ragas_result.to_pandas()
    records = df.to_dict(orient="records")

    # Extract aggregate scores (handling NaN gracefully)
    def _clean_score(val) -> float:
        try:
            f = float(val)
            return round(f, 4) if f == f else 0.0
        except (TypeError, ValueError):
            return 0.0

    # Aggregate metric scores
    avg_faithfulness = _clean_score(df["faithfulness"].mean()) if "faithfulness" in df else 0.0
    avg_relevancy = _clean_score(df["answer_relevancy"].mean()) if "answer_relevancy" in df else 0.0
    avg_precision = _clean_score(df["context_precision"].mean()) if "context_precision" in df else 0.0
    avg_recall = _clean_score(df["context_recall"].mean()) if "context_recall" in df else 0.0

    valid_scores = [s for s in [avg_faithfulness, avg_relevancy, avg_precision, avg_recall] if s > 0]
    overall_score = round(sum(valid_scores) / len(valid_scores), 4) if valid_scores else 0.0

    total_tokens = getattr(ragas_result, "total_tokens", 0) or 0
    total_cost = getattr(ragas_result, "total_cost", 0.0) or 0.0

    # Persist summary in SQLite
    con = _get_connection()
    cursor = con.cursor()
    created_at = datetime.now(timezone.utc).isoformat()
    cursor.execute(
        """INSERT INTO ragas_eval_runs (
            created_at, experiment_name, num_samples, faithfulness, answer_relevancy,
            context_precision, context_recall, overall_score, total_tokens, total_cost
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        (
            created_at,
            exp_name,
            len(samples),
            avg_faithfulness,
            avg_relevancy,
            avg_precision,
            avg_recall,
            overall_score,
            total_tokens,
            total_cost,
        ),
    )
    eval_run_id = cursor.lastrowid

    # Connect to LangSmith client to record feedback metrics on individual runs
    ls_client = get_langsmith_client() if is_langsmith_enabled() else None

    results_details: List[Dict[str, Any]] = []
    for idx, (sample, row) in enumerate(zip(samples, records)):
        row_f = _clean_score(row.get("faithfulness"))
        row_ar = _clean_score(row.get("answer_relevancy"))
        row_cp = _clean_score(row.get("context_precision"))
        row_cr = _clean_score(row.get("context_recall"))

        ls_run_id = sample.get("run_id")
        trace_url = sample.get("trace_url")

        # Save individual row in SQLite
        cursor.execute(
            """INSERT INTO ragas_eval_results (
                run_id, question, answer, ground_truth, source_used,
                faithfulness, answer_relevancy, context_precision, context_recall,
                langsmith_run_id, trace_url
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                eval_run_id,
                sample["question"],
                sample["answer"],
                sample.get("ground_truth", ""),
                sample.get("source_used", ""),
                row_f,
                row_ar,
                row_cp,
                row_cr,
                ls_run_id,
                trace_url,
            ),
        )

        # Log numeric feedback to LangSmith for the corresponding run trace!
        if ls_client and ls_run_id:
            try:
                ls_client.create_feedback(run_id=ls_run_id, key="ragas_faithfulness", score=row_f)
                ls_client.create_feedback(run_id=ls_run_id, key="ragas_answer_relevancy", score=row_ar)
                ls_client.create_feedback(run_id=ls_run_id, key="ragas_context_precision", score=row_cp)
                ls_client.create_feedback(run_id=ls_run_id, key="ragas_context_recall", score=row_cr)
                logger.info(f"RAGAS feedback scores pushed to LangSmith for run {ls_run_id}")
            except Exception as e:
                logger.warning(f"Could not push RAGAS feedback to LangSmith for run {ls_run_id}: {e}")

        results_details.append({
            "id": idx + 1,
            "question": sample["question"],
            "answer": sample["answer"],
            "ground_truth": sample.get("ground_truth", ""),
            "source_used": sample.get("source_used", ""),
            "faithfulness": row_f,
            "answer_relevancy": row_ar,
            "context_precision": row_cp,
            "context_recall": row_cr,
            "langsmith_run_id": ls_run_id,
            "trace_url": trace_url,
        })

    con.commit()
    con.close()

    return {
        "eval_run_id": eval_run_id,
        "experiment_name": exp_name,
        "created_at": created_at,
        "num_samples": len(samples),
        "scores": {
            "faithfulness": avg_faithfulness,
            "answer_relevancy": avg_relevancy,
            "context_precision": avg_precision,
            "context_recall": avg_recall,
            "overall_score": overall_score,
        },
        "total_tokens": total_tokens,
        "total_cost": total_cost,
        "results": results_details,
    }


def run_benchmark_evaluation(
    selected_ids: Optional[List[str]] = None,
    experiment_name: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Execute the entire Agentic RAG pipeline across the Golden Benchmark suite,
    and evaluate end-to-end performance using RAGAS.
    """
    try:
        from backend.rag.workflow import ask
    except ImportError:
        from rag.workflow import ask

    benchmark_cases = GOLDEN_BENCHMARK_DATASET
    if selected_ids:
        benchmark_cases = [c for c in benchmark_cases if c["id"] in selected_ids]

    logger.info(f"Running Agentic RAG pipeline for {len(benchmark_cases)} benchmark test cases...")

    samples: List[Dict[str, Any]] = []
    for case in benchmark_cases:
        question = case["question"]
        result = ask(question)

        # Extract contexts
        contexts: List[str] = []
        if result.get("kb_docs"):
            contexts.extend([d.page_content for d in result["kb_docs"] if getattr(d, "page_content", None)])
        if result.get("web_results"):
            contexts.append(result["web_results"])
        if not contexts:
            contexts.append(result.get("answer", "No context"))

        samples.append({
            "id": case["id"],
            "category": case.get("category", "general"),
            "question": question,
            "answer": result.get("answer", ""),
            "contexts": contexts,
            "ground_truth": case["ground_truth"],
            "source_used": result.get("source_used", ""),
            "trace": result.get("trace", []),
            "run_id": result.get("run_id"),
            "trace_url": result.get("trace_url"),
        })

    return evaluate_dataset(samples, experiment_name=experiment_name)


def get_evaluation_history(limit: int = 20) -> List[Dict[str, Any]]:
    """Retrieve historical RAGAS evaluation benchmark runs from SQLite."""
    init_eval_db()
    con = _get_connection()
    cursor = con.cursor()
    cursor.execute(
        """SELECT id, created_at, experiment_name, num_samples, faithfulness,
                  answer_relevancy, context_precision, context_recall, overall_score,
                  total_tokens, total_cost
           FROM ragas_eval_runs ORDER BY id DESC LIMIT ?""",
        (limit,),
    )
    rows = cursor.fetchall()
    con.close()

    history: List[Dict[str, Any]] = []
    for r in rows:
        history.append({
            "id": r[0],
            "created_at": r[1],
            "experiment_name": r[2],
            "num_samples": r[3],
            "faithfulness": r[4],
            "answer_relevancy": r[5],
            "context_precision": r[6],
            "context_recall": r[7],
            "overall_score": r[8],
            "total_tokens": r[9],
            "total_cost": r[10],
        })
    return history


def get_evaluation_run_details(run_id: int) -> Optional[Dict[str, Any]]:
    """Retrieve detailed results for a specific RAGAS evaluation run."""
    init_eval_db()
    con = _get_connection()
    cursor = con.cursor()
    cursor.execute(
        """SELECT id, created_at, experiment_name, num_samples, faithfulness,
                  answer_relevancy, context_precision, context_recall, overall_score,
                  total_tokens, total_cost
           FROM ragas_eval_runs WHERE id = ?""",
        (run_id,),
    )
    run_row = cursor.fetchone()
    if not run_row:
        con.close()
        return None

    cursor.execute(
        """SELECT id, question, answer, ground_truth, source_used, faithfulness,
                  answer_relevancy, context_precision, context_recall, langsmith_run_id, trace_url
           FROM ragas_eval_results WHERE run_id = ? ORDER BY id ASC""",
        (run_id,),
    )
    result_rows = cursor.fetchall()
    con.close()

    results: List[Dict[str, Any]] = []
    for r in result_rows:
        results.append({
            "id": r[0],
            "question": r[1],
            "answer": r[2],
            "ground_truth": r[3],
            "source_used": r[4],
            "faithfulness": r[5],
            "answer_relevancy": r[6],
            "context_precision": r[7],
            "context_recall": r[8],
            "langsmith_run_id": r[9],
            "trace_url": r[10],
        })

    return {
        "eval_run_id": run_row[0],
        "created_at": run_row[1],
        "experiment_name": run_row[2],
        "num_samples": run_row[3],
        "scores": {
            "faithfulness": run_row[4],
            "answer_relevancy": run_row[5],
            "context_precision": run_row[6],
            "context_recall": run_row[7],
            "overall_score": run_row[8],
        },
        "total_tokens": run_row[9],
        "total_cost": run_row[10],
        "results": results,
    }

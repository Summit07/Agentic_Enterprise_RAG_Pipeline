#!/usr/bin/env python3
"""
RAGAS Automated Evaluation CLI for Agentic Enterprise RAG Pipeline.

Evaluates the RAG pipeline using RAGAS metrics:
- Faithfulness (Groundedness / Hallucination Detection)
- Answer Relevancy (Question-Answer Semantic Alignment)
- Context Precision (Retrieval Ranking Quality)
- Context Recall (Ground Truth Coverage)

Automatically logs all evaluator reasoning traces and scores to LangSmith.
"""

import os
import sys
import argparse
from pathlib import Path

# Add project root to sys.path
BASE_DIR = Path(__file__).resolve().parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

from backend.services.observability import setup_langsmith, is_langsmith_enabled, get_project_url
from backend.services.evaluation import (
    get_benchmark_dataset,
    run_benchmark_evaluation,
    init_eval_db,
)

def format_score(score: float) -> str:
    if score >= 0.8:
        return f"\033[92m{score:.4f}\033[0m"  # Green
    elif score >= 0.5:
        return f"\033[93m{score:.4f}\033[0m"  # Yellow/Amber
    return f"\033[91m{score:.4f}\033[0m"      # Red


def main():
    parser = argparse.ArgumentParser(description="Evaluate Agentic RAG Pipeline with RAGAS & LangSmith")
    parser.add_argument("--samples", type=int, default=None, help="Limit number of test samples to evaluate")
    parser.add_argument("--name", type=str, default=None, help="Custom experiment name for LangSmith & SQLite")
    parser.add_argument("--list", action="store_true", help="List available golden benchmark test cases")
    args = parser.parse_args()

    # Ensure LangSmith is enabled and initialized
    setup_langsmith()
    init_eval_db()

    benchmark_cases = get_benchmark_dataset()

    if args.list:
        print("\n=== Golden Benchmark Test Cases ===")
        for idx, tc in enumerate(benchmark_cases, start=1):
            print(f"[{idx}] ID: {tc['id']} | Category: {tc['category']}")
            print(f"    Question: {tc['question']}")
            print(f"    Expected: {tc['expected_source']}")
            print(f"    Ground Truth: {tc['ground_truth'][:120]}...\n")
        return

    selected_ids = None
    if args.samples and args.samples > 0:
        selected_ids = [c["id"] for c in benchmark_cases[:args.samples]]

    num_evaluating = len(selected_ids) if selected_ids else len(benchmark_cases)

    print("\n" + "=" * 70)
    print("🚀 STARTING RAGAS EVALUATION RUN")
    print("=" * 70)
    print(f"• Total Test Cases: {num_evaluating}")
    print(f"• LangSmith Tracing: {'ENABLED ✅' if is_langsmith_enabled() else 'DISABLED ⚠️'}")
    if is_langsmith_enabled():
        print(f"• LangSmith Project: {get_project_url()}")
    print("-" * 70)
    print("Executing pipeline and calculating metrics (Faithfulness, Relevancy, Precision, Recall)...\n")

    try:
        eval_output = run_benchmark_evaluation(
            selected_ids=selected_ids,
            experiment_name=args.name,
        )
    except Exception as exc:
        print(f"\n❌ Evaluation failed with error: {exc}")
        sys.exit(1)

    scores = eval_output.get("scores", {})
    results = eval_output.get("results", [])

    print("\n" + "=" * 70)
    print("📊 AGGREGATE RAGAS EVALUATION METRICS")
    print("=" * 70)
    print(f"  • Faithfulness       (Groundedness):   {format_score(scores.get('faithfulness', 0.0))}")
    print(f"  • Answer Relevancy   (Question Match): {format_score(scores.get('answer_relevancy', 0.0))}")
    print(f"  • Context Precision  (Rank Quality):   {format_score(scores.get('context_precision', 0.0))}")
    print(f"  • Context Recall     (Coverage):       {format_score(scores.get('context_recall', 0.0))}")
    print("-" * 70)
    print(f"  ⭐ OVERALL HARMONIC SCORE:              {format_score(scores.get('overall_score', 0.0))}")
    print("=" * 70)

    print("\n📋 PER-QUESTION TEST BREAKDOWN:")
    print("-" * 70)
    header = f"{'#':<3} {'Faith':<8} {'Relev':<8} {'Prec':<8} {'Recall':<8} {'Source':<12} {'Question'}"
    print(header)
    print("-" * 70)

    for item in results:
        q_preview = item["question"][:35] + ("..." if len(item["question"]) > 35 else "")
        print(
            f"{item['id']:<3} "
            f"{item['faithfulness']:<8.3f} "
            f"{item['answer_relevancy']:<8.3f} "
            f"{item['context_precision']:<8.3f} "
            f"{item['context_recall']:<8.3f} "
            f"{item.get('source_used', 'unknown'):<12} "
            f"{q_preview}"
        )

    print("-" * 70)
    print(f"✅ Evaluation stored in SQLite (Run #{eval_output.get('eval_run_id')})")
    if is_langsmith_enabled():
        print(f"🔗 View detailed traces and scores in LangSmith: {get_project_url()}")
    print("=" * 70 + "\n")


if __name__ == "__main__":
    main()

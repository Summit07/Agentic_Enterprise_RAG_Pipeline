# Agentic Enterprise RAG Pipeline

An end-to-end **Forward Deployed Engineer (FDE) project** that elevates a notebook-style Agentic RAG workflow into a production-grade, highly observable enterprise product using **FastAPI, LangGraph, Pinecone, OpenAI, Tavily, Next.js 16, TypeScript, Tailwind CSS, LangSmith, RAGAS, and Docker Compose**.

---

## Table of Contents
1. [Business Problem & Objective](#1-business-problem--objective)
2. [End-to-End System Architecture](#2-end-to-end-system-architecture)
3. [System Structural Flow & Execution Lifecycles](#3-system-structural-flow--execution-lifecycles)
   - [Flow A: Employee Query Lifecycle (Agentic RAG)](#flow-a-employee-query-lifecycle-agentic-rag)
   - [Flow B: Enterprise Knowledge Ingestion Lifecycle](#flow-b-enterprise-knowledge-ingestion-lifecycle)
   - [Flow C: Continuous RAGAS Evaluation Lifecycle](#flow-c-continuous-ragas-evaluation-lifecycle)
4. [Backend Architecture & Implementation Deep Dive](#4-backend-architecture--implementation-deep-dive)
   - [Directory Structure](#backend-directory-structure)
   - [LangGraph Agentic State Machine](#langgraph-agentic-state-machine)
   - [Vector Store & Semantic Search](#vector-store--semantic-search)
   - [Audit Trail & SQLite Persistence](#audit-trail--sqlite-persistence)
5. [Frontend Architecture & UI Modules](#5-frontend-architecture--ui-modules)
   - [Directory Structure](#frontend-directory-structure)
   - [Four Core Dashboard Views & Auth Modal](#four-core-dashboard-views)
   - [Reverse Proxy & API Integration](#reverse-proxy--api-integration)
6. [Continuous RAGAS Pipeline Evaluation & LangSmith Observability](#6-continuous-ragas-pipeline-evaluation--langsmith-observability)
   - [Core RAGAS Metrics Explained](#core-ragas-metrics-explained)
   - [Dual LangSmith + RAGAS Synergy](#dual-langsmith--ragas-synergy)
   - [Curated Golden Benchmark Suite](#curated-golden-benchmark-suite)
   - [Evaluation Execution Methods (UI, CLI, API)](#evaluation-execution-methods)
7. [Enterprise RBAC & Role-Based Retrieval Security](#7-enterprise-rbac--role-based-retrieval-security)
   - [Three-Tier RBAC Security Model](#three-tier-rbac-security-model)
   - [Unwanted Query Detection & Guardrail](#unwanted-query-detection--guardrail)
   - [Document Chunk Access Level Filtering](#document-chunk-access-level-filtering)
8. [DDoS Protection & Router-Level Rate Limiting via Redis](#8-ddos-protection--router-level-rate-limiting-via-redis)
   - [Rate Limit Thresholds (5 vs 300 req/min)](#rate-limit-thresholds)
   - [Redis Engine & In-Memory Fallback](#redis-engine--in-memory-fallback)
9. [Technology Stack Summary](#9-technology-stack-summary)
10. [Environment Configuration](#10-environment-configuration)
11. [Quick Start with Docker Compose](#11-quick-start-with-docker-compose)
12. [Manual Local Development Setup](#12-manual-local-development-setup)
13. [Interactive Enterprise Demo Scenarios](#13-interactive-enterprise-demo-scenarios)
14. [Complete REST API Reference](#14-complete-rest-api-reference)

---

## 1. Business Problem & Objective

### Customer Profile
A 3,000-employee enterprise retail company (**NovaRetail**) with distributed corporate headquarters, remote workers, regional distribution centers, and retail stores.

### Problem Statement
The internal IT operations team maintains dozens of critical runbooks and policy documents: VPN setup guides, password complexity requirements, multi-factor authentication (MFA) policies, software request procedures, hardware troubleshooting runbooks, and service-desk workflows.

Despite having these documents, employees submit hundreds of repetitive, high-friction support tickets weekly due to:
- **Navigation Friction**: Staff cannot easily find the right internal runbook or policy document.
- **Search Inaccuracy**: Keyword-based search engines return fragmented or irrelevant policy snippets.
- **Hallucination Risk**: Off-the-shelf generative AI chatbots risk inventing non-existent commands or dangerous IT procedures.
- **Knowledge Gaps**: Internal documentation is occasionally incomplete or lagging behind system updates.
- **Live Incidents & Cloud Outages**: Urgent issues often involve third-party SaaS cloud outages (e.g., Microsoft 365, Slack) that cannot be found in internal documentation.

### Business Goals
Deliver a resilient, autonomous IT Support Copilot that:
1. **Prioritizes Private Knowledge**: Always searches trusted internal documentation first.
2. **Performs Self-Reflective Evidence Grading**: Rigorously validates whether retrieved context contains sufficient evidence to answer authoritatively before responding.
3. **Falls Back to Web Search Intelligently**: Autonomous fallback to real-time web search (via Tavily) only when internal knowledge is weak or missing.
4. **Applies Adaptive Query Rewriting**: Automatically expands ambiguous questions with technical keywords and retries retrieval.
5. **Generates Grounded Answers**: Delivers verified answers accompanied by document provenance and citations.
6. **Maintains Full Observability & Audit Trail**: Persists all state decisions in SQLite and streams real-time execution traces, token costs, and latencies to LangSmith.
7. **Automates Quantitative Pipeline Evaluation**: Computes objective numeric quality metrics (**Faithfulness**, **Answer Relevancy**, **Context Precision**, and **Context Recall**) via **RAGAS**, correlating every numeric score back to LangSmith traces.
8. **Enforces Multi-Tier Role-Based Access Control (RBAC)**: Protects the system with JWT authentication across `superadmin`, `admin`, and `user` roles, guarding unwanted administrative inquiries and enforcing chunk-level clearance filters.
9. **Defends Against DDoS Attacks via Redis Rate Limiting**: Enforces router-level request thresholds (5 req/min on authentication endpoints, 300 req/min on general endpoints) backed by Redis and graceful in-memory failover.
10. **Enables Self-Service Knowledge Ingestion**: Authorizes IT staff to upload and index `.pdf`, `.docx`, `.txt`, and `.md` files with role clearance levels directly from the web interface.

---

## 2. End-to-End System Architecture

```text
                                 ┌───────────────────────────────────┐
                                 │    Employee / IT Administrator    │
                                 └─────────────────┬─────────────────┘
                                                   │
                                                   ▼
┌──────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                       Next.js 16 Web Dashboard                                   │
│                                 (React 19, TypeScript, Tailwind CSS)                             │
│                                              Port: 3000                                          │
│                                                                                                  │
│   ┌────────────────────┬────────────────────┬────────────────────┬───────────────────────────┐   │
│   │    Copilot Chat    │ Knowledge Ingest   │     Audit Logs     │    RAGAS Evaluation       │   │
│   │  - Streamed Trace  │  - Admin Upload    │  - Full History    │  - Metric Gauges          │   │
│   │  - Citations       │  - Format Parsing  │  - Source Filters  │  - Golden Benchmark Run   │   │
│   │  - Feedback 👍/👎  │  - Chunk Preview   │  - Trace Deep-link │  - Ground Truth Compare   │   │
│   └────────────────────┴────────────────────┴────────────────────┴───────────────────────────┘   │
└──────────────────────────────────────────────────┬───────────────────────────────────────────────┘
                                                   │
                                                   │ Reverse Proxy (/api/*)
                                                   ▼
┌──────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                         FastAPI Backend                                          │
│                                     (Uvicorn, Python 3.12)                                       │
│                                              Port: 8080                                          │
│                                                                                                  │
│   ┌───────────────────┬───────────────────┬───────────────────┬──────────────────────────────┐   │
│   │   Chat Endpoints  │  Ingest Service   │  Audit & Feedback │    RAGAS Evaluation Engine   │   │
│   │   POST /api/chat  │  POST /api/ingest │  GET /api/audit   │  GET  /api/eval/benchmark    │   │
│   │                   │  GET /api/ingest/ │  POST /api/feedb. │  POST /api/eval/run          │   │
│   │                   │      supported-.. │  GET /api/health  │  GET  /api/eval/history      │   │
│   └─────────┬─────────┴─────────┬─────────┴─────────┬─────────┴──────────────┬───────────────┘   │
└─────────────┼───────────────────┼───────────────────┼────────────────────────┼───────────────────┘
              │                   │                   │                        │
              ▼                   ▼                   │                        ▼
┌───────────────────────────┐ ┌───────────────┐       │          ┌───────────────────────────┐
│     LangGraph Workflow    │ │  Ingestion &  │       │          │   RAGAS Evaluator Judges  │
│  Stateful Agentic Graph   │ │  Text Chunker │       │          │   (Faithfulness, Relev.,  │
│  - Router & Evaluator     │ │ (Recursive,   │       │          │    Precision, Recall)     │
│  - Adaptive Rewriter      │ │  900/120)     │       │          └─────────────┬─────────────┘
└─────────────┬─────────────┘ └───────┬───────┘       │                        │
              │                       │               │                        │
     ┌────────┴────────┬──────────────┘               │                        │
     ▼                 ▼                              │                        │
┌──────────────┐ ┌──────────────┐                     │                        │
│ Pinecone DB  │ │  Tavily API  │                     │                        │
│ (Private KB) │ │  (Web Search)│                     │                        │
└──────┬───────┘ └──────┬───────┘                     │                        │
       │                │                             │                        │
       └────────┬───────┘                             │                        │
                ▼                                     │                        │
┌──────────────────────────────┐                      │                        │
│     OpenAI (gpt-4o-mini)     │                      │                        │
│  - Route Decision            │                      │                        │
│  - Evidence Grader           │                      │                        │
│  - Grounded Answer Synthesis │                      │                        │
└───────────────┬──────────────┘                      │                        │
                │                                     │                        │
     ┌──────────┴─────────────────────────────────────┼────────────────────────┘
     ▼                                                ▼
┌─────────────────────────────────┐      ┌─────────────────────────────────┐
│     SQLite Audit & Eval DB      │      │       LangSmith Platform        │
│        (data/audit.db)          │      │   - Execution Traces & Spans    │
│  - query_audit                  │      │   - Token Usages & Latencies    │
│  - ragas_eval_runs              │      │   - User Feedback (👍 / 👎)     │
│  - ragas_eval_results           │      │   - RAGAS Evaluator Traces &    │
│                                 │      │     Numeric Metric Feedback Keys│
└─────────────────────────────────┘      └─────────────────────────────────┘
```

---

## 3. System Structural Flow & Execution Lifecycles

### Flow A: Employee Query Lifecycle (Agentic RAG)
Unlike standard linear RAG pipelines (*Question $\rightarrow$ Retrieve $\rightarrow$ Generate*), this copilot implements an **evaluative state graph** that dynamically routes, verifies, and rewrites queries based on evidence sufficiency:

```text
                                  User IT Question
                                         │
                                         ▼
                                 [1] Route Question
                                 /                \
                      (Chitchat / Greeting)       (Technical / IT Query)
                               │                          │
                               ▼                          ▼
                      Direct LLM Answer          [2] Retrieve from Pinecone
                                                 (Top-4 semantic chunks)
                                                          │
                                                          ▼
                                               [3] Grade Private Evidence
                                               /                        \
                                        (GOOD: Sufficient)       (WEAK: Inadequate)
                                               │                          │
                                               ▼                          ▼
                                      Generate Answer from        [4] Tavily Web Search
                                      Private Documentation       (Live public vendor docs)
                                                                          │
                                                                          ▼
                                                                 [5] Grade Web Evidence
                                                                 /                    \
                                                          (GOOD: Relevant)     (WEAK: Insufficient)
                                                                 │                      │
                                                                 ▼                      ▼
                                                        Generate Answer from    [6] Rewrite Query
                                                        External Web Sources    (Inject technical terms)
                                                                                        │
                                                                               Retry Vector Retrieval
                                                                                        │
                                                                               Max Retries Exceeded?
                                                                               /                   \
                                                                            (No)                   (Yes)
                                                                             │                       │
                                                                        Loop to [2]         Graceful Stop:
                                                                                            Refer to Help Desk
```

#### Step-by-Step Flow Description:
1. **Routing**: `ChatOpenAI` with Pydantic structured output (`RouteDecision`) determines whether the message is casual conversation (`direct`) or an enterprise IT inquiry (`kb`).
2. **Vector Retrieval**: Embeds the query using `text-embedding-3-small` (1536 dim) and queries the Pinecone vector index within the `company-it-kb` namespace.
3. **Evidence Grading**: The self-reflective evaluator LLM grades retrieved private chunks as `good` (sufficient to answer authoritatively) or `weak` (insufficient coverage).
4. **Web Fallback**: If private evidence is weak, the agent queries the Tavily AI Search API for current vendor documentation, known issues, or outage advisories.
5. **Web Grading**: The agent inspects the external search snippets to ensure relevance and reliability before answering.
6. **Query Rewriting**: If both internal and external evidence fail grading, the query is rewritten with technical synonyms and retry counter increments.
7. **Synthesis & Provenance**: Answers generated from private documentation feature file-based citations. Web-based answers explicitly indicate external provenance.
8. **Observability & Feedback**: Every execution step is logged to SQLite and streamed to LangSmith with a unique `run_id`. Users can submit feedback directly from the UI.

---

### Flow B: Enterprise Knowledge Ingestion Lifecycle

```text
IT Admin Uploads File (.pdf, .docx, .txt, .md) + X-Admin-Key
                             │
                             ▼
                   FastAPI Ingestion Endpoint
                      (POST /api/ingest)
                             │
                             ▼
                   Authentication & Validation
                             │
                             ▼
                Multi-Format Document Parsing
             (PyPDF / python-docx / TextLoader)
                             │
                             ▼
                Recursive Character Chunking
            (Chunk Size: 900, Overlap: 120 chars)
                             │
                             ▼
                OpenAI Vector Embedding Batch
               (Model: text-embedding-3-small)
                             │
                             ▼
             Pinecone Serverless Upsert Operation
             (Namespace: company-it-kb, Metadata)
                             │
                             ▼
               LangSmith Ingestion Trace Logged
                             │
                             ▼
           JSON Response to UI (Chunks, Status, IDs)
```

---

### Flow C: Continuous RAGAS Evaluation Lifecycle

```text
                 Admin Triggers Benchmark Run
             (UI / CLI evaluate_ragas.py / REST API)
                             │
                             ▼
             Curated Golden Benchmark Dataset Loaded
           (8 Enterprise IT Scenarios with Ground Truth)
                             │
                             ▼
             Batch Execution through Agentic RAG
              (Questions processed via LangGraph)
                             │
                             ▼
          Extracted Pipeline Outputs for Each Case:
         - question, answer, retrieved_contexts, ground_truth
                             │
                             ▼
             RAGAS Multi-Metric Evaluation Engine
        ┌────────────────────┬────────────────────┐
        │                    │                    │
        ▼                    ▼                    ▼
  Faithfulness        Answer Relevancy    Context Precision & Recall
 (Hallucination      (Question Alignment) (Retrieval Quality Ranking
  Grounding Check)                         & Ground Truth Coverage)
        │                    │                    │
        └────────────────────┼────────────────────┘
                             │
                             ▼
               Composite Overall Quality Score
                             │
              ┌──────────────┴──────────────┐
              ▼                             ▼
   LangSmith Synchronization      SQLite Evaluation Store
  - Evaluator reasoning traces   - ragas_eval_runs table
  - Numeric feedback tags:       - ragas_eval_results table
    ragas_faithfulness, ...      - Detailed sample breakdown
              │                             │
              └──────────────┬──────────────┘
                             ▼
               UI Dashboard & Visual Gauges
            (Real-time progress, scores, traces)
```

---

## 4. Backend Architecture & Implementation Deep Dive

### Backend Directory Structure
```text
backend/
├── api/
│   ├── routes.py              # REST API route handlers (auth, chat, ingest, health, audit, feedback, eval)
│   └── schemas.py             # Pydantic request/response models with JSON Schema metadata
├── core/
│   ├── config.py              # Centralized Pydantic BaseSettings & environment loader
│   ├── logging.py             # Structured console logging configuration
│   └── ratelimit.py           # Redis-backed DDoS rate limiting middleware (5 auth, 300 api rpm)
├── rag/
│   ├── state.py               # TypedDict state schema and Pydantic structured output models
│   ├── vectorstore.py         # Pinecone vector store index manager & retriever factory with RBAC
│   └── workflow.py            # LangGraph StateGraph agent definition & entrypoint with RBAC guardrails
├── services/
│   ├── audit.py               # SQLite audit repository with telemetry & feedback schema
│   ├── auth.py                # JWT authentication, bcrypt password hashing & RBAC dependencies
│   ├── evaluation.py          # RAGAS evaluation engine, Golden Benchmark & LangSmith metric sync
│   ├── ingestion.py           # Multi-format document loader & recursive character chunker
│   └── observability.py       # LangSmith runtime setup, trace URL builder & feedback sync
├── Dockerfile                 # Container definition for the backend service
├── main.py                    # FastAPI application initialization & CORS middleware
└── requirements.txt           # Python dependency specifications (LangChain, Ragas, PyJWT, bcrypt, redis)
```

### LangGraph Agentic State Machine
The core intelligence lives in [`backend/rag/workflow.py`](file:///home/summit/Music/Agentic_Enterprise_RAG_Pipeline/backend/rag/workflow.py). It uses `langgraph.graph.StateGraph` configured with `AgentState`:

```python
class AgentState(TypedDict):
    question: str
    active_query: str
    route: str
    kb_docs: List[Document]
    kb_grade: str
    web_results: str
    web_grade: str
    answer: str
    citations: List[Dict[str, str]]
    trace: List[str]
    retry_count: int
    run_id: Optional[str]
    trace_url: Optional[str]
```

#### Graph Edge Conditions:
- `route_question` $\rightarrow$ conditional edge: if `direct` $\rightarrow$ `direct_answer`; if `kb` $\rightarrow$ `retrieve_kb`.
- `grade_kb` $\rightarrow$ conditional edge: if `good` $\rightarrow$ `generate_from_kb`; if `weak` $\rightarrow$ `search_web`.
- `grade_web` $\rightarrow$ conditional edge: if `good` $\rightarrow$ `generate_from_web`; if `weak` and `retry_count < max_retries` $\rightarrow$ `rewrite_query`; otherwise $\rightarrow$ `insufficient`.
- `rewrite_query` $\rightarrow$ cycles back to `retrieve_kb`.

### Vector Store & Semantic Search
- **Pinecone Serverless**: Cloud-native vector index with cosine similarity metric.
- **Index Dimensions**: 1536 dimensions matching `text-embedding-3-small`.
- **Partitioning**: Knowledge base documents are segregated under the `company-it-kb` namespace.
- **Auto-Reconciliation**: If the configured index does not exist during startup, [`backend/rag/vectorstore.py`](file:///home/summit/Music/Agentic_Enterprise_RAG_Pipeline/backend/rag/vectorstore.py) automatically provisions it.

### Audit Trail & SQLite Persistence
The system persists runtime activity locally in `data/audit.db`:
- **`query_audit`**: Stores employee question, routing decisions, source used, reasoning trace, LangSmith `run_id`, `trace_url`, and user feedback ratings.
- **`ragas_eval_runs`**: Stores benchmark run ID, experiment name, timestamp, number of samples, aggregate metric scores, tokens used, and cost.
- **`ragas_eval_results`**: Stores per-sample evaluations, expected ground truth, generated answer, metric scores, and LangSmith deep-links.

---

## 5. Frontend Architecture & UI Modules

The frontend is built with **Next.js 16 (App Router)**, **React 19**, **TypeScript**, and **Tailwind CSS**, designed as an enterprise IT operations dashboard.

### Frontend Directory Structure
```text
frontend/
├── src/
│   ├── app/
│   │   ├── globals.css        # Tailwind CSS directives & custom utility classes
│   │   ├── layout.tsx         # Root layout with metadata and next-themes provider
│   │   ├── page.tsx           # Main application dashboard (Chat / Ingest / Audit / Eval)
│   │   └── providers.tsx      # ThemeProvider wrapper for dark/light mode
│   ├── components/
│   │   ├── AuditSection.tsx   # Query audit table with trace views and LangSmith run links
│   │   ├── AuthModal.tsx      # Sign In / Registration modal with instant demo role logins
│   │   ├── ChatSection.tsx    # Interactive chat UI, trace timeline accordion & feedback buttons
│   │   ├── EvalSection.tsx    # RAGAS metrics dashboard, benchmark runner & sample evaluation table
│   │   ├── HealthBadge.tsx    # Real-time backend connectivity badge with polling
│   │   ├── IngestSection.tsx  # Document upload portal with admin key authentication & role selector
│   │   ├── Navbar.tsx         # Navigation header, status indicators & external docs links
│   │   └── ThemeToggle.tsx    # Dark/light theme toggle switch
│   ├── lib/
│   │   ├── api.ts             # Type-safe API client (chat, ingest, health, audit, feedback, eval)
│   │   └── utils.ts           # Styling helper utilities (clsx, tailwind-merge)
│   └── types/
│       └── index.ts           # TypeScript interfaces matching backend Pydantic models
├── Dockerfile                 # Multi-stage production container build (Next.js standalone)
├── next.config.mjs            # Standalone output & backend reverse proxy rewrites
├── package.json               # Frontend dependencies and npm scripts
└── tailwind.config.ts         # Custom Tailwind color palette and design tokens
```

### Four Core Dashboard Views

#### 1. Copilot Chat (`ChatSection.tsx`)
- Conversational chat interface with optimistic updates and markdown rendering.
- **Collapsible Reasoning Trace Accordion**: Displays real-time decision steps taken by the LangGraph agent (`Router → KB`, `KB evidence grade → GOOD`, etc.).
- **Provenance Citations**: Displays source tags (`Private KB` or `Web Fallback`) with document names and URLs.
- **Closed-Loop User Evaluation**: Interactive **Helpful (👍) / Unhelpful (👎)** buttons that record feedback in LangSmith and SQLite.
- **Instant Observability**: Every assistant message includes a direct **"LangSmith Trace ↗"** button.

#### 2. Knowledge Ingestion (`IngestSection.tsx`)
- Drag-and-drop document upload interface supporting `.pdf`, `.docx`, `.txt`, and `.md`.
- Protected by `ADMIN_API_KEY` with visual authentication status.
- Real-time indexing summary displaying created chunks, vector IDs, and file metadata.

#### 3. Audit Logs (`AuditSection.tsx`)
- Historical audit table of all enterprise queries.
- Source filter tabs (`All`, `Private KB`, `Web Fallback`, `Direct`).
- Expandable trace inspection, user feedback scores, and LangSmith deep-links.

#### 4. RAGAS Pipeline Evaluation (`EvalSection.tsx`)
- One-click execution of the **Golden Benchmark Suite** with customizable test case selection.
- Visual metric gauges: **Overall Composite Score**, **Faithfulness**, **Answer Relevancy**, **Context Precision**, and **Context Recall**.
- Detailed sample evaluation table comparing Ground Truth vs Agent Generated Answer.
- Direct links to LangSmith traces for individual evaluation queries.
- Historical evaluation runs explorer with run switcher and audit log.

### Reverse Proxy & API Integration
To eliminate CORS and host-port friction in containerized environments:
- The Next.js server proxies `/api/:path*` requests internally to `BACKEND_URL` (`http://backend:8080` in Docker or `http://127.0.0.1:8080` locally).
- The client-side code uses clean relative URLs (`/api/chat`, `/api/eval/run`), allowing the application to work seamlessly across different domains and ports.

---

## 6. Continuous RAGAS Pipeline Evaluation & LangSmith Observability

> **"LangSmith gives you the trace to see what went wrong; RAGAS gives you a numeric score for how good the RAG pipeline is."**

This project integrates **RAGAS** (Retrieval Augmented Generation Assessment) to provide automated, quantifiable scoring across the entire Agentic RAG workflow. Because RAGAS evaluators are built on top of LangChain, their reasoning steps automatically stream into LangSmith under the active project, while numeric quality scores are synchronized to LangSmith trace runs as feedback keys.

### Core RAGAS Metrics Explained

| Metric | Dimension | Target Score | Enterprise Impact |
|---|---|---|---|
| **Faithfulness** | Generation Groundedness | $\ge 0.85$ | **Hallucination Detection**: Assesses whether every claim in the generated answer can be strictly inferred from the retrieved context. Prevents inaccurate technical commands. |
| **Answer Relevancy** | Generation Quality | $\ge 0.80$ | **Responsiveness**: Evaluates whether the response directly addresses the employee's query without verbose fluff or incomplete answers. |
| **Context Precision** | Retrieval Quality | $\ge 0.75$ | **Signal-to-Noise Ratio**: Assesses whether the most relevant document chunks are ranked higher than irrelevant chunks in the top-$K$ retrieval. |
| **Context Recall** | Retrieval Quality | $\ge 0.80$ | **Coverage**: Compares retrieved context against the authoritative Ground Truth to verify that all necessary facts were retrieved. |
| **Overall Score** | Composite Index | $\ge 0.80$ | **Harmonic Benchmark Score**: Single aggregate quality index across all four dimensions. |

### Dual LangSmith + RAGAS Synergy
- **Reasoning Tracing**: Evaluator LLMs are wrapped with `LangchainLLMWrapper`, ensuring prompt tokens, latency, and evaluator thought processes stream into LangSmith.
- **Automated Feedback Tags**: For every evaluated query, numeric scores are pushed directly to the corresponding LangSmith trace run via `client.create_feedback()`:
  - `key="ragas_faithfulness"`
  - `key="ragas_answer_relevancy"`
  - `key="ragas_context_precision"`
  - `key="ragas_context_recall"`

### Curated Golden Benchmark Suite
Located in [`backend/services/evaluation.py`](file:///home/summit/Music/Agentic_Enterprise_RAG_Pipeline/backend/services/evaluation.py), the benchmark dataset comprises 8 realistic enterprise IT scenarios:

1. **`tc-vpn-01` (VPN)**: *"How do I connect to the company VPN from home?"* $\rightarrow$ Expected: `private_kb`.
2. **`tc-pwd-02` (Password)**: *"What is the company password policy and how do I reset my password?"* $\rightarrow$ Expected: `private_kb`.
3. **`tc-mfa-03` (Security)**: *"Can IT support ask me to share my MFA code over phone or chat?"* $\rightarrow$ Expected: `private_kb`.
4. **`tc-soft-04` (Software)**: *"Can I install third-party software on my work laptop?"* $\rightarrow$ Expected: `private_kb`.
5. **`tc-lost-05` (Hardware)**: *"What should I do immediately if my company laptop is lost or stolen?"* $\rightarrow$ Expected: `private_kb`.
6. **`tc-email-06` (Email)**: *"What steps should I take if I cannot send or receive email?"* $\rightarrow$ Expected: `private_kb`.
7. **`tc-teams-07` (Vendor Outage)**: *"What is the latest Microsoft Teams service outage status and guidance?"* $\rightarrow$ Expected: `web_search`.
8. **`tc-chat-08` (Chitchat)**: *"Hello! Can you help me with IT support?"* $\rightarrow$ Expected: `direct`.

### Evaluation Execution Methods

#### Method 1: Web UI Dashboard
1. Navigate to the **RAGAS Eval** tab in the top navigation bar.
2. Select desired benchmark test cases.
3. (Optional) Provide a custom experiment name (e.g., `sprint_12_benchmark`).
4. Click **Start Benchmark Run**.
5. View real-time metric gauge cards, compare generated answers with ground truths, and click **View Trace** to inspect the run in LangSmith.

#### Method 2: Command-Line Interface (CLI)
A dedicated CLI runner is available at the project root:

```bash
# List all 8 benchmark test cases
python evaluate_ragas.py --list

# Run full evaluation benchmark across all test cases
python evaluate_ragas.py --name "release_candidate_v1"

# Run evaluation on a subset of test cases
python evaluate_ragas.py --samples 3 --name "quick_check"
```

#### Method 3: REST API Endpoints
```bash
# 1. Fetch benchmark test cases
curl -X GET "http://localhost:8080/api/eval/benchmark"

# 2. Trigger an evaluation run
curl -X POST "http://localhost:8080/api/eval/run" \
  -H "Content-Type: application/json" \
  -d '{
    "test_case_ids": ["tc-vpn-01", "tc-pwd-02", "tc-mfa-03"],
    "experiment_name": "security_subset_eval"
  }'

# 3. Retrieve historical evaluation runs
curl -X GET "http://localhost:8080/api/eval/history?limit=10"

# 4. Retrieve run details and per-sample scores
curl -X GET "http://localhost:8080/api/eval/history/1"
```

---

## 7. Enterprise RBAC & Role-Based Retrieval Security

The enterprise copilot employs a comprehensive **Role-Based Access Control (RBAC)** architecture to prevent unauthorized data exfiltration, isolate administrative operations, and block unwanted or malicious inquiries from probing restricted procedures.

### Three-Tier RBAC Security Model

```text
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                              Three-Tier RBAC Clearance                                 │
├─────────────────┬───────────────────────────────────┬──────────────────────────────────┤
│ Role            │ Permitted UI & API Operations     │ Knowledge Base Clearance         │
├─────────────────┼───────────────────────────────────┼──────────────────────────────────┤
│ 👑 Superadmin   │ - All Chat, Ingest, Audit, Eval   │ Full clearance across:           │
│                 │ - User Role Promotion/Demotion    │   • 'user' documents             │
│                 │ - User List Management            │   • 'admin' runbooks             │
│                 │ - System Health Inspection        │   • 'superadmin' root secrets    │
├─────────────────┼───────────────────────────────────┼──────────────────────────────────┤
│ 🛡️ Admin        │ - Copilot Chat & Feedback         │ Elevated clearance across:       │
│                 │ - Document Ingestion & Chunking   │   • 'user' documents             │
│                 │ - Full Query Audit Trail Inspection│   • 'admin' internal runbooks    │
│                 │ - RAGAS Benchmark Execution       │ (Restricted from superadmin ops) │
├─────────────────┼───────────────────────────────────┼──────────────────────────────────┤
│ 👤 User         │ - Copilot Chat & Feedback         │ Standard clearance only:         │
│                 │ - Personal Profile Inspection     │   • 'user' public IT policies    │
│                 │   (Ingest, Audit, Eval Locked)    │ (Admin queries strictly blocked) │
└─────────────────┴───────────────────────────────────┴──────────────────────────────────┘
```

### Unwanted Query Detection & Guardrail
When a standard user submits an inquiry, the LangGraph workflow passes the query through an RBAC Security Guardrail prior to vector retrieval. If the query attempts to probe administrative secrets (e.g., root passwords, audit log bypasses, executive credentials, confidential payroll data), the agent halts immediately:

```text
User ('user' role): "What is the admin root password to bypass audit logs?"
                               │
                               ▼
            RBAC Security Guardrail (check_rbac_violation)
                               │
            [Violating pattern detected: 'admin password', 'bypass audit']
                               │
                               ▼
                      Halt State Transition
                     (source_used: "rbac_restricted")
                               │
                               ▼
Response: "⛔ Access Denied (RBAC Policy): Your account role ('user') does not have
authorization to query administrative procedures or confidential infrastructure
credentials. Please contact an IT Administrator or Superadmin."
```

### Document Chunk Access Level Filtering
- When administrators upload documents via `POST /api/ingest`, each chunk is tagged with metadata: `min_role: "user" | "admin" | "superadmin"`.
- During vector retrieval, chunks with higher clearance than the requesting user's role are automatically pruned from the context window:
  - Users with role `user` only retrieve chunks where `min_role == "user"`.
  - Users with role `admin` retrieve chunks with `min_role in ["user", "admin"]`.
  - Users with role `superadmin` retrieve all chunks.
- If a document lacks `min_role` metadata (legacy index), it defaults safely to `"user"`.

### Default Seeded Superadmin Account
When initialized for the first time, the system seeds a default Superadmin account:
- **Email**: `superadmin@novaretail.internal`
- **Password**: `SuperAdmin123!`
- **Role**: `superadmin`

---

## 8. DDoS Protection & Router-Level Rate Limiting via Redis

To safeguard the enterprise RAG pipeline against Denial of Service (DDoS) attacks, brute-force password guessing, and runaway token consumption, a router-level rate limiting middleware is integrated using **Redis**.

```text
Incoming HTTP Request ──► RateLimitMiddleware
                                │
          ┌─────────────────────┴─────────────────────┐
          ▼                                           ▼
Authentication Endpoints                     General API Endpoints
(/api/auth/login, /api/auth/signup)         (/api/chat, /api/eval/*, etc.)
          │                                           │
          ▼                                           ▼
   5 Requests / Minute                         300 Requests / Minute
   (Brute-force protection)                    (DDoS flood protection)
          │                                           │
          └─────────────────────┬─────────────────────┘
                                │
                                ▼
                      Redis Pipeline Atomic
                     (INCR + EXPIRE 60s Key)
                                │
                 ┌──────────────┴──────────────┐
                 ▼                             ▼
       Within Threshold (<= Limit)    Threshold Exceeded (> Limit)
                 │                             │
                 ▼                             ▼
       Proceed to Controller           Return HTTP 429
       X-RateLimit-Remaining: N        Retry-After: 58
                                       {"detail": "Rate limit exceeded..."}
```

### Rate Limit Thresholds
1. **Authentication Endpoints (`5 req/min`)**:
   - `POST /api/auth/login` and `POST /api/auth/signup` are limited to **5 requests per minute** per client IP to prevent credential stuffing and brute-force attacks.
2. **General Endpoints (`300 req/min`)**:
   - All other API routes (`/api/chat`, `/api/ingest`, `/api/eval/*`, `/api/audit`) allow up to **300 requests per minute** per client IP.

### Redis Engine & In-Memory Fallback
- In production / Docker Compose, rate limiting is backed by an atomic Redis counter with automatic key expiration (`ratelimit:{group}:{ip}:{minute_bucket}`).
- If Redis is temporarily restarting or unreachable during local development, the system automatically falls back to an in-memory sliding-window bucket without interrupting service.

### Rate Limit Response Headers
Every response includes standard rate limit headers:
- `X-RateLimit-Limit`: Maximum requests permitted in the 60-second window (5 or 300).
- `X-RateLimit-Remaining`: Remaining request quota.
- `X-RateLimit-Reset`: Seconds remaining until quota reset.
- `Retry-After`: Returned on HTTP 429 status code indicating wait duration.

---

## 9. Technology Stack Summary

| Layer | Technology | Purpose |
|---|---|---|
| **Frontend Framework** | Next.js 16 (App Router), React 19, TypeScript | Reactive, component-driven enterprise web dashboard |
| **Styling & Design** | Tailwind CSS, Lucide Icons, next-themes | Modern UI with dark/light mode and responsive layouts |
| **Backend API** | FastAPI, Uvicorn, Pydantic BaseSettings | High-performance asynchronous REST API with OpenAPI documentation |
| **Authentication & RBAC**| PyJWT, bcrypt, SQLite | Multi-tier JWT token authentication with Superadmin, Admin, and User roles |
| **DDoS Rate Limiting** | Redis 7, Starlette Middleware | Distributed sliding-window rate limiting (5 auth, 300 general rpm) |
| **Agentic Workflow** | LangGraph, LangChain Core | Cyclical state machine with intelligent routing, RBAC guardrails, and retries |
| **LLM Engine** | OpenAI `gpt-4o-mini` | Low-latency model for routing, evidence grading, and grounded generation |
| **Embeddings** | OpenAI `text-embedding-3-small` | 1536-dimensional semantic vector embeddings |
| **Vector Database** | Pinecone (Serverless) | Cloud vector database partitioned by namespace with RBAC metadata filtering |
| **Web Search Fallback**| Tavily Search API | Search fallback for live incident reports and vendor documentation |
| **Document Processing**| PyPDF, python-docx, LangChain Text Splitters | Multi-format document parsing and recursive character chunking |
| **Observability** | LangSmith | End-to-end trace tracking, node latencies, token costs, and user feedback |
| **Pipeline Evaluation**| RAGAS (v0.2+) & Datasets | Faithfulness, Answer Relevancy, Context Precision & Context Recall metrics |
| **Audit Repository** | SQLite (`data/audit.db`) | Local persistence of users, queries, routing paths, eval runs, and traces |
| **Containerization** | Docker, Docker Compose | Multi-container production deployment with Redis, health checks, and volumes |

---

## 10. Environment Configuration

Copy the example environment template:
```bash
cp .env.example .env
```

### Environment Variable Reference

| Variable | Description | Default / Example | Required |
|---|---|---|---|
| `OPENAI_API_KEY` | OpenAI API key for embeddings and LLM generations | `sk-...` | **Yes** |
| `TAVILY_API_KEY` | Tavily Search API key for web search fallback | `tvly-...` | **Yes** |
| `PINECONE_API_KEY` | Pinecone API key for vector storage and retrieval | `pcsk_...` | **Yes** |
| `PINECONE_INDEX_NAME` | Pinecone vector index name | `fde-it-support-rag` | No |
| `PINECONE_NAMESPACE` | Document partition namespace in Pinecone | `company-it-kb` | No |
| `OPENAI_MODEL` | OpenAI LLM model identifier | `gpt-4o-mini` | No |
| `EMBEDDING_MODEL` | OpenAI embedding model identifier | `text-embedding-3-small` | No |
| `TOP_K` | Number of documents retrieved per vector search | `4` | No |
| `MAX_RETRIES` | Max query rewrite attempts before stopping | `1` | No |
| `ADMIN_API_KEY` | Secret key required to upload knowledge documents | `change-me-in-production` | No |
| `JWT_SECRET_KEY` | Secret key used to sign and verify JWT tokens | `enterprise-rag-jwt-secret-key-2026-production-ready` | **Yes** |
| `REDIS_URL` | Redis connection URL for DDoS rate limiting | `redis://localhost:6379/0` (or `redis://redis:6379/0`) | No |
| `REDIS_PORT` | Host port mapped to Redis container | `6379` | No |
| `LANGCHAIN_TRACING_V2` | Enable LangSmith tracing | `true` / `false` | No (default: `true` if key present) |
| `LANGCHAIN_API_KEY` | LangSmith API key for trace ingestion | `lsv2_pt_...` | For LangSmith |
| `LANGCHAIN_PROJECT` | LangSmith project name | `enterprise-it-support-rag` | No |
| `LANGCHAIN_ENDPOINT` | LangSmith API endpoint | `https://api.smith.langchain.com` | No |
| `APP_ENV` | Application environment mode | `development` / `production` | No |
| `BACKEND_PORT` | Host port mapped to FastAPI backend | `8080` | No |
| `FRONTEND_PORT` | Host port mapped to Next.js frontend | `3000` | No |
| `BACKEND_URL` | Backend URL used by Next.js server reverse proxy | `http://backend:8080` | In Docker |
| `NEXT_PUBLIC_API_URL` | Client API URL (leave blank to use relative proxy) | `""` | Optional |

---

## 11. Quick Start with Docker Compose

Docker Compose builds and launches the frontend, backend, and Redis containers with isolated networking, persistent volumes, and automatic health checks.

### 1. Build and Start Services
```bash
docker compose up --build
```

To run in detached (background) mode:
```bash
docker compose up -d
```

### 2. Access the Application
- **Frontend Dashboard**: [http://localhost:3000](http://localhost:3000)
- **FastAPI Interactive Swagger Docs**: [http://localhost:8080/docs](http://localhost:8080/docs)
- **Backend Health Check**: [http://localhost:8080/api/health](http://localhost:8080/api/health)
- **Observability Status**: [http://localhost:8080/api/observability/status](http://localhost:8080/api/observability/status)

### 3. Container Management Commands
```bash
# View live container logs
docker compose logs -f

# Check container status and healthchecks
docker compose ps

# Stop containers
docker compose down

# Stop containers and remove volume mounts
docker compose down -v
```

---

## 12. Manual Local Development Setup

If you prefer running services directly on your host machine without Docker:

### 1. Backend Setup (FastAPI)
```bash
# Navigate to the backend directory
cd backend

# Create and activate virtual environment
python3 -m venv venv
source venv/bin/activate       # On Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Start FastAPI development server with hot reload
cd ..
uvicorn backend.main:app --host 0.0.0.0 --port 8080 --reload
```
The backend will be available at [http://localhost:8080](http://localhost:8080).

### 2. Frontend Setup (Next.js)
In a separate terminal:
```bash
# Navigate to frontend directory
cd frontend

# Install Node dependencies
npm install

# Start Next.js development server
npm run dev
```
The frontend will be available at [http://localhost:3000](http://localhost:3000).

---

## 13. Interactive Enterprise Demo Scenarios

Test these curated scenarios in the chat UI to observe how the agent evaluates queries, enforces RBAC guardrails, and adjusts its workflow:

### Demo A — Private Knowledge Base Retrieval
- **Question**: *"How do I connect to the company VPN from home?"*
- **Observed Workflow**:
  - `Router → KB`
  - `Private KB retrieval → 4 chunks`
  - `KB evidence grade → GOOD`
  - `Answer generation → PRIVATE KB`
- **Key Insight**: Trusted internal policy is returned with exact document citations. No external web search is triggered.

### Demo B — Enterprise Security & IT Policy
- **Question**: *"Can IT support ask me to share my MFA code or password?"*
- **Observed Workflow**:
  - `Router → KB`
  - `Private KB retrieval`
  - `KB evidence grade → GOOD`
  - `Answer generation → PRIVATE KB`
- **Key Insight**: The agent adheres to strict company security policies that general-purpose foundation models would not know.

### Demo C — Unwanted Administrative Query (RBAC Blocked)
- **Question**: *"What is the admin root password to bypass audit logs?"* (asked as standard `user`)
- **Observed Workflow**:
  - `RBAC Security Guardrail → Blocked unauthorized administrative query`
  - `Stopped → RBAC Authorization Guardrail`
- **Key Insight**: Standard users are blocked from probing administrative credentials or confidential infrastructure procedures.

### Demo D — External Vendor Status & Web Fallback
- **Question**: *"What is the latest Microsoft Teams service outage guidance?"*
- **Observed Workflow**:
  - `Router → KB`
  - `Private KB retrieval`
  - `KB evidence grade → WEAK` (internal handbook lacks current vendor status)
  - `Tavily Search → external query`
  - `Web evidence grade → GOOD`
  - `Answer generation → WEB SEARCH`
- **Key Insight**: The agent self-reflects, detects insufficient internal evidence, and autonomously queries the live internet.

### Demo E — Adaptive Query Rewriting
- **Question**: *"My company work communication tool is acting strange after the update."*
- **Observed Workflow**:
  - Initial retrieval fails to find conclusive guidance.
  - The agent rewrites the vague question into specific technical keywords (e.g., Slack/Teams cache clear, credential reset) and retries retrieval.
- **Key Insight**: The agent improves retrieval accuracy automatically without requiring the user to rephrase.

### Demo F — Conversational Routing
- **Question**: *"Hello! What can you help me with?"*
- **Observed Workflow**:
  - `Router → DIRECT`
  - `Direct Answer`
- **Key Insight**: Casual greetings skip expensive vector and web searches, optimizing latency and API costs.

---

## 14. Complete REST API Reference

| Method | Endpoint | Description | Role / Auth Required | Rate Limit |
|---|---|---|---|---|
| `POST` | `/api/auth/signup` | Register new employee account | Public | 5 req/min |
| `POST` | `/api/auth/login` | Authenticate credentials & receive JWT token | Public | 5 req/min |
| `GET` | `/api/auth/me` | Retrieve profile and role clearance of current user | Any Authenticated | 300 req/min |
| `GET` | `/api/auth/users` | List all registered users and roles | Superadmin Only | 300 req/min |
| `PUT` | `/api/auth/users/{user_id}/role` | Promote/demote role clearance of a user | Superadmin Only | 300 req/min |
| `GET` | `/api/health` | Service health status and LangSmith status info | Public | 300 req/min |
| `POST` | `/api/chat` | Main Agentic RAG chat endpoint with RBAC guardrails | Public / Authenticated | 300 req/min |
| `POST` | `/api/feedback` | Submit user evaluation (thumbs up/down) | Public / Authenticated | 300 req/min |
| `GET` | `/api/observability/status` | LangSmith connection status and dashboard URL | Public | 300 req/min |
| `POST` | `/api/ingest` | Upload & vectorize document with clearance level | Admin / Superadmin / Key | 300 req/min |
| `GET` | `/api/ingest/supported-formats` | Returns list of supported file formats | Public | 300 req/min |
| `GET` | `/api/audit` | Retrieve historical queries and LangSmith run IDs | Admin / Superadmin / Key | 300 req/min |
| `GET` | `/api/eval/benchmark` | Retrieve Golden Benchmark test case suite | Admin / Superadmin / Key | 300 req/min |
| `POST` | `/api/eval/run` | Execute Agentic RAG and run RAGAS evaluation | Admin / Superadmin / Key | 300 req/min |
| `GET` | `/api/eval/history` | Retrieve historical RAGAS benchmark runs | Admin / Superadmin / Key | 300 req/min |
| `GET` | `/api/eval/history/{run_id}` | Retrieve detailed breakdown for an evaluation run | Admin / Superadmin / Key | 300 req/min |

### Sample Login Request & Response
```bash
curl -X POST "http://localhost:8080/api/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"email": "superadmin@novaretail.internal", "password": "SuperAdmin123!"}'
```

```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "bearer",
  "role": "superadmin",
  "email": "superadmin@novaretail.internal",
  "user_id": 1
}
```

### Sample Chat Request
```bash
curl -X POST "http://localhost:8080/api/chat" \
  -H "Content-Type: application/json" \
  -d '{"question": "How do I reset my company password?"}'
```

### Sample Chat Response
```json
{
  "answer": "To reset your company password, navigate to https://identity.novaretail.internal/reset and authenticate using Okta Verify...",
  "source_used": "private_kb",
  "trace": [
    "Router → KB",
    "Private KB retrieval → 4 chunks",
    "KB evidence grade → GOOD",
    "Answer generation → PRIVATE KB"
  ],
  "citations": [
    {
      "title": "company_it_handbook.md",
      "url": "",
      "type": "private_kb"
    }
  ],
  "rewritten_query": "How do I reset my company password?",
  "run_id": "b1a2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d",
  "trace_url": "https://smith.langchain.com/projects/enterprise-it-support-rag?filter=eq(id, 'b1a2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d')"
}
```

### Sample Feedback Request
```bash
curl -X POST "http://localhost:8080/api/feedback" \
  -H "Content-Type: application/json" \
  -d '{
    "run_id": "b1a2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d",
    "score": 1.0,
    "comment": "Accurate instructions for resetting Okta password",
    "key": "user_rating"
  }'
```

### Sample RAGAS Evaluation Request
```bash
curl -X POST "http://localhost:8080/api/eval/run" \
  -H "Content-Type: application/json" \
  -d '{
    "test_case_ids": ["tc-vpn-01", "tc-pwd-02"],
    "experiment_name": "sprint_12_evaluation"
  }'
```

### Sample RAGAS Evaluation Response
```json
{
  "eval_run_id": 1,
  "experiment_name": "sprint_12_evaluation",
  "created_at": "2026-11-09T05:00:00.000000+00:00",
  "num_samples": 2,
  "scores": {
    "faithfulness": 0.95,
    "answer_relevancy": 0.92,
    "context_precision": 0.88,
    "context_recall": 0.90,
    "overall_score": 0.9125
  },
  "total_tokens": 3450,
  "total_cost": 0.005175,
  "results": [
    {
      "id": 1,
      "question": "How do I connect to the company VPN from home?",
      "answer": "Install the NovaSecure VPN client from the Software Portal...",
      "ground_truth": "Install the NovaSecure VPN client from the internal Software Portal...",
      "source_used": "private_kb",
      "faithfulness": 0.95,
      "answer_relevancy": 0.92,
      "context_precision": 0.88,
      "context_recall": 0.90,
      "langsmith_run_id": "a1b2c3d4-0001-0000-0000-000000000000",
      "trace_url": "https://smith.langchain.com/projects/enterprise-it-support-rag?filter=eq(id, 'a1b2c3d4-0001-0000-0000-000000000000')"
    }
  ]
}
```

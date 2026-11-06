# Agentic Enterprise RAG Pipeline

An end-to-end **Forward Deployed Engineer (FDE) project** that elevates a notebook-style Agentic RAG workflow into a production-grade, highly observable enterprise product using **FastAPI, LangGraph, Pinecone, OpenAI, Tavily, Next.js 16, TypeScript, Tailwind CSS, LangSmith, and Docker Compose**.

---

## 1. Business Problem & Objective

### Customer
The 3,000-employee retail enterprise.

### Problem Statement
The internal IT team maintains a multitude of critical documents: VPN configurations, password complexity rules, MFA enrollment policies, software installation guidelines, hardware troubleshooting steps, and service-desk runbooks.

Employees still generate hundreds of repetitive, costly support tickets every week because:
- **Navigation Friction**: Staff cannot easily find the right internal runbook or policy document.
- **Search Inaccuracy**: Traditional keyword search returns noisy, irrelevant results.
- **Hallucination Risk**: Standard generative chatbots risk hallucinating inaccurate or dangerous technical instructions.
- **Knowledge Gaps**: Company internal documents can be incomplete or outdated.
- **Live Incidents**: Certain issues require real-time vendor cloud status or outage bulletins from the public internet.

### Business Goals
Deliver an enterprise-grade IT Support Copilot that:
1. **Prioritizes Private Knowledge**: Searches trusted internal documentation first.
2. **Performs Self-Reflective Evidence Grading**: Rigorously evaluates whether retrieved chunks actually answer the query before generating a response.
3. **Falls Back to Web Search Intelligently**: Leverages external search only when private documentation is inadequate.
4. **Applies Adaptive Query Rewriting**: Expands vague or poorly phrased prompts with technical keywords and retries retrieval.
5. **Generates Grounded Answers**: Supplies citations and source provenance for every answer.
6. **Maintains Full Observability & Audit Trail**: Records router decisions, grading verdicts, and execution traces in SQLite and streams telemetry to LangSmith.
7. **Supports Self-Service Knowledge Ingestion**: Authorizes IT staff to upload `.pdf`, `.docx`, `.txt`, and `.md` policies directly through the UI.

---

## 2. High-Level Architecture

```text
                               ┌────────────────────────────────┐
                               │   Employee / IT Staff (User)   │
                               └───────────────┬────────────────┘
                                               │
                                               ▼
                               ┌────────────────────────────────┐
                               │       Next.js 16 Web UI        │
                               │   (React 19, Tailwind CSS, TS) │
                               │           Port: 3000           │
                               └───────────────┬────────────────┘
                                               │
                                               │ Reverse Proxy (/api/*)
                                               ▼
                               ┌────────────────────────────────┐
                               │        FastAPI Backend         │
                               │     (Uvicorn, Python 3.11)     │
                               │           Port: 8080           │
                               └───────────────┬────────────────┘
                                               │
                                               ▼
                               ┌────────────────────────────────┐
                               │       LangGraph Workflow       │
                               │    (Stateful Agentic Graph)    │
                               └───────────────┬────────────────┘
                                               │
                     ┌─────────────────────────┴─────────────────────────┐
                     │                                                   │
                     ▼                                                   ▼
         ┌───────────────────────┐                           ┌───────────────────────┐
         │  Pinecone Vector DB   │                           │   Tavily Search API   │
         │ (Private IT Runbooks) │                           │ (External / Live Web) │
         └───────────┬───────────┘                           └───────────┬───────────┘
                     │                                                   │
                     └─────────────────────────┬─────────────────────────┘
                                               │
                                               ▼
                               ┌────────────────────────────────┐
                               │      OpenAI (gpt-4o-mini)      │
                               │   Grounded Answer Generation   │
                               └───────────────┬────────────────┘
                                               │
                     ┌─────────────────────────┴─────────────────────────┐
                     │                                                   │
                     ▼                                                   ▼
         ┌───────────────────────┐                           ┌───────────────────────┐
         │     SQLite Audit DB   │                           │  LangSmith Telemetry  │
         │    (data/audit.db)    │                           │ (Full Trace & Tokens) │
         └───────────────────────┘                           └───────────────────────┘
```

---

## 3. Backend Architecture & Deep Dive

The backend is built with **FastAPI** and **LangGraph**, providing high-concurrency asynchronous endpoints, structured logging, SQLite persistence, and LangSmith telemetry.

### Backend Directory Structure
```text
backend/
├── api/
│   ├── routes.py              # REST API route handlers (chat, ingest, health, audit, feedback)
│   └── schemas.py             # Pydantic request/response models with JSON Schema metadata
├── core/
│   ├── config.py              # Centralized Pydantic BaseSettings & environment loader
│   └── logging.py             # Structured console logging configuration
├── rag/
│   ├── state.py               # TypedDict state schema and Pydantic structured output models
│   ├── vectorstore.py         # Pinecone vector store index manager & retriever factory
│   └── workflow.py            # LangGraph StateGraph agent definition & entrypoint
├── services/
│   ├── audit.py               # SQLite audit repository with telemetry & feedback schema
│   ├── ingestion.py           # Multi-format document loader & recursive character chunker
│   └── observability.py       # LangSmith runtime setup, trace URL builder & feedback sync
├── Dockerfile                 # Container definition for the backend service
├── main.py                    # FastAPI application initialization & CORS middleware
└── requirements.txt           # Python dependency specifications
```

### Agentic RAG Workflow (LangGraph State Machine)
Unlike standard linear RAG pipelines (*Question $\rightarrow$ Retrieve $\rightarrow$ Generate*), this copilot employs an **evaluative state graph** that dynamically routes, verifies, and rewrites queries based on evidence sufficiency:

```text
                     User Question
                           │
                           ▼
                 [1] Route Question
                 /                \
      (Greeting / Chitchat)       (IT Support Query)
               │                          │
               ▼                          ▼
      Direct LLM Answer          [2] Retrieve from Pinecone
                                          │
                                          ▼
                               [3] Grade Private Evidence
                               /                        \
                        (GOOD)                            (WEAK)
                          │                                  │
                          ▼                                  ▼
                 Generate Answer                    [4] Tavily Web Search
                 from Private KB                             │
                                                             ▼
                                                    [5] Grade Web Evidence
                                                    /                    \
                                             (GOOD)                        (WEAK)
                                               │                              │
                                               ▼                              ▼
                                      Generate Answer             [6] Rewrite Query
                                      from Web Sources                        │
                                                                   Retry Private KB
                                                                              │
                                                                    Max Retries Exceeded?
                                                                    /                   \
                                                                 (No)                   (Yes)
                                                                  │                       │
                                                             Loop to [2]         Insufficient Evidence
```

#### Node-by-Node Explanation:
1. **`route_question`**: Uses `ChatOpenAI` with structured output (`RouteDecision`) to classify user intent into `kb` (IT support, technical questions, internal policies) or `direct` (greetings, pleasantries).
2. **`retrieve_kb`**: Embeds the active query using OpenAI `text-embedding-3-small` (1536 dim) and retrieves the top-$K$ most relevant document chunks from the Pinecone vector index.
3. **`grade_kb`**: Self-reflective evaluator LLM grades retrieved internal chunks as either `good` (sufficient to answer authoritatively) or `weak` (insufficient coverage).
4. **`search_web`**: If internal evidence is weak, falls back to the Tavily AI Search API to query public vendor documentation and live service status.
5. **`grade_web`**: Evaluates the external search snippets to ensure relevance and reliability before answering.
6. **`rewrite_query`**: If both internal and external evidence fail grading, rewrites the query with technical synonyms and keywords, increments the retry counter, and cycles back to vector retrieval.
7. **`generate_from_kb`**: Generates a grounded response strictly synthesized from internal documents, returning citations with filenames.
8. **`generate_from_web`**: Generates a response from external web snippets with an explicit notice that guidance originates outside the internal knowledge base.
9. **`direct_answer`**: Provides conversational responses for greetings without incurring vector database or web search latency.
10. **`insufficient`**: Gracefully stops when maximum retry limits are reached without adequate evidence, advising the user to contact the IT help desk.

### Vector Database & Ingestion Engine
- **Pinecone Serverless**: Managed vector database with automated index dimension reconciliation (1536 dimensions for `text-embedding-3-small`).
- **Supported File Types**: `.pdf` (via `pypdf`), `.docx` (via `python-docx`), `.txt`, and `.md` (via `TextLoader`).
- **Recursive Chunking**: Text is split using `RecursiveCharacterTextSplitter(chunk_size=900, chunk_overlap=120)`.
- **Admin Authentication**: Document upload endpoint (`POST /api/ingest`) requires the `X-Admin-Key` header.

---

## 4. Frontend Architecture & Deep Dive

The frontend is built using **Next.js 16 (App Router)**, **React 19**, **TypeScript**, and **Tailwind CSS**, providing an enterprise IT copilot interface.

### Frontend Directory Structure
```text
frontend/
├── src/
│   ├── app/
│   │   ├── globals.css        # Tailwind CSS directives & custom utility classes
│   │   ├── layout.tsx         # Root layout with metadata and next-themes provider
│   │   ├── page.tsx           # Main application dashboard (Chat / Ingest / Audit)
│   │   └── providers.tsx      # ThemeProvider wrapper for dark/light mode
│   ├── components/
│   │   ├── AuditSection.tsx   # Query audit table with trace views and LangSmith run links
│   │   ├── ChatSection.tsx    # Interactive chat UI, trace timeline accordion & feedback buttons
│   │   ├── HealthBadge.tsx    # Real-time backend connectivity badge with polling
│   │   ├── IngestSection.tsx  # Document upload portal with admin key authentication
│   │   ├── Navbar.tsx         # Navigation header, status indicators & external docs links
│   │   └── ThemeToggle.tsx    # Dark/light theme toggle switch
│   ├── lib/
│   │   ├── api.ts             # Type-safe API client (chat, ingest, health, audit, feedback)
│   │   └── utils.ts           # Styling helper utilities (clsx, tailwind-merge)
│   └── types/
│       └── index.ts           # TypeScript interfaces matching backend Pydantic models
├── Dockerfile                 # Multi-stage production container build (Next.js standalone)
├── next.config.mjs            # Standalone output & backend reverse proxy rewrites
├── package.json               # Frontend dependencies and npm scripts
└── tailwind.config.ts         # Custom Tailwind color palette and design tokens
```

### Core UI Modules
- **`ChatSection`**:
  - Full conversation history with responsive chat bubbles.
  - Collapsible **LangGraph Reasoning Trace** accordion showing each step taken by the agent.
  - Interactive **Helpful (👍) / Unhelpful (👎)** evaluation buttons that record feedback directly in LangSmith and SQLite.
  - Direct **"LangSmith Trace ↗"** link on assistant messages for instant observability.
  - Citation badges with external links or private file indicators.
  - Suggested starter prompts for quick testing.
- **`IngestSection`**:
  - Drag-and-drop document upload interface with file format validation.
  - Password-protected admin key input field (`X-Admin-Key`).
  - Real-time indexing summary (total chunks created, Pinecone vector IDs generated).
- **`AuditSection`**:
  - Paginated audit log table displaying historical employee queries.
  - Source categorization badges (`Private KB`, `Web Fallback`, `Direct`).
  - Expandable trace timelines showing the agent's exact decision tree.
  - Run ID display and direct LangSmith project trace links.
  - Filter logs by routing source (All / Private KB / Web / Direct).
- **`Navbar` & `HealthBadge`**:
  - Auto-polling service health badge (green pulsing when online, red alert with retry when offline).
  - Quick-access buttons for FastAPI Swagger Docs (`/docs`) and the LangSmith Dashboard.
  - Light and dark theme toggle.

### Reverse Proxy & API Integration
To eliminate CORS issues and port routing discrepancies in containerized environments:
- The Next.js server proxies all `/api/:path*` requests internally to `BACKEND_URL` (default: `http://backend:8080` in Docker or `http://127.0.0.1:8080` locally).
- The client-side application uses relative URLs (`/api/chat`, `/api/health`), allowing it to work seamlessly on any host or port without rebuilding container images.

---

## 5. Technology Stack Summary

| Layer | Technology | Purpose |
|---|---|---|
| **Frontend UI** | Next.js 16 (App Router), React 19, TypeScript | Reactive, component-driven enterprise web dashboard |
| **Styling & Icons** | Tailwind CSS, Lucide Icons, next-themes | Modern UI with dark/light mode support |
| **Backend API** | FastAPI, Uvicorn, Pydantic Settings | Asynchronous REST API with auto-generated OpenAPI documentation |
| **Agent Workflow** | LangGraph, LangChain Core | Cyclic state machine for routing, evidence grading, and retries |
| **LLM Engine** | OpenAI `gpt-4o-mini` | Low-latency model for routing, grading, rewriting, and answer generation |
| **Embeddings** | OpenAI `text-embedding-3-small` | 1536-dimensional semantic vector embeddings |
| **Vector Database** | Pinecone (Serverless) | Enterprise vector database for indexed IT handbooks and runbooks |
| **External Search** | Tavily Search API | Search fallback for live incident reports and vendor documentation |
| **Document Processing** | PyPDF, python-docx, LangChain Text Splitters | Document ingestion and recursive text chunking |
| **Observability & Tracing** | LangSmith | End-to-end trace tracking, node latencies, token costs, and user feedback |
| **Audit Logging** | SQLite (`data/audit.db`) | Local persistence of questions, routing paths, and execution traces |
| **Containerization** | Docker, Docker Compose | Multi-container production deployment with health checks and volume mounts |

---

## 6. Environment Configuration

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

## 7. Quick Start with Docker Compose (Recommended)

Docker Compose builds and launches both the frontend and backend containers with isolated networking, persistent volumes, and automatic health checks.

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

## 8. Manual Local Development Setup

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

## 9. Observability & Tracing with LangSmith

This project features native, production-grade observability powered by **LangSmith**:

```text
User Request ──► LangGraph StateGraph ──► OpenAI / Pinecone / Tavily
                        │
                        ▼ (Automatic Telemetry & Traces)
                 LangSmith Dashboard
         ├── Graph Step Transitions & Node Latencies
         ├── Router Classification Inputs & Decisions
         ├── Evidence Grading Reasoning & Confidence
         ├── Tavily Tool Call Queries & Raw Web Results
         ├── Token Usage & Model Invocation Costs
         ├── Document Ingestion & Chunk Indexing (@traceable)
         └── User Feedback Ratings (👍 / 👎 via /api/feedback)
```

### How to Enable LangSmith Tracing
1. **Get an API Key**: Sign up at [https://smith.langchain.com/](https://smith.langchain.com/) and generate an API key (`lsv2_...`).
2. **Add to `.env`**:
   ```env
   LANGCHAIN_TRACING_V2=true
   LANGCHAIN_API_KEY=lsv2_pt_your_actual_api_key_here
   LANGCHAIN_PROJECT=enterprise-it-support-rag
   LANGCHAIN_ENDPOINT=https://api.smith.langchain.com
   ```
3. **Restart Services**:
   ```bash
   docker compose up -d
   ```

### Observability Features in Action
- **Live Trace Links**: Every response generated in the Chat UI and recorded in the Audit table includes an **"Open in LangSmith"** link directing straight to that specific execution trace.
- **Node-by-Node Inspection**: Inspect individual state transitions (`route_question` $\rightarrow$ `retrieve_kb` $\rightarrow$ `grade_kb` $\rightarrow$ `search_web` $\rightarrow$ `grade_web` $\rightarrow$ `generate`).
- **Closed-Loop User Evaluation**: The Chat UI provides helpfulness buttons (👍 / 👎) that push evaluation scores and user comments back to LangSmith for prompt tuning and error analysis.
- **Ingestion Pipeline Tracing**: Parsing (`load_file`), text chunking (`chunk_documents`), and Pinecone indexing (`add_documents`) are wrapped with `@traceable` spans.

---

## 10. Interactive Classroom Demo Scenarios

Test these curated scenarios in the chat UI to observe how the agent evaluates queries and adjusts its workflow:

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

### Demo C — External Vendor Status & Web Fallback
- **Question**: *"What is the latest Microsoft Teams service outage guidance?"*
- **Observed Workflow**:
  - `Router → KB`
  - `Private KB retrieval`
  - `KB evidence grade → WEAK` (internal handbook lacks current vendor status)
  - `Tavily Search → external query`
  - `Web evidence grade → GOOD`
  - `Answer generation → WEB SEARCH`
- **Key Insight**: The agent self-reflects, detects insufficient internal evidence, and autonomously queries the live internet.

### Demo D — Adaptive Query Rewriting
- **Question**: *"My company work communication tool is acting strange after the update."*
- **Observed Workflow**:
  - Initial retrieval fails to find conclusive guidance.
  - The agent rewrites the vague question into specific technical keywords (e.g., Slack/Teams cache clear, credential reset) and retries retrieval.
- **Key Insight**: The agent improves retrieval accuracy automatically without requiring the user to rephrase.

### Demo E — Conversational Routing
- **Question**: *"Hello! What can you help me with?"*
- **Observed Workflow**:
  - `Router → DIRECT`
  - `Direct Answer`
- **Key Insight**: Casual greetings skip expensive vector and web searches, optimizing latency and API costs.

---

## 11. Knowledge Ingestion

You can upload new enterprise documents through the UI or the REST API. Supported formats: `.pdf`, `.docx`, `.txt`, `.md`.

### Via the Web UI:
1. Navigate to the **Knowledge Ingestion** tab in the dashboard.
2. Enter the configured `ADMIN_API_KEY` (default: `change-me`).
3. Drag and drop or browse for your document.
4. Click **Upload & Index Document**. The backend will parse, chunk, embed, and upsert the vectors directly into Pinecone.

### Via cURL:
```bash
curl -X POST "http://localhost:8080/api/ingest" \
  -H "X-Admin-Key: change-me" \
  -F "file=@/path/to/your/document.pdf"
```

---

## 12. REST API Reference

| Method | Endpoint | Description | Auth Required |
|---|---|---|---|
| `GET` | `/api/health` | Service health status and LangSmith status info | No |
| `POST` | `/api/chat` | Main Agentic RAG chat endpoint (returns `run_id` and `trace_url`) | No |
| `POST` | `/api/feedback` | Submit user evaluation (thumbs up/down) to LangSmith and Audit DB | No |
| `GET` | `/api/observability/status` | LangSmith connection status and dashboard URL | No |
| `POST` | `/api/ingest` | Upload and vectorize enterprise document | `X-Admin-Key` header |
| `GET` | `/api/ingest/supported-formats` | Returns list of supported file formats | No |
| `GET` | `/api/audit` | Retrieve historical queries, LangSmith run IDs, and feedback | No |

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


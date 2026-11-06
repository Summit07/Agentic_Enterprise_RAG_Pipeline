# Agentic Enterprise RAG Pipeline

An end-to-end **Forward Deployed Engineer (FDE) project** that turns a notebook-style Agentic RAG workflow into a production-grade internal product using **FastAPI, LangGraph, Pinecone, OpenAI, Tavily, Next.js 16, TypeScript, Tailwind CSS, and Docker Compose**.

---

## 1. Business Problem

### Customer
**NovaRetail**, a fictional 3,000-employee retail enterprise.

### Problem
The internal IT team maintains a multitude of critical documents: VPN instructions, password complexity rules, MFA enrollment policies, software installation guidelines, hardware troubleshooting steps, and service-desk runbooks.

Employees still generate hundreds of repetitive, costly support tickets every week because:
- They cannot easily find the right internal runbook or policy document.
- Traditional keyword search returns noisy, irrelevant results.
- Standard generative chatbots risk hallucinating inaccurate technical instructions.
- Company internal documents can be incomplete or outdated.
- Some incidents require real-time vendor cloud status or outage bulletins from the public internet.

### Example Scenarios
1. **Private Company KB Query**:
   > *"How do I connect to the company VPN from home?"*
   >
   > The answer resides inside internal IT handbooks. The system retrieves and cites internal documentation **without making external web calls**.

2. **External Vendor / Real-Time Incident Query**:
   > *"What is the latest Microsoft Teams outage guidance?"*
   >
   > Internal handbooks do not contain live outage status. The system evaluates internal evidence, recognizes insufficient coverage, triggers an external search fallback via Tavily, grades that evidence, and provides an authoritative response with external source attribution.

### Business Goal
Deliver an enterprise-grade IT Support Copilot that:
1. **Prioritizes Private Knowledge**: Searches trusted internal documentation first.
2. **Performs Self-Reflective Evidence Grading**: Rigorously evaluates whether retrieved chunks actually answer the query.
3. **Falls Back to Web Search Intelligently**: Leverages external search only when private documentation is inadequate.
4. **Applies Adaptive Query Rewriting**: Expands vague or poorly phrased prompts with technical keywords and retries retrieval.
5. **Generates Grounded Answers**: Supplies citations and source provenance for every answer.
6. **Maintains Full Observability & Audit Trail**: Records router decisions, grading verdicts, and execution traces in SQLite.
7. **Supports Self-Service Knowledge Ingestion**: Authorizes IT staff to upload `.pdf`, `.docx`, `.txt`, and `.md` policies directly through the UI.

---

## 2. Why This Is an FDE Project

A Forward Deployed Engineer (FDE) bridges the gap between machine learning prototypes and customer-ready software solutions:

```text
Customer Problem (Ticket overload, lost documentation, hallucinations)
      ↓
Discovery & Requirements (Private KB preference, auditability, web fallback)
      ↓
Solution Architecture (Decoupled Next.js frontend + FastAPI + LangGraph state machine)
      ↓
Data & Vector Integration (Recursive chunking + OpenAI Embeddings + Pinecone)
      ↓
Agentic RAG Engine (LangGraph cyclic graph with routing, grading, and rewrites)
      ↓
API Design & Security (RESTful endpoints, X-Admin-Key authorization, CORS)
      ↓
Modern User Interface (Next.js 16 App Router, Tailwind CSS, live trace inspector)
      ↓
Production Packaging (Docker Compose multi-service containerization)
      ↓
Observe & Improve (SQLite audit trail of queries, routes, and execution paths)
```

---

## 3. Architecture Overview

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
                                               │ HTTP / Reverse Proxy (/api/*)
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
                                               ▼
                               ┌────────────────────────────────┐
                               │     SQLite Audit Database      │
                               │        (data/audit.db)         │
                               └────────────────────────────────┘
```

---

## 4. Agentic RAG Workflow

Unlike standard linear RAG pipelines (*Question $\rightarrow$ Retrieve $\rightarrow$ Generate*), this copilot employs an **evaluative state graph** that decides its next action dynamically based on evidence quality:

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

---

## 5. Technology Stack

| Layer | Technology | Description |
|---|---|---|
| **Frontend UI** | Next.js 16, React 19, Tailwind CSS, TypeScript, Lucide Icons | Responsive chat interface, trace timeline visualizer, document ingestion portal, and audit table |
| **Backend API** | FastAPI, Uvicorn, Pydantic Settings | Asynchronous REST API, Swagger/OpenAPI documentation, and file upload validation |
| **Agent Workflow** | LangGraph, LangChain Core | Cyclic state machine handling routing, grading, query rewrites, and retry guards |
| **LLM Engine** | OpenAI `gpt-4o-mini` | Fast, cost-efficient model for routing, evidence grading, rewriting, and answer generation |
| **Embedding Model** | OpenAI `text-embedding-3-small` | 1536-dimensional semantic vector embeddings |
| **Vector Database** | Pinecone | Managed serverless vector store for enterprise IT documents and policies |
| **External Search** | Tavily Search API | AI-optimized search engine fallback for vendor status and external knowledge |
| **Document Processing** | PyPDF, python-docx, LangChain Text Splitters | Recursive character chunking for PDF, Word, Markdown, and plain text files |
| **Observability & Tracing** | LangSmith, LangChain Tracing V2 | End-to-end graph tracing, token & latency monitoring, node inspection, and evaluation feedback |
| **Audit Logging** | SQLite (`data/audit.db`) | Local persistence of questions, routing paths, sources used, and step-by-step traces |
| **Containerization** | Docker, Docker Compose | Multi-stage production container builds and orchestrated service deployment |

---

## 6. Project Structure

```text
Agentic_Enterprise_RAG_Pipeline/
├── backend/
│   ├── api/
│   │   ├── routes.py              # Chat, ingestion, audit, and health API endpoints
│   │   └── schemas.py             # Pydantic request and response schemas
│   ├── core/
│   │   ├── config.py              # Environment configuration & Pydantic BaseSettings
│   │   └── logging.py             # Structured logging configuration
│   ├── rag/
│   │   ├── state.py               # LangGraph state schema & grading models
│   │   ├── vectorstore.py         # Pinecone index initialization & retriever logic
│   │   └── workflow.py            # Complete Agentic RAG graph definition
│   ├── services/
│   │   ├── audit.py               # SQLite audit trail initialization and querying
│   │   ├── ingestion.py           # Document parsers (PDF, DOCX, TXT, MD) and chunker
│   │   └── observability.py       # LangSmith client setup, tracing & user feedback
│   ├── Dockerfile                 # Backend container Dockerfile
│   ├── main.py                    # FastAPI application entrypoint & CORS setup
│   └── requirements.txt           # Python backend dependencies
│
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   │   ├── globals.css        # Tailwind CSS styles and custom styling
│   │   │   ├── layout.tsx         # Next.js root layout with theme provider
│   │   │   ├── page.tsx           # Main application dashboard (Chat / Ingest / Audit)
│   │   │   └── providers.tsx      # Dark/Light theme providers (next-themes)
│   │   ├── components/
│   │   │   ├── AuditSection.tsx   # Visual audit trail table
│   │   │   ├── ChatSection.tsx    # Interactive chat UI with live trace viewer
│   │   │   ├── HealthBadge.tsx    # Real-time backend connectivity badge
│   │   │   ├── IngestSection.tsx  # Document upload portal with admin key auth
│   │   │   ├── Navbar.tsx         # Application navigation header
│   │   │   └── ThemeToggle.tsx    # Light / dark theme toggle
│   │   ├── lib/
│   │   │   ├── api.ts             # API client methods (chat, health, ingest, audit)
│   │   │   └── utils.ts           # CSS class merging utility
│   │   └── types/
│   │       └── index.ts           # TypeScript interfaces and response types
│   ├── Dockerfile                 # Multi-stage production Next.js Dockerfile
│   ├── next.config.mjs            # Standalone build config & backend reverse proxy
│   ├── package.json               # Frontend dependencies and npm scripts
│   └── tailwind.config.ts         # Tailwind CSS styling configuration
│
├── data/
│   ├── audit.db                   # SQLite query audit database
│   └── sample_kb/                 # Default enterprise knowledge base Markdown files
│       ├── company_it_handbook.md
│       └── service_desk_runbook.md
│
├── uploads/                       # Uploaded document storage directory
├── .dockerignore                  # Docker build context exclusion rules
├── .env.example                   # Environment variable template
├── docker-compose.yml             # Orchestration for frontend & backend services
├── Dockerfile                     # Root backend Dockerfile
└── README.md                      # Comprehensive project documentation
```

---

## 7. Environment Configuration

Copy the example environment file and configure your API credentials:

```bash
cp .env.example .env
```

### Environment Variable Reference

| Variable | Description | Default / Example | Required |
|---|---|---|---|
| `OPENAI_API_KEY` | OpenAI API key for LLM generation and vector embeddings | `sk-...` | **Yes** |
| `TAVILY_API_KEY` | Tavily Search API key for web search fallback | `tvly-...` | **Yes** |
| `PINECONE_API_KEY` | Pinecone API key for vector storage and retrieval | `pcsk_...` | **Yes** |
| `PINECONE_INDEX_NAME` | Target Pinecone vector index name | `fde-it-support-rag` | No (default provided) |
| `PINECONE_NAMESPACE` | Document partition namespace in Pinecone | `company-it-kb` | No (default provided) |
| `OPENAI_MODEL` | OpenAI LLM model for routing, grading, and answering | `gpt-4o-mini` | No (default provided) |
| `EMBEDDING_MODEL` | OpenAI embedding model for vectorization | `text-embedding-3-small` | No (default provided) |
| `TOP_K` | Number of documents retrieved per search | `4` | No (default: `4`) |
| `MAX_RETRIES` | Max adaptive query rewrite attempts before stopping | `1` | No (default: `1`) |
| `ADMIN_API_KEY` | Secret key required to upload knowledge documents | `change-me-in-production` | No (default: `change-me`) |
| `LANGCHAIN_TRACING_V2` | Enable LangSmith tracing | `true` / `false` | No (default: `true` when API key provided) |
| `LANGCHAIN_API_KEY` | LangSmith API key for trace ingestion | `lsv2_...` | For LangSmith |
| `LANGCHAIN_PROJECT` | LangSmith project name | `enterprise-it-support-rag` | No (default provided) |
| `LANGCHAIN_ENDPOINT` | LangSmith API endpoint | `https://api.smith.langchain.com` | No (default provided) |
| `APP_ENV` | Application environment mode | `development` / `production` | No (default: `development`) |
| `BACKEND_PORT` | Host port mapped to FastAPI backend | `8080` | No (default: `8080`) |
| `FRONTEND_PORT` | Host port mapped to Next.js frontend | `3000` | No (default: `3000`) |
| `BACKEND_URL` | Backend URL used by Next.js server reverse proxy | `http://backend:8080` | In Docker Compose |
| `NEXT_PUBLIC_API_URL` | Client API URL (leave blank to use relative proxy) | `""` | Optional |

---

## 8. Quick Start with Docker Compose (Recommended)

Docker Compose builds and launches both the Next.js frontend and FastAPI backend containers with isolated networking, persistent volumes, and automatic health checks.

### 1. Build and start containers

```bash
docker compose up --build
```

To run in detached (background) mode:

```bash
docker compose up -d
```

### 2. Access the Application

- **Frontend User Interface**: [http://localhost:3000](http://localhost:3000)
- **FastAPI Interactive Swagger Docs**: [http://localhost:8080/docs](http://localhost:8080/docs)
- **Backend Health Check**: [http://localhost:8080/api/health](http://localhost:8080/api/health)

### 3. Container Management Commands

```bash
# View real-time container logs
docker compose logs -f

# Check status of running services
docker compose ps

# Stop containers
docker compose down

# Stop containers and remove volume mounts
docker compose down -v
```

---

## 9. Manual Local Development Setup

If you prefer running services directly on your host machine without Docker:

### 1. Backend Setup

```bash
# Navigate to the backend directory
cd backend

# Create and activate virtual environment
python3 -m venv venv
source venv/bin/activate       # On Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Run FastAPI development server with hot reload
cd ..
uvicorn backend.main:app --host 0.0.0.0 --port 8080 --reload
```

The backend will be available at [http://localhost:8080](http://localhost:8080).

### 2. Frontend Setup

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

## 12. Observability & Tracing with LangSmith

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

### Enabling LangSmith Tracing

1. **Get an API Key**: Sign up at [https://smith.langchain.com/](https://smith.langchain.com/) and create a free personal API key (`lsv2_...`).
2. **Add to `.env`**:
   ```env
   LANGCHAIN_TRACING_V2=true
   LANGCHAIN_API_KEY=lsv2_pt_your_actual_api_key_here
   LANGCHAIN_PROJECT=enterprise-it-support-rag
   LANGCHAIN_ENDPOINT=https://api.smith.langchain.com
   ```
3. **Run or restart the system**:
   ```bash
   docker compose up -d
   ```

### Observability Features in Action

- **Live Trace Links**: Every response generated in the Chat UI and logged in the Audit table includes an **"Open in LangSmith"** link directing straight to that specific execution trace.
- **Node-by-Node Inspection**: Inspect individual state transitions (`route_question` $\rightarrow$ `retrieve_kb` $\rightarrow$ `grade_kb` $\rightarrow$ `search_web` $\rightarrow$ `grade_web` $\rightarrow$ `generate`).
- **Closed-Loop User Evaluation**: The Chat UI provides helpfulness buttons (👍 / 👎) that immediately push evaluation scores and user comments back to LangSmith for prompt tuning and error analysis.
- **Ingestion Pipeline Tracing**: Parsing (`load_file`), text chunking (`chunk_documents`), and Pinecone indexing (`add_documents`) are wrapped with `@traceable` spans.

---

## 13. REST API Reference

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
  -d '{"question": "How do I reset my password?"}'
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
  "rewritten_query": "How do I reset my password?",
  "run_id": "b1a2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d",
  "trace_url": "https://smith.langchain.com/projects/enterprise-it-support-rag?filter=eq(id, 'b1a2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d')"
}
```

---

## 14. License

Distributed under the **Apache 2.0 License**. See `LICENSE` for details.


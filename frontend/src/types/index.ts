export interface CitationItem {
  title: string;
  url?: string;
  type: string;
}

export interface ChatRequest {
  question: string;
}

export interface ChatResponse {
  answer: string;
  source_used: string;
  trace: string[];
  citations: CitationItem[];
  rewritten_query: string;
  run_id?: string;
  trace_url?: string;
}

export interface IngestResponse {
  message: string;
  file: string;
  chunks: number;
  ids_created: number;
}

export interface SupportedFormatsResponse {
  supported_formats: string[];
}

export interface HealthResponse {
  status: string;
  service: string;
  environment: string;
  version: string;
  langsmith_enabled?: boolean;
  langsmith_project?: string;
  langsmith_url?: string;
}

export interface AuditLogEntry {
  id: number;
  created_at: string;
  question: string;
  source_used: string;
  trace: string[];
  run_id?: string;
  trace_url?: string;
  feedback_score?: number;
  feedback_comment?: string;
}

export interface AuditLogResponse {
  total: number;
  logs: AuditLogEntry[];
}

export interface FeedbackRequest {
  run_id: string;
  score: number;
  comment?: string;
  key?: string;
}

export interface FeedbackResponse {
  status: string;
  run_id: string;
  recorded_in_langsmith: boolean;
  recorded_in_audit_db: boolean;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  source_used?: string;
  citations?: CitationItem[];
  trace?: string[];
  rewritten_query?: string;
  run_id?: string;
  trace_url?: string;
  userFeedback?: "helpful" | "unhelpful";
  isError?: boolean;
}

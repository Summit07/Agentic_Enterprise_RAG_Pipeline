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
}

export interface AuditLogEntry {
  id: number;
  created_at: string;
  question: string;
  source_used: string;
  trace: string[];
}

export interface AuditLogResponse {
  total: number;
  logs: AuditLogEntry[];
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
  isError?: boolean;
}


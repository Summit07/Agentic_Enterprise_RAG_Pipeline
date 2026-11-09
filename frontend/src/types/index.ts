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

// ---------------------------------------------------------------------------
// RAGAS Evaluation Types
// ---------------------------------------------------------------------------
export interface RagasMetricScores {
  faithfulness: number;
  answer_relevancy: number;
  context_precision: number;
  context_recall: number;
  overall_score: number;
}

export interface BenchmarkTestCase {
  id: string;
  category: string;
  question: string;
  ground_truth: string;
  expected_source: string;
}

export interface EvalSampleResult {
  id: number;
  question: string;
  answer: string;
  ground_truth: string;
  source_used: string;
  faithfulness: number;
  answer_relevancy: number;
  context_precision: number;
  context_recall: number;
  langsmith_run_id?: string;
  trace_url?: string;
}

export interface EvalRunResponse {
  eval_run_id: number;
  experiment_name: string;
  created_at: string;
  num_samples: number;
  scores: RagasMetricScores;
  total_tokens: number;
  total_cost: number;
  results: EvalSampleResult[];
}

export interface EvalHistoryItem {
  id: number;
  created_at: string;
  experiment_name: string;
  num_samples: number;
  faithfulness: number;
  answer_relevancy: number;
  context_precision: number;
  context_recall: number;
  overall_score: number;
  total_tokens: number;
  total_cost: number;
}

export interface EvalHistoryResponse {
  total: number;
  runs: EvalHistoryItem[];
}

export interface TriggerEvalRequest {
  test_case_ids?: string[];
  experiment_name?: string;
}

// ---------------------------------------------------------------------------
// Authentication & RBAC Types
// ---------------------------------------------------------------------------
export type UserRole = "superadmin" | "admin" | "user";

export interface User {
  id: number;
  email: string;
  role: UserRole;
  created_at?: string;
  is_active?: boolean;
}

export interface SignupRequest {
  email: string;
  password: string;
  role?: UserRole;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  role: UserRole;
  email: string;
  user_id: number;
}

export interface UserListResponse {
  total: number;
  users: User[];
}

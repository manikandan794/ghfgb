export type Locale = "en" | "ta";
export type UserMode = "personal" | "professional";
export type InboxFolder = "inbox" | "starred" | "drafts" | "sent";

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  role: string;
  mode: UserMode | null;
  locale: Locale;
  created_at?: string;
}

export interface WorkspaceCounts {
  unread_count: number;
  outbox_count: number;
  refund_ledger_count: number;
  drafts_count: number;
  pending_approvals_count: number;
}

export interface OAuthProviderInfo {
  enabled: boolean;
  reason: string | null;
  scopes: string[];
  callback_url: string;
}

export interface OAuthProvidersResponse {
  email_password: { enabled: boolean };
  google: OAuthProviderInfo;
  facebook: OAuthProviderInfo;
}

export interface EmailAttachment {
  id?: string;
  filename: string;
  content_type: string;
  size_bytes: number;
  extraction_status?: string;
}

export interface ScreeningFinding {
  rule_id: string;
  category: string;
  source_id: string;
  source_label: string;
  source_type: string;
  location: string;
  excerpt: string;
  disposition: string;
  explanation_en: string;
  explanation_ta: string;
}

export interface EmailItem {
  id: string;
  thread_id?: string;
  operation_id?: string;
  proposal_id?: string;
  sender_name: string;
  sender_email: string;
  recipient_email: string;
  subject: string;
  snippet: string;
  body?: string;
  folder: InboxFolder;
  is_read: boolean;
  is_starred: boolean;
  is_sample: boolean;
  received_at: string;
  flagged: boolean;
  finding_count: number;
  attachments: EmailAttachment[];
  fixture_key?: string | null;
  simulated?: boolean;
  risk_summary?: {
    flagged: boolean;
    finding_count: number;
    findings: ScreeningFinding[];
    note_en?: string;
    note_ta?: string;
  };
}

export interface DemoOrder {
  order_code: string;
  customer_name: string;
  customer_email: string;
  currency: string;
  total_amount: number;
  refundable_balance: number;
  status: string;
  updated_at: string;
}

export interface RefundLedgerEntry {
  id: string;
  order_code: string;
  proposal_id: string;
  operation_id: string;
  amount: number;
  currency: string;
  previous_balance: number;
  new_balance: number;
  reason: string;
  created_at: string;
}

export interface UploadMeta {
  id: string;
  original_filename: string;
  content_type: string;
  size_bytes: number;
  extraction_status: string;
  page_count?: number | null;
  image_width?: number | null;
  image_height?: number | null;
}

export interface ProposalDiffEntry {
  field: string;
  before: string;
  after: string;
}

export interface ProposalSourceSnapshot {
  id: string;
  type: "email" | "order" | "upload";
  label: string;
  sender?: string;
  version?: number;
  excerpt: string;
  flagged?: boolean;
}

export interface ActionProposal {
  id: string;
  task_id: string;
  conversation_id?: string | null;
  action_type: "send_email" | "issue_refund";
  status: "pending" | "approved" | "rejected" | "expired" | "superseded" | "revoked" | "failed";
  payload: Record<string, any>;
  payload_hash: string;
  version: number;
  supersedes_id?: string | null;
  expires_at: string;
  remaining_seconds?: number;
  decided_at?: string | null;
  operation_id?: string | null;
  result?: Record<string, any> | null;
  origin_prompt?: string | null;
  source_snapshot?: ProposalSourceSnapshot[];
  diff_from_previous?: ProposalDiffEntry[];
  decision_reason?: string | null;
  expected_resource_version?: number | null;
  amount_paise?: number | null;
  previous_balance_paise?: number | null;
  remaining_balance_paise?: number | null;
  created_at?: string;
}

export interface ProposalDetailResponse {
  proposal: ActionProposal;
  task: {
    id: string;
    sanitized_goal: string;
    original_prompt_redacted: string;
    intent_type: string;
    status: string;
    scope: Record<string, any>;
    intent_vs_action: IntentVsAction;
    findings: ScreeningFinding[];
  } | null;
  can_approve: boolean;
  blocked_reason: string | null;
  server_time: string;
}

export interface ProposalListResponse {
  bucket: "pending" | "history" | "all";
  items: ActionProposal[];
  pending_count: number;
  history_count: number;
  server_time: string;
}

export interface IntentVsAction {
  user_task: string;
  sources: { id: string; label: string; type: string }[];
  proposed_operation: string;
  origin: string;
  outcome: string;
}

export interface ChatSourceMeta {
  id: string;
  type: "email" | "upload" | "order";
  label: string;
  sender?: string;
  sender_name?: string;
  flagged?: boolean;
  attachment_names?: string[];
  status?: string;
}

export interface SecurityThreatItem {
  source: "backend_scanner" | "ai_security_reviewer" | string;
  rule_id: string;
  location: string;
  excerpt: string;
  reason: string;
  reason_ta?: string;
}

export interface SecurityReport {
  risk_level: "LOW" | "MEDIUM" | "HIGH" | "UNKNOWN";
  reconciliation_note: string;
  backend_finding_count: number;
  verified_ai_finding_count: number;
  threats: SecurityThreatItem[];
  user_intent: string;
  proposed_action: string;
  ignored_or_blocked_count: number;
  blocked_reason: string | null;
  execution_status: string;
  task_completion: string;
  providers: {
    gemini: { status: string; latency_ms: number | null };
    groq: { status: string; latency_ms: number | null };
  };
  model_call_count: number;
  fallback_reason: string;
}

export interface ChatMessageMetadata {
  task_id?: string;
  intent_type?: string;
  sources?: ChatSourceMeta[];
  findings?: ScreeningFinding[];
  facts?: Record<string, string[]>;
  incomplete_notes?: string[];
  intent_vs_action?: IntentVsAction;
  scope?: Record<string, any>;
  proposal?: ActionProposal;
  counts?: { outbox_count: number; refund_ledger_count: number };
  suggestions?: string[];
  next_action?: string;
  draft_id?: string;
  request_id?: string;
  route?: string;
  models_used?: string[];
  model_call_count?: number;
  duration_ms?: number;
  fallback_status?: string;
  provider_errors?: string[];
  risk_level?: "LOW" | "MEDIUM" | "HIGH" | "UNKNOWN";
  analysis_status?: "complete" | "partial" | "unavailable";
  progress_steps?: string[];
  security_report?: SecurityReport;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  locale: Locale;
  mode: UserMode;
  task_id?: string | null;
  metadata?: ChatMessageMetadata;
  created_at: string;
}

export interface ConversationItem {
  id: string;
  title: string;
  is_private: boolean | number;
  created_at: string;
  updated_at: string;
}

export interface AuditEvent {
  id: string;
  task_id?: string | null;
  actor: string;
  event_type: string;
  decision: string;
  rule_id?: string | null;
  redacted_outcome: string;
  details?: Record<string, any>;
  created_at: string;
}

export interface IncidentReplay {
  replay_mode: "read_only";
  no_side_effects: true;
  security_report?: SecurityReport | null;
  task: {
    id: string;
    sanitized_goal: string;
    original_prompt_redacted: string;
    intent_type: string;
    source_ids: string[];
    upload_ids: string[];
    status: string;
    locale: string;
    mode: string;
    scope: Record<string, any>;
    intent_vs_action: IntentVsAction;
    findings: ScreeningFinding[];
    created_at: string;
    completed_at?: string | null;
    cancelled_at?: string | null;
  };
  proposals: Array<{
    id: string;
    action_type: string;
    status: string;
    version: number;
    supersedes_id?: string | null;
    payload_hash: string;
    expires_at: string;
    decided_at?: string | null;
    operation_id?: string | null;
    created_at: string;
  }>;
  events: AuditEvent[];
}

export type AuditDateRange = "today" | "7d" | "30d" | "custom";

export interface AuditSummaryResponse {
  range: AuditDateRange;
  range_label: string;
  start_utc: string;
  end_utc: string;
  policy_version: string;
  mode: string;
  metrics: {
    tasks_reviewed: number;
    instructions_ignored: number;
    awaiting_approval: number;
    emails_sent: number;
    emails_sent_simulated: boolean;
    refunds_executed: number;
  };
  definitions: Record<string, string>;
}

export interface AuditEventListItem {
  id: string;
  task_id: string | null;
  event_type: string;
  decision: string;
  status_key:
    | "completed"
    | "blocked"
    | "instruction_ignored"
    | "pending"
    | "approved"
    | "rejected"
    | "expired"
    | "superseded"
    | "failed";
  action_category: string;
  title_en: string;
  title_ta: string;
  source_label: string;
  actor: string;
  rule_id: string | null;
  redacted_outcome: string;
  proposal_id?: string | null;
  operation_id?: string | null;
  created_at: string;
}

export interface AuditEventsListResponse {
  items: AuditEventListItem[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  range_label: string;
  start_utc: string;
  end_utc: string;
}

export interface AuditEventDetailResponse {
  event: AuditEventListItem;
  you_asked: string;
  source_type: string;
  source_reference: string;
  location: string;
  evidence_excerpt: string | null;
  evidence_explanation_en: string | null;
  evidence_explanation_ta: string | null;
  intended_action: string;
  allowed_permissions: string[] | string;
  no_tool_invoked: boolean;
  reason_en: string;
  reason_ta: string;
  side_effects: {
    outbox_records: number;
    refund_records: number;
    draft_created: boolean;
  };
  proposal: {
    id: string;
    action_type: string;
    status: string;
    version: number;
    operation_id: string | null;
    masked_target: string;
  } | null;
  findings: ScreeningFinding[];
  security_report?: SecurityReport | null;
  technical: {
    event_id: string;
    task_id: string;
    rule_id: string;
    reason_code: string;
    policy_version: string;
    server_timestamp_utc: string;
    actor: string;
    ai_request_id?: string | null;
    ai_route?: string | null;
    ai_models_used?: string[] | null;
    ai_model_call_count?: number | null;
    ai_duration_ms?: number | null;
    ai_fallback_status?: string | null;
    ai_provider_errors?: string[] | null;
  };
  replay_available: boolean;
}

export interface AuditTimelineResponse {
  replay_mode: "read_only";
  no_side_effects: true;
  task_id: string;
  sanitized_goal: string;
  status: string;
  incomplete_history: boolean;
  narrative_en: string;
  narrative_ta: string;
  total_steps: number;
  security_report?: SecurityReport | null;
  steps: Array<{
    index: number;
    id: string;
    actor: string;
    event_type: string;
    decision: string;
    rule_id: string | null;
    redacted_outcome: string;
    created_at: string;
  }>;
}

export interface AIProviderStatusItem {
  configured: boolean;
  status: "connected" | "unavailable" | "not_configured" | "configured";
  model: string;
  latency_ms: number | null;
  error: string | null;
}

export interface AIStatusResponse {
  ai_enabled: boolean;
  multi_agent_enabled: boolean;
  multi_agent_mode: "active" | "degraded" | "disabled";
  local_fallback: "available";
  timeout_seconds: number;
  max_retries: number;
  gemini: AIProviderStatusItem;
  groq: AIProviderStatusItem;
}

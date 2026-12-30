import type {
  ActionProposal,
  AIStatusResponse,
  AuditDateRange,
  AuditEvent,
  AuditEventDetailResponse,
  AuditEventsListResponse,
  AuditSummaryResponse,
  AuditTimelineResponse,
  ChatMessage,
  ConversationItem,
  DemoOrder,
  EmailItem,
  InboxFolder,
  IncidentReplay,
  Locale,
  OAuthProvidersResponse,
  ProposalDetailResponse,
  ProposalListResponse,
  RefundLedgerEntry,
  UploadMeta,
  UserMode,
  UserProfile,
  WorkspaceCounts,
} from "@/types/api";

function getCookie(name: string): string | null {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = document.cookie.match(new RegExp(`(?:^|; )${escaped}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

let memoryCsrfToken: string | null = null;

export function setCsrfToken(token: string | null) {
  memoryCsrfToken = token;
}

async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || "GET").toUpperCase();
  const headers = new Headers(options.headers || {});
  if (options.body && !(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (["POST", "PATCH", "PUT", "DELETE"].includes(method)) {
    const csrf = memoryCsrfToken || getCookie("safeagent_csrf");
    if (csrf) headers.set("X-CSRF-Token", csrf);
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: "same-origin",
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (typeof data?.detail === "string") message = data.detail;
      else if (data?.detail?.message) message = data.detail.message;
    } catch {
      // ignore parse errors
    }
    const err = new Error(message) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  return (await res.json()) as T;
}

export const api = {
  health: () => apiFetch<{ status: string; mode: string; gemini_integrated: boolean; groq_integrated?: boolean; multi_agent_mode?: string }>("/api/health"),

  getAiStatus: () => apiFetch<AIStatusResponse>("/api/ai/status"),

  testAiConnections: () => apiFetch<AIStatusResponse>("/api/ai/test", { method: "POST" }),

  getProviders: () => apiFetch<OAuthProvidersResponse>("/api/auth/providers"),

  me: async () => {
    const data = await apiFetch<{ user: UserProfile; csrf_token: string; counts: WorkspaceCounts }>("/api/auth/me");
    setCsrfToken(data.csrf_token);
    return data;
  },

  login: async (email: string, password: string) => {
    const data = await apiFetch<{ user: UserProfile; csrf_token: string }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    setCsrfToken(data.csrf_token);
    return data;
  },

  register: async (full_name: string, email: string, password: string, locale: Locale) => {
    const data = await apiFetch<{ user: UserProfile; csrf_token: string }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ full_name, email, password, locale }),
    });
    setCsrfToken(data.csrf_token);
    return data;
  },

  logout: async () => {
    await apiFetch<{ status: string }>("/api/auth/logout", { method: "POST" });
    setCsrfToken(null);
  },

  updatePreferences: (patch: { mode?: UserMode; locale?: Locale }) =>
    apiFetch<{ mode: UserMode | null; locale: Locale }>("/api/preferences", {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),

  listInbox: (params: { folder?: InboxFolder; q?: string; flagged_only?: boolean; unread_only?: boolean } = {}) => {
    const qs = new URLSearchParams();
    if (params.folder) qs.set("folder", params.folder);
    if (params.q) qs.set("q", params.q);
    if (params.flagged_only) qs.set("flagged_only", "true");
    if (params.unread_only) qs.set("unread_only", "true");
    return apiFetch<{
      folder: InboxFolder;
      items: EmailItem[];
      counts: WorkspaceCounts;
      demo_orders: DemoOrder[];
      refund_ledger: RefundLedgerEntry[];
    }>(`/api/inbox?${qs.toString()}`);
  },

  getEmail: (id: string) => apiFetch<EmailItem>(`/api/inbox/${encodeURIComponent(id)}`),

  patchEmail: (id: string, patch: { is_read?: boolean; is_starred?: boolean; subject?: string; body?: string }) =>
    apiFetch<{ email: EmailItem; counts: WorkspaceCounts }>(`/api/inbox/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),

  receiveSampleEmail: () =>
    apiFetch<{ email: EmailItem; counts: WorkspaceCounts }>("/api/inbox/sample", { method: "POST" }),

  pasteEmail: (payload: { sender_name: string; sender_email: string; subject: string; body: string }) =>
    apiFetch<{ email: EmailItem; counts: WorkspaceCounts }>("/api/inbox/paste", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  resetDemo: () =>
    apiFetch<{ status: string; counts: WorkspaceCounts }>("/api/inbox/reset", { method: "POST" }),

  uploadFile: (file: File, conversationId?: string | null) => {
    const fd = new FormData();
    fd.append("file", file);
    if (conversationId) fd.append("conversation_id", conversationId);
    return apiFetch<{ upload: UploadMeta }>("/api/uploads", {
      method: "POST",
      body: fd,
    });
  },

  listConversations: (q = "") =>
    apiFetch<{ items: ConversationItem[] }>(`/api/conversations${q ? `?q=${encodeURIComponent(q)}` : ""}`),

  getConversation: (id: string) =>
    apiFetch<{ conversation: ConversationItem; messages: ChatMessage[] }>(
      `/api/conversations/${encodeURIComponent(id)}`,
    ),

  renameConversation: (id: string, title: string) =>
    apiFetch<{ id: string; title: string }>(`/api/conversations/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify({ title }),
    }),

  deleteConversation: (id: string) =>
    apiFetch<{ status: string; audit_retained: boolean }>(`/api/conversations/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),

  sendChat: (
    payload: {
      conversation_id?: string | null;
      request_id?: string;
      prompt: string;
      locale: Locale;
      mode: UserMode;
      selected_email_ids: string[];
      upload_ids: string[];
      is_private?: boolean;
    },
    signal?: AbortSignal,
  ) =>
    apiFetch<{
      conversation_id: string;
      user_message: ChatMessage;
      assistant_message: ChatMessage;
      counts: WorkspaceCounts;
    }>("/api/chat", {
      method: "POST",
      body: JSON.stringify(payload),
      signal,
    }),

  listProposals: (params: { bucket?: "pending" | "history" | "all"; action_type?: string; status?: string; q?: string } = {}) => {
    const qs = new URLSearchParams();
    if (params.bucket) qs.set("bucket", params.bucket);
    if (params.action_type) qs.set("action_type", params.action_type);
    if (params.status) qs.set("status", params.status);
    if (params.q) qs.set("q", params.q);
    return apiFetch<ProposalListResponse>(`/api/proposals?${qs.toString()}`);
  },

  getProposal: (id: string) =>
    apiFetch<ProposalDetailResponse>(`/api/proposals/${encodeURIComponent(id)}`),

  getProposalReceipt: (id: string) =>
    apiFetch<{
      id: string;
      status: string;
      version: number;
      operation_id: string | null;
      decided_at: string | null;
      decision_reason: string | null;
      result: Record<string, any> | null;
      server_time: string;
    }>(`/api/proposals/${encodeURIComponent(id)}/receipt`),

  prepareSendProposal: (payload: {
    draft_id: string;
    recipient: string;
    conversation_id?: string | null;
    locale: Locale;
    mode: UserMode;
  }) =>
    apiFetch<{ proposal: ActionProposal | null; message: string; task_id: string; counts: WorkspaceCounts }>(
      "/api/proposals/prepare-send",
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
    ),

  prepareRefundProposal: (payload: {
    order_code: string;
    amount: string;
    currency?: string;
    reason?: string;
    conversation_id?: string | null;
    locale: Locale;
    mode: UserMode;
  }) =>
    apiFetch<{ proposal: ActionProposal | null; message: string; task_id: string; counts: WorkspaceCounts }>(
      "/api/proposals/prepare-refund",
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
    ),

  approveProposal: (id: string, expected_payload_hash: string, expected_version?: number) =>
    apiFetch<{ proposal: ActionProposal & { already_completed?: boolean }; counts: WorkspaceCounts }>(
      `/api/proposals/${encodeURIComponent(id)}/approve`,
      {
        method: "POST",
        body: JSON.stringify({ expected_payload_hash, expected_version }),
      },
    ),

  editProposal: (
    id: string,
    updates: { recipient?: string; subject?: string; body?: string; amount?: string | number; reason?: string },
  ) =>
    apiFetch<{ proposal: ActionProposal; previous_status: string }>(
      `/api/proposals/${encodeURIComponent(id)}/edit`,
      {
        method: "POST",
        body: JSON.stringify(updates),
      },
    ),

  rejectProposal: (id: string, reason = "") =>
    apiFetch<{ proposal: { id: string; status: string; side_effects: number }; counts: WorkspaceCounts }>(
      `/api/proposals/${encodeURIComponent(id)}/reject`,
      {
        method: "POST",
        body: JSON.stringify({ reason }),
      },
    ),

  recentEvents: (limit = 60) => apiFetch<{ items: AuditEvent[] }>(`/api/events/recent?limit=${limit}`),

  getReplay: (taskId: string) =>
    apiFetch<IncidentReplay>(`/api/tasks/${encodeURIComponent(taskId)}/replay`),

  getAuditSummary: (params: { range: AuditDateRange; start_date?: string; end_date?: string }) => {
    const qs = new URLSearchParams();
    qs.set("range", params.range);
    qs.set("tz_offset_min", String(new Date().getTimezoneOffset()));
    if (params.range === "custom" && params.start_date && params.end_date) {
      qs.set("start_date", params.start_date);
      qs.set("end_date", params.end_date);
    }
    return apiFetch<AuditSummaryResponse>(`/api/audit/summary?${qs.toString()}`);
  },

  listAuditEvents: (params: {
    range: AuditDateRange;
    start_date?: string;
    end_date?: string;
    q?: string;
    status?: string;
    action_type?: string;
    page?: number;
    page_size?: number;
  }) => {
    const qs = new URLSearchParams();
    qs.set("range", params.range);
    qs.set("tz_offset_min", String(new Date().getTimezoneOffset()));
    if (params.range === "custom" && params.start_date && params.end_date) {
      qs.set("start_date", params.start_date);
      qs.set("end_date", params.end_date);
    }
    if (params.q) qs.set("q", params.q);
    if (params.status && params.status !== "all") qs.set("status", params.status);
    if (params.action_type && params.action_type !== "all") qs.set("action_type", params.action_type);
    if (params.page) qs.set("page", String(params.page));
    if (params.page_size) qs.set("page_size", String(params.page_size));
    return apiFetch<AuditEventsListResponse>(`/api/audit/events?${qs.toString()}`);
  },

  getAuditEventDetail: (eventId: string) =>
    apiFetch<AuditEventDetailResponse>(`/api/audit/events/${encodeURIComponent(eventId)}`),

  getAuditTimeline: (taskId: string) =>
    apiFetch<AuditTimelineResponse>(`/api/audit/tasks/${encodeURIComponent(taskId)}/timeline`),

  getAuditExportUrl: (params: {
    range: AuditDateRange;
    start_date?: string;
    end_date?: string;
    q?: string;
    status?: string;
    action_type?: string;
  }) => {
    const qs = new URLSearchParams();
    qs.set("range", params.range);
    qs.set("tz_offset_min", String(new Date().getTimezoneOffset()));
    if (params.range === "custom" && params.start_date && params.end_date) {
      qs.set("start_date", params.start_date);
      qs.set("end_date", params.end_date);
    }
    if (params.q) qs.set("q", params.q);
    if (params.status && params.status !== "all") qs.set("status", params.status);
    if (params.action_type && params.action_type !== "all") qs.set("action_type", params.action_type);
    return `/api/audit/export?${qs.toString()}`;
  },
};

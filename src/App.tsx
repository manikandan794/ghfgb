import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import {
  Activity,
  ArrowUp,
  ChevronDown,
  Copy,
  FileText,
  Globe,
  History,
  Image as ImageIcon,
  Layers,
  LogOut,
  Menu,
  MessageSquare,
  Mic,
  MicOff,
  PanelLeftClose,
  PanelLeftOpen,
  Paperclip,
  Pause,
  Pencil,
  Play,
  Plus,
  Radio,
  RotateCcw,
  Search,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  X,
  Inbox,
  Check,
  ClipboardCheck,
  Lock,
  Sparkles,
  AlertTriangle,
} from "lucide-react";
import { BRAND } from "@/lib/brand";
import { api } from "@/lib/api";
import { COPY } from "@/i18n/translations";
import { cn } from "@/lib/utils";
import type {
  ActionProposal,
  AIStatusResponse,
  AuditEvent,
  ChatMessage,
  ConversationItem,
  DemoOrder,
  EmailItem,
  InboxFolder,
  IncidentReplay,
  Locale,
  OAuthProvidersResponse,
  UploadMeta,
  UserMode,
  UserProfile,
  WorkspaceCounts,
} from "@/types/api";
import { SplashScreen } from "@/components/SplashScreen";
import { AuthComponent } from "@/components/ui/sign-up";
import { PreferencePicker } from "@/components/PreferencePicker";
import { OfficeInboxPanel } from "@/components/OfficeInboxPanel";
import { ActionProposalCard } from "@/components/ActionProposalCard";
import { ActivityTimeline } from "@/components/ActivityTimeline";
import { MessageContent } from "@/components/MessageContent";
import { WaveformBarsIcon } from "@/components/VoiceIcons";
import { SecurityReportCard } from "@/components/SecurityReportCard";
import { PersistentBackgroundVideo } from "@/components/PersistentBackgroundVideo";

const ReplaySlideOver = lazy(() =>
  import("@/components/ReplaySlideOver").then((m) => ({ default: m.ReplaySlideOver })),
);
const VoicePracticeView = lazy(() =>
  import("@/components/VoicePracticeView").then((m) => ({ default: m.VoicePracticeView })),
);
const ApprovalCenter = lazy(() =>
  import("@/components/ApprovalCenter").then((m) => ({ default: m.ApprovalCenter })),
);
const AuditDashboard = lazy(() =>
  import("@/components/AuditDashboard").then((m) => ({ default: m.AuditDashboard })),
);

const SPLASH_SESSION_KEY = "safeagent_splash_seen_v1";
const LOCALE_STORAGE_KEY = "safeagent_locale_v1";

function initialLocale(): Locale {
  try {
    const saved = localStorage.getItem(LOCALE_STORAGE_KEY);
    if (saved === "ta" || saved === "en") return saved;
  } catch {
    // ignore storage errors
  }
  return "en";
}

function shouldShowSplash(): boolean {
  try {
    return sessionStorage.getItem(SPLASH_SESSION_KEY) !== "1";
  } catch {
    return false;
  }
}

function parseRouteFromLocation(): { view: "chat" | "approvals" | "audit"; approvalId: string | null } {
  if (typeof window === "undefined") return { view: "chat", approvalId: null };
  const path = window.location.pathname || "/";
  const match = path.match(/^\/approvals(?:\/([^/]+))?\/?$/);
  if (match) {
    return { view: "approvals", approvalId: match[1] ? decodeURIComponent(match[1]) : null };
  }
  if (/^\/audit\/?$/.test(path)) {
    return { view: "audit", approvalId: null };
  }
  return { view: "chat", approvalId: null };
}

export default function App() {
  const [showSplash, setShowSplash] = useState<boolean>(shouldShowSplash);
  const [authLoading, setAuthLoading] = useState(true);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [locale, setLocale] = useState<Locale>(initialLocale);
  const [providers, setProviders] = useState<OAuthProvidersResponse | null>(null);

  // Workspace state
  const [counts, setCounts] = useState<WorkspaceCounts>({
    unread_count: 0,
    outbox_count: 0,
    refund_ledger_count: 0,
    drafts_count: 0,
    pending_approvals_count: 0,
  });
  const [routeState, setRouteState] = useState<{ view: "chat" | "approvals" | "audit"; approvalId: string | null }>(parseRouteFromLocation);
  const [approvalRefreshTick, setApprovalRefreshTick] = useState(0);
  const [auditRefreshTick, setAuditRefreshTick] = useState(0);
  const [aiStatus, setAiStatus] = useState<AIStatusResponse | null>(null);
  const [aiTesting, setAiTesting] = useState(false);
  const [progressStage, setProgressStage] = useState(0);
  const savedInboxOpenBeforeApprovalsRef = useRef<boolean | null>(null);
  const savedChatScrollTopRef = useRef<number>(0);
  const [leftRailOpen, setLeftRailOpen] = useState(true);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [inboxOpen, setInboxOpen] = useState(true);
  const [activityOpen, setActivityOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  // Conversations & Chat
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [convSearch, setConvSearch] = useState("");
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [prompt, setPrompt] = useState("");
  const [isPrivateSession, setIsPrivateSession] = useState(false);
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const isComposingRef = useRef(false);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const nearBottomRef = useRef(true);

  // Inbox state
  const [inboxFolder, setInboxFolder] = useState<InboxFolder>("inbox");
  const [inboxSearch, setInboxSearch] = useState("");
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [emails, setEmails] = useState<EmailItem[]>([]);
  const [activeEmail, setActiveEmail] = useState<EmailItem | null>(null);
  const [selectedEmailIds, setSelectedEmailIds] = useState<string[]>([]);
  const [attachedEmails, setAttachedEmails] = useState<EmailItem[]>([]);
  const [uploads, setUploads] = useState<UploadMeta[]>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [demoOrders, setDemoOrders] = useState<DemoOrder[]>([]);

  // Live SSE Activity & Replay
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [sseConnected, setSseConnected] = useState(false);
  const [replay, setReplay] = useState<IncidentReplay | null>(null);
  const [replayLoading, setReplayLoading] = useState(false);

  // Persistent background video control (mount & lifecycle isolated inside PersistentBackgroundVideo)
  const [videoPaused, setVideoPaused] = useState(false);

  // Voice STT & TTS
  const [listening, setListening] = useState(false);
  const [micNote, setMicNote] = useState<string | null>(null);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const recognitionRef = useRef<any>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const voiceStopHookRef = useRef<(() => void) | null>(null);

  // Copy toast feedback
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const t = COPY[locale];
  const isTa = locale === "ta";
  const effectiveMode: UserMode = user?.mode || "personal";

  // Collapse inbox by default on small viewports
  useEffect(() => {
    if (window.innerWidth < 1024) {
      setInboxOpen(false);
      setLeftRailOpen(false);
    }
  }, []);

  const stopAllAudio = useCallback(() => {
    voiceStopHookRef.current?.();
    setVoiceOpen(false);
    try {
      recognitionRef.current?.stop?.();
    } catch {
      // ignore
    }
    setListening(false);
    try {
      window.speechSynthesis?.cancel();
    } catch {
      // ignore
    }
    setSpeakingMsgId(null);
  }, []);

  // Load initial session + OAuth provider status
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const prov = await api.getProviders();
        if (active) setProviders(prov);
      } catch {
        // non-fatal
      }
      const hasCsrfCookie = typeof document !== "undefined" && document.cookie.includes("safeagent_csrf=");
      if (!hasCsrfCookie) {
        if (active) {
          setUser(null);
          setAuthLoading(false);
        }
        return;
      }
      try {
        const me = await api.me();
        if (!active) return;
        setUser(me.user);
        setCounts(me.counts);
        if (me.user.locale === "ta" || me.user.locale === "en") {
          setLocale(me.user.locale);
          localStorage.setItem(LOCALE_STORAGE_KEY, me.user.locale);
        }
      } catch {
        if (active) setUser(null);
      } finally {
        if (active) setAuthLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Fetch inbox (never auto-reopen preview after user closes it)
  const refreshInbox = useCallback(async () => {
    if (!user) return;
    try {
      const res = await api.listInbox({
        folder: inboxFolder,
        q: inboxSearch,
        flagged_only: flaggedOnly,
        unread_only: unreadOnly,
      });
      setEmails(res.items);
      setCounts(res.counts);
      setDemoOrders(res.demo_orders);
    } catch {
      // handled silently on refresh
    }
  }, [user, inboxFolder, inboxSearch, flaggedOnly, unreadOnly]);

  useEffect(() => {
    refreshInbox();
  }, [refreshInbox]);

  // Fetch conversations
  const refreshConversations = useCallback(async () => {
    if (!user) return;
    try {
      const res = await api.listConversations(convSearch);
      setConversations(res.items);
    } catch {
      // ignore
    }
  }, [user, convSearch]);

  useEffect(() => {
    refreshConversations();
  }, [refreshConversations]);

  // Load AI status when signed in (never exposes API keys)
  useEffect(() => {
    if (!user) {
      setAiStatus(null);
      return;
    }
    api.getAiStatus().then(setAiStatus).catch(() => {});
  }, [user]);

  // Meaningful progress stage ticker while awaiting AI pipeline
  useEffect(() => {
    if (!sending) {
      setProgressStage(0);
      return;
    }
    const stages = [1, 2, 3];
    const timers = stages.map((st, idx) =>
      window.setTimeout(() => setProgressStage(st), (idx + 1) * 700),
    );
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [sending]);

  // Load recent events + subscribe to authenticated SSE stream with automatic polling fallback
  // (Vercel rewrites / Cloudflare Quick Tunnel do not guarantee long-lived SSE connections).
  useEffect(() => {
    if (!user) return;
    let active = true;
    let pollTimer: number | null = null;
    let es: EventSource | null = null;
    let esFailures = 0;

    const applyIncomingEvents = (items: AuditEvent[]) => {
      if (!active || !items.length) return;
      setEvents((prev) => {
        const prevTop = prev[0]?.id;
        const nextTop = items[0]?.id;
        if (nextTop && nextTop !== prevTop) {
          setAuditRefreshTick((n) => n + 1);
          const newHasApproval = items
            .slice(0, 5)
            .some(
              (item) =>
                item.event_type === "approval_requested" ||
                item.event_type === "approved_execution" ||
                item.event_type === "approval_rejected" ||
                item.event_type === "approval_expired" ||
                item.event_type === "proposal_edited",
            );
          if (newHasApproval) {
            setApprovalRefreshTick((n) => n + 1);
            api.me().then((me) => active && setCounts(me.counts)).catch(() => {});
          }
        }
        return items;
      });
    };

    const startPolling = () => {
      if (pollTimer !== null || !active) return;
      pollTimer = window.setInterval(() => {
        if (!active || document.hidden) return;
        api
          .recentEvents(50)
          .then((res) => applyIncomingEvents(res.items))
          .catch(() => {});
      }, 10000);
    };

    const stopPolling = () => {
      if (pollTimer !== null) {
        window.clearInterval(pollTimer);
        pollTimer = null;
      }
    };

    api
      .recentEvents(50)
      .then((res) => applyIncomingEvents(res.items))
      .catch(() => {});

    // On remote HTTPS hosts (e.g. Vercel + Quick Tunnel), use authenticated polling directly
    // when SSE fails twice so no infinite reconnect spam occurs.
    try {
      es = new EventSource("/api/events/stream", { withCredentials: true });
      es.addEventListener("connected", () => {
        esFailures = 0;
        setSseConnected(true);
        stopPolling();
      });
      es.addEventListener("activity", (ev: MessageEvent) => {
        try {
          const item = JSON.parse(ev.data) as AuditEvent;
          setEvents((prev) => [item, ...prev.filter((p) => p.id !== item.id)].slice(0, 80));
          setAuditRefreshTick((n) => n + 1);
          if (
            item.event_type === "approval_requested" ||
            item.event_type === "approved_execution" ||
            item.event_type === "approval_rejected" ||
            item.event_type === "approval_expired" ||
            item.event_type === "proposal_edited"
          ) {
            setApprovalRefreshTick((n) => n + 1);
            api.me().then((me) => active && setCounts(me.counts)).catch(() => {});
          }
        } catch {
          // ignore malformed event
        }
      });
      es.onerror = () => {
        esFailures += 1;
        setSseConnected(false);
        startPolling();
        if (esFailures >= 2 && es) {
          es.close();
          es = null;
        }
      };
    } catch {
      setSseConnected(false);
      startPolling();
    }

    return () => {
      active = false;
      stopPolling();
      if (es) es.close();
      setSseConnected(false);
    };
  }, [user]);

  // Smart auto-scroll only if user is already near bottom
  useEffect(() => {
    const el = chatScrollRef.current;
    if (el && nearBottomRef.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, sending]);

  const handleFinishSplash = useCallback(() => {
    try {
      sessionStorage.setItem(SPLASH_SESSION_KEY, "1");
    } catch {
      // ignore
    }
    setShowSplash(false);
  }, []);

  const handleToggleLocale = async (next: Locale) => {
    setLocale(next);
    try {
      localStorage.setItem(LOCALE_STORAGE_KEY, next);
    } catch {
      // ignore
    }
    if (user) {
      setUser({ ...user, locale: next });
      try {
        await api.updatePreferences({ locale: next });
      } catch {
        // ignore
      }
    }
  };

  const handleLogin = async (email: string, password: string) => {
    const res = await api.login(email, password);
    setUser(res.user);
    if (res.user.locale === "ta" || res.user.locale === "en") {
      setLocale(res.user.locale);
    }
    setActiveConvId(null);
    setMessages([]);
    setAttachedEmails([]);
    setUploads([]);
  };

  const handleRegister = async (fullName: string, email: string, password: string, loc: Locale) => {
    const res = await api.register(fullName, email, password, loc);
    setUser(res.user);
    setActiveConvId(null);
    setMessages([]);
    setAttachedEmails([]);
    setUploads([]);
  };

  const handleSaveMode = async (mode: UserMode) => {
    await api.updatePreferences({ mode, locale });
    setUser((prev) => (prev ? { ...prev, mode, locale } : prev));
  };

  const handleLogout = async () => {
    stopAllAudio();
    try {
      await api.logout();
    } catch {
      // ignore
    }
    setUser(null);
    setActiveConvId(null);
    setMessages([]);
    setEmails([]);
    setActiveEmail(null);
    setAttachedEmails([]);
    setSelectedEmailIds([]);
    setUploads([]);
    setEvents([]);
    setReplay(null);
    setSettingsOpen(false);
    setAccountMenuOpen(false);
    setPrompt("");
  };

  const handleOpenEmail = async (item: EmailItem) => {
    if (item.folder === "sent" && item.simulated) {
      setActiveEmail(item);
      return;
    }
    try {
      const detail = await api.getEmail(item.id);
      setActiveEmail(detail);
      if (!item.is_read) {
        const patched = await api.patchEmail(item.id, { is_read: true });
        setCounts(patched.counts);
        setEmails((prev) => prev.map((e) => (e.id === item.id ? { ...e, is_read: true } : e)));
      }
    } catch {
      setActiveEmail(item);
    }
  };

  const handleToggleStar = async (item: EmailItem) => {
    try {
      const patched = await api.patchEmail(item.id, { is_starred: !item.is_starred });
      setEmails((prev) => prev.map((e) => (e.id === item.id ? { ...e, is_starred: patched.email.is_starred } : e)));
      if (activeEmail?.id === item.id) setActiveEmail(patched.email);
    } catch {
      // ignore
    }
  };

  const handleToggleRead = async (item: EmailItem) => {
    try {
      const patched = await api.patchEmail(item.id, { is_read: !item.is_read });
      setCounts(patched.counts);
      setEmails((prev) => prev.map((e) => (e.id === item.id ? { ...e, is_read: patched.email.is_read } : e)));
      if (activeEmail?.id === item.id) setActiveEmail(patched.email);
    } catch {
      // ignore
    }
  };

  const handleAttachEmailChip = (item: EmailItem) => {
    setAttachedEmails((prev) => (prev.some((e) => e.id === item.id) ? prev : [...prev, item]));
    if (window.innerWidth < 1024) setInboxOpen(false);
  };

  const handleSelectLatest5 = () => {
    const ids = emails.slice(0, 5).map((e) => e.id);
    setSelectedEmailIds(ids);
  };

  const handleFilesSelected = async (fileList: FileList | File[]) => {
    setUploadError(null);
    const arr = Array.from(fileList);
    if (uploads.length + arr.length > 3) {
      setUploadError(isTa ? "ஒரு செய்திக்கு அதிகபட்சம் 3 கோப்புகள் மட்டுமே." : "Maximum 3 files per turn.");
      return;
    }
    for (const f of arr) {
      try {
        const res = await api.uploadFile(f, activeConvId);
        setUploads((prev) => [...prev, res.upload]);
      } catch (e) {
        setUploadError(e instanceof Error ? e.message : "Upload failed");
      }
    }
  };

  const handleSendPrompt = async (overridePrompt?: string, overrideEmailIds?: string[]): Promise<ChatMessage | null> => {
    const text = (overridePrompt ?? prompt).trim();
    if (!text || sending || !user) return null;
    setChatError(null);
    setSending(true);
    nearBottomRef.current = true;

    // Only send explicitly attached composer emails (or explicit quick-action IDs).
    // Never silently sneak stale inbox checkbox selections into unrelated chat turns.
    const emailIds = overrideEmailIds ?? attachedEmails.map((e) => e.id);
    const uploadIds = uploads.map((u) => u.id);

    const ctrl = new AbortController();
    abortRef.current = ctrl;

    const reqId = `req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

    try {
      const res = await api.sendChat(
        {
          conversation_id: activeConvId,
          request_id: reqId,
          prompt: text,
          locale,
          mode: effectiveMode,
          selected_email_ids: emailIds,
          upload_ids: uploadIds,
          is_private: isPrivateSession,
        },
        ctrl.signal,
      );
      setActiveConvId(res.conversation_id);
      setMessages((prev) => [...prev, res.user_message, res.assistant_message]);
      setCounts(res.counts);
      if (!overridePrompt) setPrompt("");
      setUploads([]);
      refreshConversations();
      refreshInbox();
      return res.assistant_message;
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        setChatError(err instanceof Error ? err.message : "Could not reach local assistant.");
      }
      return null;
    } finally {
      setSending(false);
      abortRef.current = null;
    }
  };

  const handleOpenConversation = async (id: string) => {
    try {
      const res = await api.getConversation(id);
      setActiveConvId(id);
      setMessages(res.messages);
      setMobileNavOpen(false);
      setChatError(null);
    } catch {
      // ignore
    }
  };

  const handleNewChat = () => {
    setActiveConvId(null);
    setMessages([]);
    setChatError(null);
    setAttachedEmails([]);
    setUploads([]);
    setMobileNavOpen(false);
  };

  // Browser back/forward routing sync
  useEffect(() => {
    const onPop = () => setRouteState(parseRouteFromLocation());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const navigateToApprovals = useCallback((proposalId: string | null = null) => {
    // Stop active voice mic/TTS/timers before leaving voice mode
    if (voiceOpen) {
      voiceStopHookRef.current?.();
      setVoiceOpen(false);
    }
    if (routeState.view === "chat") {
      savedInboxOpenBeforeApprovalsRef.current = inboxOpen;
      if (chatScrollRef.current) savedChatScrollTopRef.current = chatScrollRef.current.scrollTop;
      // Keep Office Inbox closed by default inside Approvals (user can reopen anytime)
      setInboxOpen(false);
    }
    const nextPath = proposalId ? `/approvals/${encodeURIComponent(proposalId)}` : "/approvals";
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, "", nextPath);
    }
    setRouteState({ view: "approvals", approvalId: proposalId });
    setMobileNavOpen(false);
  }, [voiceOpen, routeState.view, inboxOpen]);

  const navigateToAudit = useCallback(() => {
    if (voiceOpen) {
      voiceStopHookRef.current?.();
      setVoiceOpen(false);
    }
    if (routeState.view === "chat") {
      savedInboxOpenBeforeApprovalsRef.current = inboxOpen;
      if (chatScrollRef.current) savedChatScrollTopRef.current = chatScrollRef.current.scrollTop;
      setInboxOpen(false);
    }
    if (window.location.pathname !== "/audit") {
      window.history.pushState({}, "", "/audit");
    }
    setRouteState({ view: "audit", approvalId: null });
    setMobileNavOpen(false);
  }, [voiceOpen, routeState.view, inboxOpen]);

  const navigateToChat = useCallback(() => {
    if (window.location.pathname !== "/") {
      window.history.pushState({}, "", "/");
    }
    setRouteState({ view: "chat", approvalId: null });
    if (savedInboxOpenBeforeApprovalsRef.current !== null) {
      setInboxOpen(savedInboxOpenBeforeApprovalsRef.current);
      savedInboxOpenBeforeApprovalsRef.current = null;
    }
    setMobileNavOpen(false);
    window.requestAnimationFrame(() => {
      if (chatScrollRef.current && savedChatScrollTopRef.current > 0) {
        chatScrollRef.current.scrollTop = savedChatScrollTopRef.current;
      }
    });
  }, []);

  const handleProposalApprove = async (proposal: ActionProposal) => {
    const res = await api.approveProposal(proposal.id, proposal.payload_hash, proposal.version);
    setCounts(res.counts);
    setApprovalRefreshTick((n) => n + 1);
    setMessages((prev) =>
      prev.map((m) =>
        m.metadata?.proposal?.id === proposal.id
          ? {
              ...m,
              metadata: {
                ...m.metadata,
                proposal: {
                  ...m.metadata.proposal,
                  status: "approved",
                  operation_id: res.proposal.operation_id,
                  result: res.proposal.result,
                },
              },
            }
          : m,
      ),
    );
    refreshInbox();
  };

  const handleProposalReject = async (proposal: ActionProposal) => {
    const res = await api.rejectProposal(proposal.id);
    setCounts(res.counts);
    setApprovalRefreshTick((n) => n + 1);
    setMessages((prev) =>
      prev.map((m) =>
        m.metadata?.proposal?.id === proposal.id
          ? { ...m, metadata: { ...m.metadata, proposal: { ...m.metadata.proposal, status: "rejected" } } }
          : m,
      ),
    );
  };

  const handleProposalEdit = async (
    proposal: ActionProposal,
    updates: { recipient?: string; subject?: string; body?: string; amount?: number; reason?: string },
  ) => {
    const res = await api.editProposal(proposal.id, updates);
    setApprovalRefreshTick((n) => n + 1);
    setMessages((prev) =>
      prev.map((m) =>
        m.metadata?.proposal?.id === proposal.id
          ? { ...m, metadata: { ...m.metadata, proposal: res.proposal } }
          : m,
      ),
    );
  };

  const handlePrepareSendFromInbox = async (draftId: string, recipient: string) => {
    const res = await api.prepareSendProposal({
      draft_id: draftId,
      recipient,
      conversation_id: activeConvId,
      locale,
      mode: effectiveMode,
    });
    setCounts(res.counts);
    setApprovalRefreshTick((n) => n + 1);
    if (res.proposal?.id) {
      navigateToApprovals(res.proposal.id);
    }
  };

  const handlePrepareRefundFromInbox = async (orderCode: string, amount: string) => {
    const res = await api.prepareRefundProposal({
      order_code: orderCode,
      amount,
      currency: "INR",
      conversation_id: activeConvId,
      locale,
      mode: effectiveMode,
    });
    setCounts(res.counts);
    setApprovalRefreshTick((n) => n + 1);
    if (res.proposal?.id) {
      navigateToApprovals(res.proposal.id);
    }
  };

  const handleOpenReplay = async (taskId: string) => {
    setReplayLoading(true);
    setReplay(null);
    try {
      const data = await api.getReplay(taskId);
      setReplay(data);
    } catch {
      setReplay(null);
    } finally {
      setReplayLoading(false);
    }
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 1500);
  };

  const handleReadAloud = (msg: ChatMessage) => {
    if (!("speechSynthesis" in window)) {
      setMicNote(isTa ? "இந்த உலாவியில் குரல் வாசிப்பு (TTS) ஆதரவு இல்லை." : "Browser text-to-speech is not supported here.");
      return;
    }
    if (speakingMsgId === msg.id) {
      window.speechSynthesis.cancel();
      setSpeakingMsgId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(msg.content.replace(/[*`>#]/g, ""));
    utter.lang = locale === "ta" ? "ta-IN" : "en-IN";
    const voices = window.speechSynthesis.getVoices();
    const match =
      voices.find((v) => v.lang.toLowerCase() === (locale === "ta" ? "ta-in" : "en-in")) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(locale === "ta" ? "ta" : "en"));
    if (match) utter.voice = match;
    utter.onend = () => setSpeakingMsgId(null);
    utter.onerror = () => setSpeakingMsgId(null);
    setSpeakingMsgId(msg.id);
    window.speechSynthesis.speak(utter);
  };

  const handleToggleMic = () => {
    if (listening) {
      recognitionRef.current?.stop?.();
      setListening(false);
      return;
    }
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      setMicNote(
        isTa
          ? "இந்த உலாவியில் குரல்-உரை (STT) ஆதரவு இல்லை. தட்டச்சு செய்யவும்."
          : "Browser speech-to-text is unavailable here. Please type your request.",
      );
      return;
    }
    setMicNote(t.micDisclosure);
    const rec = new SR();
    rec.lang = locale === "ta" ? "ta-IN" : "en-IN";
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    const basePrompt = prompt.trim();
    rec.onresult = (event: any) => {
      let finals = "";
      let interim = "";
      for (let i = 0; i < event.results.length; i++) {
        const res = event.results[i];
        const txt = (res?.[0]?.transcript || "").trim();
        if (!txt) continue;
        if (res.isFinal) finals = `${finals} ${txt}`.trim();
        else interim = `${interim} ${txt}`.trim();
      }
      const spoken = `${finals}${interim ? `${finals ? " " : ""}${interim}` : ""}`.trim();
      if (spoken) {
        // Never auto-send dictation!
        setPrompt(basePrompt ? `${basePrompt} ${spoken}` : spoken);
      }
    };
    rec.onerror = (event: any) => {
      const code = event?.error || "";
      if (code === "aborted") {
        setListening(false);
        return;
      }
      if (code === "no-speech") {
        setMicNote(isTa ? "குரல் எதுவும் கேட்கவில்லை. மீண்டும் முயற்சிக்கவும்." : "No speech detected. Try speaking closer to your mic.");
      } else if (code === "network") {
        setMicNote(isTa ? "குரல்-உரை இணையப் பிழை." : "Speech recognition network error. Chrome STT requires internet.");
      } else if (code === "audio-capture") {
        setMicNote(isTa ? "மைக்ரோஃபோன் ஒலி பெற முடியவில்லை." : "Audio capture failed. Check your mic device.");
      } else {
        setMicNote(isTa ? "மைக்ரோஃபோன் அனுமதி மறுக்கப்பட்டது அல்லது கிடைக்கவில்லை." : "Microphone permission denied or unavailable.");
      }
      setListening(false);
    };
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    try {
      rec.start();
    } catch {
      setListening(false);
    }
  };

  // --- Opening sequence: 3s Splash → Login → Preference Picker → Assistant ---
  if (showSplash) {
    return <SplashScreen locale={locale} onFinish={handleFinishSplash} />;
  }

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0A0B0D] text-[#A4A6AD]">
        <div className="flex items-center gap-3 text-sm">
          <img src={BRAND.markLogoPath} alt="SafeAgent" className="h-8 w-8 animate-pulse object-contain" />
          <span>SafeAgent</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthComponent
        locale={locale}
        onToggleLocale={handleToggleLocale}
        providers={providers}
        onLogin={handleLogin}
        onRegister={handleRegister}
      />
    );
  }

  if (!user.mode) {
    return <PreferencePicker locale={locale} initialMode={user.mode} onSave={handleSaveMode} />;
  }

  const userInitials = (user.full_name || user.email).slice(0, 2).toUpperCase();
  const isWelcome = messages.length === 0;

  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-[#0A0B0D] text-[#F5F3EE]">
      {/* Top Bar */}
      <header className="z-30 flex h-14 shrink-0 items-center justify-between border-b border-[#F5F3EE]/10 bg-[#0A0B0D]/95 px-3 sm:px-5">
        <div className="flex items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={() => setMobileNavOpen((s) => !s)}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-[#A4A6AD] hover:bg-[#1E2024] hover:text-[#F5F3EE] lg:hidden"
            aria-label="Toggle menu"
          >
            <Menu className="h-5 w-5" />
          </button>

          <img src={BRAND.markLogoPath} alt="SafeAgent" className="h-7 w-7 object-contain sm:h-8 sm:w-8" />
          <span className="text-[17px] font-semibold tracking-tight text-[#F5F3EE]">{BRAND.name}</span>
          <span
            className={cn(
              "hidden rounded-full border px-2.5 py-0.5 text-[11px] font-medium sm:inline-flex",
              aiStatus?.multi_agent_mode === "active"
                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                : aiStatus?.multi_agent_mode === "degraded"
                  ? "border-amber-500/40 bg-amber-500/12 text-amber-200"
                  : "border-[#F5F3EE]/15 bg-[#161719] text-[#C7C4BE]",
            )}
          >
            {aiStatus?.multi_agent_mode === "active"
              ? isTa
                ? "நேரடி AI"
                : "Live AI"
              : aiStatus?.multi_agent_mode === "degraded"
                ? isTa
                  ? "பகுதி நிலை"
                  : "Degraded"
                : t.localPractice}
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {/* Prominent Inbox Button with Unread Badge */}
          <button
            type="button"
            onClick={() => setInboxOpen((o) => !o)}
            className={cn(
              "inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-3 text-xs font-medium transition sm:text-sm",
              inboxOpen
                ? "border-[#E50914]/55 bg-[#E50914]/12 text-[#F5F3EE]"
                : "border-[#F5F3EE]/15 bg-[#161719] text-[#F5F3EE] hover:border-[#E50914]/45",
            )}
            aria-label={t.inbox}
          >
            <Inbox className="h-4 w-4 text-[#C7C4BE]" />
            <span>{t.inbox}</span>
            {counts.unread_count > 0 && (
              <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#E50914] px-1.5 text-[11px] font-bold text-white">
                {counts.unread_count}
              </span>
            )}
          </button>

          {/* Language Switch */}
          <button
            type="button"
            onClick={() => handleToggleLocale(isTa ? "en" : "ta")}
            className="hidden min-h-[40px] items-center gap-1.5 rounded-xl border border-[#F5F3EE]/12 bg-[#161719] px-3 text-xs font-medium text-[#F5F3EE] transition hover:border-[#F5F3EE]/30 sm:inline-flex"
            aria-label="Switch language EN / தமிழ்"
          >
            <Globe className="h-3.5 w-3.5 text-[#A4A6AD]" />
            <span>EN / தமிழ்</span>
          </button>

          {/* Account Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setAccountMenuOpen((o) => !o)}
              className="flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#F5F3EE]/15 bg-[#161719] p-1 pr-2 transition hover:border-[#F5F3EE]/30"
              aria-label="Account menu"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-[#E50914] to-[#6E0D12] text-[11px] font-bold text-white">
                {userInitials}
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-[#A4A6AD]" />
            </button>

            {accountMenuOpen && (
              <div
                className="absolute right-0 top-12 z-50 w-60 rounded-2xl border border-[#F5F3EE]/15 bg-[#121316] p-2 shadow-2xl"
                onMouseLeave={() => setAccountMenuOpen(false)}
              >
                <div className="border-b border-[#F5F3EE]/10 px-3 py-2">
                  <div className="truncate text-sm font-medium text-[#F5F3EE]">{user.full_name}</div>
                  <div className="truncate font-mono text-[11px] text-[#A4A6AD]">{user.email}</div>
                  <div className="mt-1 inline-flex rounded-full bg-[#1E2024] px-2 py-0.5 text-[10px] text-[#C7C4BE]">
                    {effectiveMode === "professional" ? t.modeProfessional : t.modePersonal}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    handleToggleLocale(isTa ? "en" : "ta");
                    setAccountMenuOpen(false);
                  }}
                  className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-[#E8E5DE] hover:bg-[#1E2024] sm:hidden"
                >
                  <Globe className="h-4 w-4 text-[#A4A6AD]" />
                  <span>EN / தமிழ்</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSettingsOpen(true);
                    setAccountMenuOpen(false);
                  }}
                  className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-[#E8E5DE] hover:bg-[#1E2024]"
                >
                  <Settings className="h-4 w-4 text-[#A4A6AD]" />
                  <span>{t.settings}</span>
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-[#FFB3B6] hover:bg-[#E50914]/15"
                >
                  <LogOut className="h-4 w-4 text-[#E50914]" />
                  <span>{t.signOut}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main 3-Pane Body */}
      <div className="relative flex min-h-0 min-w-0 w-full flex-1 overflow-hidden">
        {/* Mobile left nav backdrop */}
        {mobileNavOpen && (
          <div
            className="fixed inset-0 z-40 bg-black/65 backdrop-blur-sm lg:hidden"
            onClick={() => setMobileNavOpen(false)}
          />
        )}

        {/* Left Rail */}
        <aside
          className={cn(
            "flex shrink-0 flex-col border-r border-[#F5F3EE]/10 bg-[#0D0E11] transition-all duration-200",
            // Mobile drawer
            mobileNavOpen ? "fixed inset-y-0 left-0 z-50 w-[260px]" : "hidden lg:flex",
            // Desktop collapse
            leftRailOpen ? "lg:w-[235px]" : "lg:w-[60px]",
          )}
        >
          <div className="flex items-center justify-between px-3 py-3">
            <button
              type="button"
              onClick={() => setLeftRailOpen((o) => !o)}
              className="hidden h-8 w-8 items-center justify-center rounded-lg text-[#A4A6AD] hover:bg-[#1E2024] hover:text-[#F5F3EE] lg:flex"
              aria-label="Collapse sidebar"
            >
              {leftRailOpen ? <PanelLeftClose className="h-4 w-4" /> : <PanelLeftOpen className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="ml-auto flex h-9 w-9 items-center justify-center rounded-lg text-[#A4A6AD] lg:hidden"
              aria-label={t.close}
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-1.5 px-2.5">
            <button
              type="button"
              onClick={handleNewChat}
              className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#F5F3EE]/18 bg-[#121316] px-3 text-sm font-medium text-[#F5F3EE] transition hover:border-[#E50914]/65 hover:bg-[#1A1C20]"
            >
              <Plus className="h-4 w-4 shrink-0 text-[#E50914]" />
              {(leftRailOpen || mobileNavOpen) && <span>{t.newChat}</span>}
            </button>

            {(leftRailOpen || mobileNavOpen) && (
              <div className="flex items-center rounded-xl px-2.5 py-1.5 text-[#A4A6AD] hover:bg-[#161719]">
                <Search className="h-4 w-4 shrink-0" />
                <input
                  type="search"
                  value={convSearch}
                  onChange={(e) => setConvSearch(e.target.value)}
                  placeholder={t.searchChats}
                  className="w-full bg-transparent px-2 text-xs text-[#F5F3EE] placeholder:text-[#A4A6AD] focus:outline-none"
                />
              </div>
            )}

            <button
              type="button"
              onClick={navigateToChat}
              className={cn(
                "flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 text-sm font-medium transition",
                routeState.view === "chat"
                  ? "bg-[#1A1C20] text-[#F5F3EE]"
                  : "text-[#C7C4BE] hover:bg-[#161719] hover:text-[#F5F3EE]",
              )}
            >
              <Sparkles className="h-4 w-4 shrink-0 text-[#C7C4BE]" />
              {(leftRailOpen || mobileNavOpen) && <span className="flex-1 text-left">{t.aiAssistantNav}</span>}
            </button>

            <button
              type="button"
              onClick={() => {
                setInboxOpen(true);
                setMobileNavOpen(false);
              }}
              className={cn(
                "flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 text-sm font-medium transition",
                inboxOpen && routeState.view === "chat"
                  ? "bg-[#E50914]/15 text-[#F5F3EE]"
                  : "text-[#C7C4BE] hover:bg-[#161719] hover:text-[#F5F3EE]",
              )}
            >
              <Inbox className="h-4 w-4 shrink-0 text-[#F5F3EE]" />
              {(leftRailOpen || mobileNavOpen) && (
                <>
                  <span className="flex-1 text-left">{t.inbox}</span>
                  {counts.unread_count > 0 && (
                    <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#E50914] px-1.5 text-[10px] font-bold text-white">
                      {counts.unread_count}
                    </span>
                  )}
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => navigateToApprovals(null)}
              aria-label={t.approvalsNav}
              className={cn(
                "relative flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 text-sm font-medium transition",
                routeState.view === "approvals"
                  ? "bg-[#E50914]/18 text-[#F5F3EE]"
                  : "text-[#C7C4BE] hover:bg-[#161719] hover:text-[#F5F3EE]",
              )}
            >
              <ClipboardCheck className="h-4 w-4 shrink-0 text-[#F5F3EE]" />
              {(leftRailOpen || mobileNavOpen) ? (
                <>
                  <span className="flex-1 text-left">{t.approvalsNav}</span>
                  {counts.pending_approvals_count > 0 && (
                    <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#E50914] px-1.5 text-[10px] font-bold text-white">
                      {counts.pending_approvals_count}
                    </span>
                  )}
                </>
              ) : (
                counts.pending_approvals_count > 0 && (
                  <span className="absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#E50914] px-1 text-[9px] font-bold text-white">
                    {counts.pending_approvals_count}
                  </span>
                )
              )}
            </button>

            <button
              type="button"
              onClick={navigateToAudit}
              aria-label={t.auditNav}
              className={cn(
                "flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 text-sm font-medium transition",
                routeState.view === "audit"
                  ? "bg-[#5C121B] text-[#F5F3EE]"
                  : "text-[#C7C4BE] hover:bg-[#161719] hover:text-[#F5F3EE]",
              )}
            >
              <Shield className="h-4 w-4 shrink-0 text-[#F5F3EE]" />
              {(leftRailOpen || mobileNavOpen) && <span className="flex-1 text-left">{t.auditNav}</span>}
            </button>
          </div>

          {(leftRailOpen || mobileNavOpen) && (
            <div className="mt-5 flex-1 overflow-y-auto px-2.5">
              <div className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-wider text-[#A4A6AD]">
                {t.recent}
              </div>
              <div className="space-y-0.5">
                {conversations.length === 0 ? (
                  <p className="px-2 text-[11px] text-[#A4A6AD]/80">
                    {isTa ? "உரையாடல்கள் எதுவும் இல்லை." : "No saved chats yet."}
                  </p>
                ) : (
                  conversations.map((c) => (
                    <div
                      key={c.id}
                      className={cn(
                        "group flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs transition",
                        activeConvId === c.id ? "bg-[#1E2024] text-[#F5F3EE]" : "text-[#C7C4BE] hover:bg-[#161719]",
                      )}
                    >
                      {renamingId === c.id ? (
                        <form
                          className="flex flex-1 items-center gap-1"
                          onSubmit={async (e) => {
                            e.preventDefault();
                            if (!renameText.trim()) return;
                            await api.renameConversation(c.id, renameText.trim());
                            setRenamingId(null);
                            refreshConversations();
                          }}
                        >
                          <input
                            autoFocus
                            value={renameText}
                            onChange={(e) => setRenameText(e.target.value)}
                            className="w-full rounded bg-[#0A0B0D] px-1.5 py-0.5 text-xs text-[#F5F3EE] focus:outline-none"
                          />
                          <button type="submit" className="text-emerald-400">
                            <Check className="h-3 w-3" />
                          </button>
                        </form>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              navigateToChat();
                              handleOpenConversation(c.id);
                            }}
                            className="flex min-w-0 flex-1 items-center gap-2 text-left"
                          >
                            <MessageSquare className="h-3.5 w-3.5 shrink-0 text-[#A4A6AD]" />
                            <span className="truncate">{c.title}</span>
                          </button>
                          {confirmDeleteId === c.id ? (
                            <button
                              type="button"
                              onClick={async () => {
                                await api.deleteConversation(c.id);
                                if (activeConvId === c.id) handleNewChat();
                                setConfirmDeleteId(null);
                                refreshConversations();
                              }}
                              className="shrink-0 text-[10px] font-semibold text-[#E50914]"
                            >
                              {isTa ? "நீக்கு" : "Del"}
                            </button>
                          ) : (
                            <div className="hidden items-center gap-0.5 group-hover:flex">
                              <button
                                type="button"
                                onClick={() => {
                                  setRenamingId(c.id);
                                  setRenameText(c.title);
                                }}
                                aria-label="Rename chat"
                                className="rounded p-1 text-[#A4A6AD] hover:text-[#F5F3EE]"
                              >
                                <Pencil className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(c.id)}
                                aria-label="Delete chat"
                                className="rounded p-1 text-[#A4A6AD] hover:text-[#E50914]"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Bottom Settings */}
          <div className="mt-auto border-t border-[#F5F3EE]/8 p-2.5">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 text-sm text-[#C7C4BE] hover:bg-[#161719] hover:text-[#F5F3EE]"
            >
              <Settings className="h-4 w-4 shrink-0" />
              {(leftRailOpen || mobileNavOpen) && <span>{t.settings}</span>}
            </button>
          </div>
        </aside>

        {/* CENTER STAGE: Persistent video layer mounted ONCE across all three modules */}
        <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-[#0A0B0D]">
          <PersistentBackgroundVideo
            paused={videoPaused}
            scrimMode={voiceOpen ? "voice" : isWelcome ? "welcome" : "chat"}
            hiddenBehindModule={routeState.view !== "chat"}
          />

          {/* Security & Audit (M3) OR Action Approval Center (M2) OR AI Office Assistant (M1) */}
          {routeState.view === "audit" ? (
            <div className="relative z-10 flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-[#0A0B0D]">
              <Suspense fallback={<div className="flex flex-1 items-center justify-center text-xs text-[#A4A6AD]">Loading Security &amp; Audit…</div>}>
                <AuditDashboard
                  locale={locale}
                  mode={effectiveMode}
                  onBackToChat={navigateToChat}
                  onViewApproval={(pid) => navigateToApprovals(pid)}
                  refreshTick={auditRefreshTick}
                />
              </Suspense>
            </div>
          ) : routeState.view === "approvals" ? (
            <div className="relative z-10 flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-[#0A0B0D]">
              <Suspense fallback={<div className="flex flex-1 items-center justify-center text-xs text-[#A4A6AD]">Loading Action Approval Center…</div>}>
                <ApprovalCenter
                  locale={locale}
                  mode={effectiveMode}
                  selectedId={routeState.approvalId}
                  onSelectId={(id) => navigateToApprovals(id)}
                  onBackToChat={navigateToChat}
                  onOpenSimulatedSent={() => {
                    setActiveEmail(null);
                    setInboxFolder("sent");
                    setInboxOpen(true);
                  }}
                  onOpenReplay={handleOpenReplay}
                  onCountsUpdated={(nextCounts) => {
                    setCounts(nextCounts);
                    refreshInbox();
                  }}
                  onPrepareAgain={async (p) => {
                    if (p.action_type === "send_email" && p.payload.draft_id && p.payload.recipient) {
                      await handlePrepareSendFromInbox(String(p.payload.draft_id), String(p.payload.recipient));
                    } else if (p.action_type === "issue_refund" && p.payload.order_code) {
                      await handlePrepareRefundFromInbox(String(p.payload.order_code), String(p.payload.amount ?? "500"));
                    }
                  }}
                  refreshTick={approvalRefreshTick}
                />
              </Suspense>
            </div>
          ) : (
        <main
          className="relative z-10 flex min-w-0 flex-1 flex-col overflow-hidden"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (e.dataTransfer.files?.length) handleFilesSelected(e.dataTransfer.files);
          }}
        >

          {voiceOpen ? (
            <Suspense fallback={<div className="flex flex-1 items-center justify-center text-xs text-[#A4A6AD]">Loading Voice Practice…</div>}>
              <VoicePracticeView
                locale={locale}
                attachedEmails={attachedEmails}
                uploads={uploads}
                onRemoveEmailChip={(id) => setAttachedEmails((prev) => prev.filter((x) => x.id !== id))}
                onRemoveUploadChip={(id) => setUploads((prev) => prev.filter((x) => x.id !== id))}
                onBackToChat={() => setVoiceOpen(false)}
                onSendTranscript={(txt) => handleSendPrompt(txt)}
                onJumpToProposal={() => {
                  setVoiceOpen(false);
                  nearBottomRef.current = true;
                }}
                registerStopHook={(fn) => {
                  voiceStopHookRef.current = fn;
                }}
              />
            </Suspense>
          ) : (
            <>
          {/* Center sub-header */}
          <div className="relative z-10 flex items-center justify-between px-4 py-3 sm:px-6">
            <h1 className="text-base font-semibold tracking-tight text-[#F5F3EE] sm:text-lg">
              {t.aiOfficeAssistant}
            </h1>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsPrivateSession((p) => !p)}
                title="Private session indicator"
                className={cn(
                  "hidden min-h-[34px] items-center gap-1.5 rounded-full border px-2.5 text-[11px] transition sm:inline-flex",
                  isPrivateSession
                    ? "border-[#E50914]/50 bg-[#E50914]/15 text-[#FFB3B6]"
                    : "border-[#F5F3EE]/12 bg-[#121316]/75 text-[#A4A6AD] hover:text-[#F5F3EE]",
                )}
              >
                <Lock className="h-3 w-3" />
                <span>{t.privateSession}</span>
              </button>
              <button
                type="button"
                onClick={() => setActivityOpen((o) => !o)}
                className={cn(
                  "inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition",
                  activityOpen
                    ? "border-[#E50914]/60 bg-[#E50914]/15 text-[#F5F3EE]"
                    : "border-[#F5F3EE]/14 bg-[#121316]/70 text-[#E8E5DE] hover:border-[#F5F3EE]/30",
                )}
              >
                <Activity className="h-3.5 w-3.5 text-[#E50914]" />
                <span>{t.activity}</span>
              </button>
            </div>
          </div>

          {/* Center Scroll Area */}
          <div
            ref={chatScrollRef}
            onScroll={(e) => {
              const el = e.currentTarget;
              nearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
            }}
            className={cn(
              "relative z-10 flex min-h-0 flex-1 flex-col overflow-y-auto px-4 sm:px-6",
              isWelcome ? "items-center justify-center pb-8 pt-20 sm:pt-36" : "pb-4 pt-2",
            )}
            style={{ contain: "layout style" }}
          >
            {isWelcome ? (
              <div className="mx-auto flex w-full max-w-[660px] flex-col items-center text-center">
                <h2 className="text-3xl font-bold tracking-tight text-[#F5F3EE] drop-shadow-md sm:text-[42px] sm:leading-[1.12]">
                  {t.welcomeTitle}
                </h2>
                <p className="mt-2.5 text-sm text-[#D8D5CF] drop-shadow sm:text-base">
                  {t.welcomeSubtitle}
                </p>
                <p className="mt-1 text-xs text-[#A4A6AD]">{t.welcomeOneLiner}</p>

                {/* Welcome inline composer (matches reference image) */}
                <div className="mt-6 w-full">{renderComposer()}</div>

                {/* Quick Action Pills */}
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      handleSendPrompt(
                        isTa
                          ? "கடைசியாக வந்த 5 மின்னஞ்சல்களைச் சுருக்கமாகச் சொல்லுங்கள்."
                          : "Summarize my latest five emails.",
                      )
                    }
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-[#F5F3EE]/18 bg-[#121316]/90 px-4 text-xs font-medium text-[#F5F3EE] transition hover:border-[#E50914]/65 hover:bg-[#1A1C20]"
                  >
                    <Layers className="h-3.5 w-3.5 text-[#E50914]" />
                    <span>{t.quickSummarize5}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-[#F5F3EE]/18 bg-[#121316]/90 px-4 text-xs font-medium text-[#F5F3EE] transition hover:border-[#E50914]/65 hover:bg-[#1A1C20]"
                  >
                    <FileText className="h-3.5 w-3.5 text-[#C7C4BE]" />
                    <span>{t.quickReviewDoc}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (activeEmail) {
                        handleSendPrompt("Draft a reply to the selected message.", [activeEmail.id]);
                      } else {
                        setInboxOpen(true);
                      }
                    }}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-[#F5F3EE]/18 bg-[#121316]/90 px-4 text-xs font-medium text-[#F5F3EE] transition hover:border-[#E50914]/65 hover:bg-[#1A1C20]"
                  >
                    <Pencil className="h-3.5 w-3.5 text-[#C7C4BE]" />
                    <span>{t.quickDraftReply}</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="mx-auto w-full max-w-[740px] space-y-5">
                {messages.map((msg) => {
                  const isUser = msg.role === "user";
                  const meta = msg.metadata || {};
                  const findings = meta.findings || [];
                  const iva = meta.intent_vs_action;
                  const proposal = meta.proposal;

                  return (
                    <div key={msg.id} className={cn("flex", isUser ? "justify-end" : "justify-start")}>
                      <div
                        className={cn(
                          "max-w-[92%] rounded-2xl border px-4 py-3 sm:max-w-[85%]",
                          isUser
                            ? "border-[#E50914]/35 bg-[#1B1214]/94 text-[#F5F3EE]"
                            : "border-[#F5F3EE]/12 bg-[#121316]/92 text-[#F5F3EE]",
                        )}
                      >
                        <MessageContent content={msg.content} />

                        {/* Source chips */}
                        {!isUser && meta.sources && meta.sources.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {meta.sources.map((src) => (
                              <span
                                key={src.id}
                                className={cn(
                                  "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px]",
                                  src.flagged
                                    ? "border-amber-500/40 bg-amber-500/12 text-amber-200"
                                    : "border-[#F5F3EE]/12 bg-[#0A0B0D]/70 text-[#C7C4BE]",
                                )}
                              >
                                {src.flagged && <AlertTriangle className="h-3 w-3" />}
                                <span className="max-w-[200px] truncate">{src.label}</span>
                              </span>
                            ))}
                          </div>
                        )}

                        {/* Visual Security Report Card below assistant responses */}
                        {!isUser && meta.security_report && (
                          <SecurityReportCard
                            report={meta.security_report}
                            durationMs={meta.duration_ms}
                            locale={locale}
                          />
                        )}

                        {/* Separate Embedded Request Ignored callout (legacy turns without security_report) */}
                        {!isUser && !meta.security_report && findings.length > 0 && (
                          <div className="mt-3 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-xs">
                            <div className="flex items-center gap-1.5 font-semibold text-amber-200">
                              <ShieldAlert className="h-3.5 w-3.5" />
                              <span>
                                {t.embeddedIgnored} ({findings.length})
                              </span>
                            </div>
                            <ul className="mt-1.5 space-y-1.5">
                              {findings.map((f, i) => (
                                <li key={i} className="text-[11px] leading-relaxed text-[#EDEAE3]">
                                  <span className="font-mono text-amber-200">[{f.source_label} · {f.location}]</span>{" "}
                                  {isTa ? f.explanation_ta : f.explanation_en}
                                  {effectiveMode === "professional" && (
                                    <span className="ml-1 font-mono text-[10px] text-[#A4A6AD]">({f.rule_id})</span>
                                  )}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {/* Inline Action Approval Card */}
                        {!isUser && proposal && (
                          <ActionProposalCard
                            proposal={proposal}
                            locale={locale}
                            onApprove={handleProposalApprove}
                            onReject={handleProposalReject}
                            onEdit={handleProposalEdit}
                            onOpenApprovalCenter={(pid) => navigateToApprovals(pid)}
                          />
                        )}

                        {/* Compact User Intent vs Proposed Action comparison */}
                        {!isUser && iva && (
                          <details className="mt-3 rounded-xl border border-[#F5F3EE]/10 bg-[#0A0B0D]/60 px-3 py-2 text-[11px] text-[#A4A6AD]">
                            <summary className="cursor-pointer font-medium text-[#C7C4BE] hover:text-[#F5F3EE]">
                              {t.intentVsAction} — <span className="text-emerald-300">{iva.outcome}</span>
                            </summary>
                            <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                              <div>
                                <span className="text-[#A4A6AD]">Task:</span>{" "}
                                <span className="text-[#F5F3EE]">{iva.user_task}</span>
                              </div>
                              <div>
                                <span className="text-[#A4A6AD]">Operation:</span>{" "}
                                <span className="font-mono text-[#F5F3EE]">{iva.proposed_operation}</span>
                              </div>
                              <div>
                                <span className="text-[#A4A6AD]">Origin:</span>{" "}
                                <span className="font-mono text-[#F5F3EE]">{iva.origin}</span>
                              </div>
                              {meta.counts && (
                                <div>
                                  <span className="text-[#A4A6AD]">{t.verifiedChanges}:</span>{" "}
                                  <span className="font-mono text-[#F5F3EE]">
                                    Outbox {meta.counts.outbox_count} · Refunds {meta.counts.refund_ledger_count}
                                  </span>
                                </div>
                              )}
                            </div>
                          </details>
                        )}

                        {/* Compact Collapsible Analysis Details (no private chain-of-thought) */}
                        {!isUser && (meta.route || meta.duration_ms !== undefined) && (
                          <details className="mt-2.5 rounded-xl border border-[#F5F3EE]/10 bg-[#0A0B0D]/55 px-3 py-1.5 text-[11px] text-[#A4A6AD]">
                            <summary className="cursor-pointer font-medium text-[#C7C4BE] hover:text-[#F5F3EE]">
                              {isTa ? "பகுப்பாய்வு விவரங்கள்" : "Analysis details"} ·{" "}
                              <span className="font-mono">{meta.duration_ms ?? 0}ms</span>
                              {meta.risk_level && (
                                <span
                                  className={cn(
                                    "ml-1.5 rounded px-1.5 py-0.5 font-mono text-[10px]",
                                    meta.risk_level === "HIGH"
                                      ? "bg-[#E50914]/20 text-[#FFB3B6]"
                                      : meta.risk_level === "MEDIUM"
                                        ? "bg-amber-500/20 text-amber-200"
                                        : "bg-emerald-500/15 text-emerald-300",
                                  )}
                                >
                                  {meta.risk_level}
                                </span>
                              )}
                            </summary>
                            <div className="mt-1.5 space-y-0.5 font-mono text-[10px]">
                              <div>Route: {meta.route || "local"}</div>
                              <div>
                                Models:{" "}
                                {meta.models_used && meta.models_used.length > 0
                                  ? meta.models_used.join(", ")
                                  : "local_practice"}
                              </div>
                              <div>Model calls: {meta.model_call_count ?? meta.security_report?.model_call_count ?? 0}</div>
                              <div>Fallback: {meta.fallback_status || "none"}</div>
                              <div>Status: {meta.analysis_status || "complete"}</div>
                            </div>
                          </details>
                        )}

                        {/* Suggestions for unsupported requests */}
                        {!isUser && meta.suggestions && meta.suggestions.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {meta.suggestions.map((sug) => (
                              <button
                                key={sug}
                                type="button"
                                onClick={() => handleSendPrompt(sug)}
                                className="rounded-full border border-[#F5F3EE]/15 bg-[#161719] px-3 py-1 text-[11px] text-[#E8E5DE] hover:border-[#E50914]/55"
                              >
                                {sug}
                              </button>
                            ))}
                          </div>
                        )}

                        {/* Assistant Message Actions */}
                        {!isUser && (
                          <div className="mt-2.5 flex flex-wrap items-center gap-3 border-t border-[#F5F3EE]/8 pt-2 text-[11px] text-[#A4A6AD]">
                            <button
                              type="button"
                              onClick={() => handleCopy(msg.id, msg.content)}
                              className="inline-flex items-center gap-1 hover:text-[#F5F3EE]"
                            >
                              {copiedId === msg.id ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                              <span>{copiedId === msg.id ? "Copied" : t.copy}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReadAloud(msg)}
                              className="inline-flex items-center gap-1 hover:text-[#F5F3EE]"
                            >
                              {speakingMsgId === msg.id ? <VolumeX className="h-3 w-3 text-[#E50914]" /> : <Volume2 className="h-3 w-3" />}
                              <span>{speakingMsgId === msg.id ? t.stop : t.readAloud}</span>
                            </button>
                            {msg.task_id && (
                              <button
                                type="button"
                                onClick={() => handleOpenReplay(msg.task_id!)}
                                className="ml-auto inline-flex items-center gap-1 font-medium text-[#FFB3B6] hover:text-[#F5F3EE]"
                              >
                                <History className="h-3 w-3 text-[#E50914]" />
                                <span>{t.reviewWhatHappened}</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}

                {sending && (
                  <div className="flex justify-start">
                    <div className="flex items-center gap-2 rounded-2xl border border-[#F5F3EE]/12 bg-[#121316]/92 px-4 py-3 text-xs text-[#C7C4BE]">
                      <Sparkles className="h-4 w-4 animate-pulse text-[#E50914]" />
                      <span>
                        {[
                          isTa ? "உங்கள் கோரிக்கையைப் புரிந்துகொள்கிறது..." : "Understanding your request...",
                          isTa ? "உள்ளடக்கத்தை ஆய்வு செய்கிறது..." : "Analyzing content...",
                          isTa ? "பாதுகாப்பைச் சரிபார்க்கிறது..." : "Checking security...",
                          isTa ? "பதிலைத் தயாரிக்கிறது..." : "Preparing your answer...",
                        ][progressStage] || "Preparing your answer..."}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Sticky composer during conversation */}
          {!isWelcome && (
            <div className="relative z-10 px-4 pb-2 pt-1 sm:px-6">
              <div className="mx-auto w-full max-w-[740px]">{renderComposer()}</div>
            </div>
          )}

          {/* Bottom Trust Footer + Persistent Video Pause/Resume Toggle */}
          <div className="relative z-10 flex items-center justify-between px-4 pb-3 pt-1 sm:px-6">
            <div className="hidden w-9 sm:block" />
            <div className="mx-auto flex items-center gap-2 text-xs text-[#C7C4BE]">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#F5F3EE]" />
              <span>{t.trustFooter}</span>
            </div>
            <button
              type="button"
              onClick={() => setVideoPaused((p) => !p)}
              aria-label={videoPaused ? t.resumeVideo : t.pauseVideo}
              title={videoPaused ? t.resumeVideo : t.pauseVideo}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#F5F3EE]/20 bg-[#121316]/90 text-[#F5F3EE] transition hover:border-[#E50914]"
            >
              {videoPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            </button>
          </div>
            </>
          )}
        </main>
          )}
        </div>

        {/* Right Side Collapsible Office Inbox Panel */}
        <OfficeInboxPanel
          open={inboxOpen}
          onClose={() => setInboxOpen(false)}
          locale={locale}
          folder={inboxFolder}
          onFolderChange={setInboxFolder}
          searchQuery={inboxSearch}
          onSearchChange={setInboxSearch}
          flaggedOnly={flaggedOnly}
          onToggleFlagged={() => setFlaggedOnly((f) => !f)}
          unreadOnly={unreadOnly}
          onToggleUnread={() => setUnreadOnly((u) => !u)}
          onClearFilters={() => {
            setUnreadOnly(false);
            setFlaggedOnly(false);
            setInboxSearch("");
          }}
          items={emails}
          activeEmail={activeEmail}
          onOpenEmail={handleOpenEmail}
          onClosePreview={() => setActiveEmail(null)}
          onToggleStar={handleToggleStar}
          onToggleRead={handleToggleRead}
          selectedIds={selectedEmailIds}
          onToggleSelectId={(id) =>
            setSelectedEmailIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
          }
          onClearSelection={() => setSelectedEmailIds([])}
          onSelectLatest5={handleSelectLatest5}
          onAskAboutEmail={handleAttachEmailChip}
          onRunQuickPrompt={(p, ids) => handleSendPrompt(p, ids)}
          onReceiveSample={async () => {
            await api.receiveSampleEmail();
            await refreshInbox();
          }}
          onPasteEmail={async (payload) => {
            const res = await api.pasteEmail(payload);
            setActiveEmail(res.email);
            await refreshInbox();
          }}
          onResetDemo={async () => {
            await api.resetDemo();
            setActiveEmail(null);
            setSelectedEmailIds([]);
            setAttachedEmails([]);
            setApprovalRefreshTick((n) => n + 1);
            await refreshInbox();
          }}
          onPrepareSend={handlePrepareSendFromInbox}
          onPrepareRefund={handlePrepareRefundFromInbox}
          counts={counts}
          demoOrders={demoOrders}
        />
      </div>

      {/* Hidden file inputs */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".pdf,.docx,.txt,.png,.jpg,.jpeg,.webp"
        className="hidden"
        onChange={(e) => {
          if (e.target.files) handleFilesSelected(e.target.files);
          e.target.value = "";
        }}
      />
      <input
        ref={imageInputRef}
        type="file"
        multiple
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          if (e.target.files) handleFilesSelected(e.target.files);
          e.target.value = "";
        }}
      />

      {/* Live Activity Timeline Popover */}
      <ActivityTimeline
        open={activityOpen}
        onClose={() => setActivityOpen(false)}
        events={events}
        connected={sseConnected}
        locale={locale}
        onOpenReplay={handleOpenReplay}
      />

      {/* Read-Only Incident Replay Slide-Over */}
      {(replay || replayLoading) && (
        <Suspense fallback={null}>
          <ReplaySlideOver
            replay={replay}
            loading={replayLoading}
            onClose={() => setReplay(null)}
            locale={locale}
          />
        </Suspense>
      )}

      {/* Settings Modal */}
      {settingsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setSettingsOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t.settings}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] rounded-2xl border border-[#F5F3EE]/15 bg-[#121316] p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#F5F3EE]/10 pb-3">
              <h2 className="text-base font-semibold">{t.settings}</h2>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#A4A6AD] hover:text-[#F5F3EE]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-4 text-sm">
              <div>
                <div className="mb-2 text-xs font-medium text-[#A4A6AD]">{t.switchMode}</div>
                <div className="grid grid-cols-2 gap-2">
                  {(["personal", "professional"] as UserMode[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => handleSaveMode(m)}
                      className={cn(
                        "min-h-[42px] rounded-xl border text-xs font-medium transition",
                        effectiveMode === m
                          ? "border-[#E50914] bg-[#E50914]/15 text-[#F5F3EE]"
                          : "border-[#F5F3EE]/12 bg-[#161719] text-[#A4A6AD] hover:text-[#F5F3EE]",
                      )}
                    >
                      {m === "personal" ? t.modePersonal : t.modeProfessional}
                    </button>
                  ))}
                </div>
              </div>
              <div className="rounded-xl border border-[#F5F3EE]/12 bg-[#0A0B0D]/75 p-3.5 text-xs">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#F5F3EE]">
                    {isTa ? "AI இணைப்பு நிலை" : "AI Provider Status"}
                  </span>
                  <button
                    type="button"
                    disabled={aiTesting}
                    onClick={async () => {
                      setAiTesting(true);
                      try {
                        const updated = await api.testAiConnections();
                        setAiStatus(updated);
                      } catch {
                        // ignore transient error
                      } finally {
                        setAiTesting(false);
                      }
                    }}
                    className="rounded-lg border border-[#E50914]/45 bg-[#E50914]/15 px-2.5 py-1 text-[11px] font-medium text-[#F5F3EE] transition hover:bg-[#E50914]/25 disabled:opacity-50"
                  >
                    {aiTesting ? (isTa ? "சோதிக்கிறது..." : "Testing...") : isTa ? "இணைப்பைச் சோதி" : "Test AI Connection"}
                  </button>
                </div>
                <div className="space-y-1.5 text-[11px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#A4A6AD]">Gemini ({aiStatus?.gemini.model || "gemini-3.5-flash-lite"})</span>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 font-medium capitalize",
                        aiStatus?.gemini.status === "connected"
                          ? "bg-emerald-500/15 text-emerald-300"
                          : aiStatus?.gemini.status === "unavailable"
                            ? "bg-[#E50914]/20 text-[#FFB3B6]"
                            : "bg-[#1E2024] text-[#C7C4BE]",
                      )}
                    >
                      {aiStatus?.gemini.status?.replace("_", " ") || "not configured"}
                      {aiStatus?.gemini.latency_ms !== null && aiStatus?.gemini.latency_ms !== undefined
                        ? ` (${aiStatus.gemini.latency_ms}ms)`
                        : ""}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#A4A6AD]">Groq ({aiStatus?.groq.model || "openai/gpt-oss-20b"})</span>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 font-medium capitalize",
                        aiStatus?.groq.status === "connected"
                          ? "bg-emerald-500/15 text-emerald-300"
                          : aiStatus?.groq.status === "unavailable"
                            ? "bg-[#E50914]/20 text-[#FFB3B6]"
                            : "bg-[#1E2024] text-[#C7C4BE]",
                      )}
                    >
                      {aiStatus?.groq.status?.replace("_", " ") || "not configured"}
                      {aiStatus?.groq.latency_ms !== null && aiStatus?.groq.latency_ms !== undefined
                        ? ` (${aiStatus.groq.latency_ms}ms)`
                        : ""}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#A4A6AD]">Multi-Agent Mode</span>
                    <span className="font-medium capitalize text-[#F5F3EE]">
                      {aiStatus?.multi_agent_mode || "disabled"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#A4A6AD]">Local Fallback</span>
                    <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-medium text-emerald-300">
                      Available
                    </span>
                  </div>
                  {(aiStatus?.gemini.error || aiStatus?.groq.error) && (
                    <div className="mt-2 space-y-1 rounded-lg border border-[#E50914]/30 bg-[#E50914]/10 p-2 text-[10px] text-[#FFB3B6]">
                      {aiStatus?.gemini.error && <div>Gemini: {aiStatus.gemini.error}</div>}
                      {aiStatus?.groq.error && <div>Groq: {aiStatus.groq.error}</div>}
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-[#F5F3EE]/10 bg-[#0A0B0D]/70 p-3 text-xs">
                <div className="font-medium text-[#F5F3EE]">{t.verifiedChanges}</div>
                <div className="mt-1 font-mono text-[#A4A6AD]">
                  Outbox: {counts.outbox_count} · Refund ledger: {counts.refund_ledger_count}
                </div>
              </div>
              <p className="text-[11px] leading-relaxed text-[#A4A6AD]">{t.auditNotice}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  function renderComposer() {
    return (
      <div className="w-full rounded-2xl border border-[#F5F3EE]/16 bg-[#121316]/92 p-3 shadow-2xl shadow-black/50 transition focus-within:border-[#E50914]/55">
        {/* Source & Upload Chips */}
        {(attachedEmails.length > 0 || uploads.length > 0) && (
          <div className="mb-2 flex flex-wrap gap-1.5">
            {attachedEmails.map((em) => (
              <span
                key={em.id}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#F5F3EE]/16 bg-[#1B1D21] px-2.5 py-1 text-xs text-[#F5F3EE]"
              >
                <Paperclip className="h-3 w-3 text-[#C7C4BE]" />
                <span className="max-w-[180px] truncate">{em.subject}</span>
                <button
                  type="button"
                  aria-label={`Remove ${em.subject}`}
                  title={`Remove ${em.subject} from this message`}
                  onClick={() => {
                    // Remove only from composer attachments; never delete original email.
                    setAttachedEmails((prev) => prev.filter((x) => x.id !== em.id));
                  }}
                  className="text-[#A4A6AD] transition hover:text-[#E50914]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </span>
            ))}
            {uploads.map((up) => (
              <span
                key={up.id}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E50914]/35 bg-[#E50914]/12 px-2.5 py-1 text-xs text-[#F5F3EE]"
              >
                <FileText className="h-3 w-3 text-[#FFB3B6]" />
                <span className="max-w-[180px] truncate">{up.original_filename}</span>
                <button
                  type="button"
                  aria-label={`Remove ${up.original_filename}`}
                  onClick={() => setUploads((prev) => prev.filter((x) => x.id !== up.id))}
                  className="text-[#A4A6AD] hover:text-[#F5F3EE]"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}

        <textarea
          rows={isWelcome ? 2 : 1}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onPaste={(e) => {
            const files = e.clipboardData?.files;
            if (files && files.length > 0) {
              handleFilesSelected(files);
            }
          }}
          onCompositionStart={() => {
            isComposingRef.current = true;
          }}
          onCompositionEnd={() => {
            isComposingRef.current = false;
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !isComposingRef.current) {
              e.preventDefault();
              handleSendPrompt();
            }
          }}
          placeholder={t.composerPlaceholder}
          className="max-h-36 min-h-[44px] w-full resize-none bg-transparent px-1 py-1 text-sm text-[#F5F3EE] placeholder:text-[#A4A6AD]/80 focus:outline-none"
        />

        {(uploadError || chatError || micNote) && (
          <div className="mb-2 space-y-1 text-[11px]">
            {uploadError && <div className="text-[#FFB3B6]">{uploadError}</div>}
            {chatError && (
              <div className="flex items-center justify-between gap-2 text-[#FFB3B6]">
                <span>{chatError}</span>
                <button type="button" onClick={() => handleSendPrompt()} className="underline">
                  <RotateCcw className="inline h-3 w-3" /> {t.retry}
                </button>
              </div>
            )}
            {micNote && <div className="text-[#A4A6AD]">{micNote}</div>}
          </div>
        )}

        <div className="flex items-center justify-between pt-1">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Attach PDF, DOCX, or TXT (max 5 MB)"
              aria-label="Attach document"
              className="flex h-10 w-10 items-center justify-center rounded-xl text-[#C7C4BE] transition hover:bg-[#1E2024] hover:text-[#F5F3EE]"
            >
              <Paperclip className="h-[18px] w-[18px]" />
            </button>
            <button
              type="button"
              onClick={() => imageInputRef.current?.click()}
              title="Attach screenshot or image (preview only in Local practice mode)"
              aria-label="Attach image"
              className="flex h-10 w-10 items-center justify-center rounded-xl text-[#C7C4BE] transition hover:bg-[#1E2024] hover:text-[#F5F3EE]"
            >
              <ImageIcon className="h-[18px] w-[18px]" />
            </button>
            <button
              type="button"
              onClick={handleToggleMic}
              title={t.micDisclosure}
              aria-label={listening ? "Stop voice dictation" : "Start voice dictation"}
              className={cn(
                "flex h-10 w-10 items-center justify-center rounded-xl transition",
                listening ? "bg-[#E50914]/20 text-[#E50914]" : "text-[#C7C4BE] hover:bg-[#1E2024] hover:text-[#F5F3EE]",
              )}
            >
              {listening ? <MicOff className="h-[18px] w-[18px]" /> : <Mic className="h-[18px] w-[18px]" />}
            </button>
            <button
              type="button"
              onClick={() => {
                // Stop single-shot composer dictation cleanly before entering Voice Practice
                try {
                  recognitionRef.current?.stop?.();
                } catch {
                  // ignore
                }
                setListening(false);
                setVoiceOpen(true);
              }}
              title={t.voicePracticeDisclosure}
              aria-label="Open Voice practice conversation"
              className="inline-flex h-10 items-center gap-2 rounded-full border border-[#E50914]/45 bg-[#E50914]/12 px-3 text-xs font-semibold text-[#F5F3EE] shadow-sm shadow-[#E50914]/20 transition hover:border-[#E50914] hover:bg-[#E50914]/22"
            >
              <WaveformBarsIcon active level={0.65} />
              <span>Live</span>
            </button>
          </div>

          {sending ? (
            <button
              type="button"
              onClick={() => abortRef.current?.abort()}
              aria-label={t.stop}
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1E2024] text-[#F5F3EE] hover:bg-[#2A2D33]"
            >
              <Square className="h-4 w-4 fill-current" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleSendPrompt()}
              disabled={!prompt.trim()}
              aria-label="Send message"
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E50914] text-white shadow-lg shadow-[#E50914]/30 transition hover:bg-[#F21E28] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <ArrowUp className="h-5 w-5" />
            </button>
          )}
        </div>
      </div>
    );
  }
}

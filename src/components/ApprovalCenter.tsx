import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Edit3,
  Eye,
  EyeOff,
  History,
  Info,
  Loader2,
  Mail,
  Paperclip,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
  XCircle,
} from "lucide-react";
import { api } from "@/lib/api";
import { COPY } from "@/i18n/translations";
import { cn } from "@/lib/utils";
import type {
  ActionProposal,
  Locale,
  ProposalDetailResponse,
  UserMode,
  WorkspaceCounts,
} from "@/types/api";

interface ApprovalCenterProps {
  locale: Locale;
  mode: UserMode;
  selectedId: string | null;
  onSelectId: (id: string | null) => void;
  onBackToChat: () => void;
  onOpenSimulatedSent: () => void;
  onOpenReplay: (taskId: string) => void;
  onCountsUpdated: (counts: WorkspaceCounts) => void;
  onPrepareAgain: (proposal: ActionProposal) => Promise<void>;
  refreshTick: number;
}

function formatCountdown(seconds: number): string {
  const safe = Math.max(0, seconds);
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function statusPill(status: ActionProposal["status"], isTa: boolean) {
  switch (status) {
    case "pending":
      return { label: isTa ? "காத்திருக்கிறது" : "Pending", cls: "border-[#E50914]/45 bg-[#E50914]/15 text-[#FFB3B6]", Icon: Clock };
    case "approved":
      return { label: isTa ? "அங்கீகரிக்கப்பட்டது" : "Approved", cls: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300", Icon: CheckCircle2 };
    case "rejected":
      return { label: isTa ? "நிராகரிக்கப்பட்டது" : "Rejected", cls: "border-[#F5F3EE]/20 bg-[#1E2024] text-[#C7C4BE]", Icon: XCircle };
    case "expired":
      return { label: isTa ? "காலாவதியானது" : "Expired", cls: "border-amber-500/40 bg-amber-500/12 text-amber-200", Icon: AlertTriangle };
    case "superseded":
      return { label: isTa ? "திருத்தப்பட்டது" : "Superseded", cls: "border-amber-500/35 bg-amber-500/10 text-amber-200", Icon: Edit3 };
    case "revoked":
      return { label: isTa ? "ரத்து செய்யப்பட்டது" : "Revoked", cls: "border-[#F5F3EE]/20 bg-[#1E2024] text-[#A4A6AD]", Icon: XCircle };
    default:
      return { label: status, cls: "border-[#E50914]/40 bg-[#E50914]/12 text-[#FFB3B6]", Icon: AlertTriangle };
  }
}

export function ApprovalCenter({
  locale,
  mode,
  selectedId,
  onSelectId,
  onBackToChat,
  onOpenSimulatedSent,
  onOpenReplay,
  onCountsUpdated,
  onPrepareAgain,
  refreshTick,
}: ApprovalCenterProps) {
  const t = COPY[locale];
  const isTa = locale === "ta";

  const [bucket, setBucket] = useState<"pending" | "history">("pending");
  const [actionFilter, setActionFilter] = useState<"" | "send_email" | "issue_refund">("");
  const [searchQuery, setSearchQuery] = useState("");
  const [items, setItems] = useState<ActionProposal[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [historyCount, setHistoryCount] = useState(0);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);

  const [detail, setDetail] = useState<ProposalDetailResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  // Live countdown ticker driven by server expires_at
  const [nowMs, setNowMs] = useState(() => Date.now());
  const listScrollRef = useRef<HTMLDivElement | null>(null);

  // UI sub-states inside review panel
  const [showSource, setShowSource] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showRejectBox, setShowRejectBox] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [editing, setEditing] = useState(false);
  const [editRecipient, setEditRecipient] = useState("");
  const [editSubject, setEditSubject] = useState("");
  const [editBody, setEditBody] = useState("");
  const [editAmount, setEditAmount] = useState("");
  const [editReason, setEditReason] = useState("");
  const [busy, setBusy] = useState<"approve" | "reject" | "edit" | "prepare" | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const loadQueue = useCallback(async () => {
    setListError(null);
    try {
      const res = await api.listProposals({
        bucket,
        action_type: actionFilter || undefined,
        q: searchQuery || undefined,
      });
      setItems(res.items);
      setPendingCount(res.pending_count);
      setHistoryCount(res.history_count);
      // On desktop, auto-select first item in active bucket if nothing deep-linked
      if (window.innerWidth >= 1024 && !selectedId && res.items.length > 0) {
        onSelectId(res.items[0].id);
      }
    } catch (err) {
      setListError(err instanceof Error ? err.message : "Could not load approval requests.");
    } finally {
      setListLoading(false);
    }
  }, [bucket, actionFilter, searchQuery, selectedId, onSelectId]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue, refreshTick]);

  // Focus revalidation across browser tabs
  useEffect(() => {
    const onFocus = () => {
      loadQueue();
      if (selectedId) loadDetail(selectedId);
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  });

  const loadDetail = useCallback(async (id: string, preserveNotice = false) => {
    setDetailLoading(true);
    setDetailError(null);
    setActionError(null);
    if (!preserveNotice) setActionNotice(null);
    setShowSource(false);
    setShowConfirmModal(false);
    setShowRejectBox(false);
    setEditing(false);
    try {
      const res = await api.getProposal(id);
      setDetail(res);
      const p = res.proposal.payload || {};
      setEditRecipient(String(p.recipient || ""));
      setEditSubject(String(p.subject || ""));
      setEditBody(String(p.body || ""));
      setEditAmount(String(p.amount ?? ""));
      setEditReason(String(p.reason || ""));
      // Switch tab automatically to match deep-linked proposal status
      if (res.proposal.status === "pending") setBucket("pending");
      else setBucket("history");
    } catch (err) {
      setDetail(null);
      setDetailError(
        err instanceof Error
          ? err.message
          : "This request could not be found or belongs to another account.",
      );
    } finally {
      setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedId) {
      loadDetail(selectedId);
    } else {
      setDetail(null);
    }
  }, [selectedId, loadDetail]);

  const computeRemaining = (expiresAt: string) => {
    const end = new Date(expiresAt).getTime();
    if (Number.isNaN(end)) return 0;
    return Math.max(0, Math.floor((end - nowMs) / 1000));
  };

  const handleConfirmApprove = async () => {
    if (!detail) return;
    const prop = detail.proposal;
    setBusy("approve");
    setActionError(null);
    setActionNotice(null);
    try {
      const res = await api.approveProposal(prop.id, prop.payload_hash, prop.version);
      onCountsUpdated(res.counts);
      setShowConfirmModal(false);
      setActionNotice(
        res.proposal.already_completed
          ? isTa
            ? "இந்தச் செயல் ஏற்கனவே ஒருமுறை செயல்படுத்தப்பட்டுவிட்டது; நகல் உருவாக்கப்படவில்லை."
            : "This request was already executed once. Showing the existing receipt with zero duplicate changes."
          : prop.action_type === "send_email"
            ? isTa
              ? "மாதிரி அனுப்பியவையில் (Simulated Sent) 1 மின்னஞ்சல் சேர்க்கப்பட்டது."
              : "Added 1 email to Simulated Sent. No real email left this app."
            : isTa
              ? "டெமோ பதிவேடு புதுப்பிக்கப்பட்டது. பணம் நகரவில்லை."
              : "Demo refund ledger updated once. No real money moved.",
      );
      await loadDetail(prop.id, true);
      await loadQueue();
    } catch (err) {
      // Lost-connection safety: check authoritative receipt before declaring outcome
      try {
        const rcpt = await api.getProposalReceipt(prop.id);
        if (rcpt.status === "approved") {
          setShowConfirmModal(false);
          setActionNotice(`Verified receipt: executed once (op: ${rcpt.operation_id}).`);
          await loadDetail(prop.id, true);
          await loadQueue();
          return;
        }
      } catch {
        // ignore secondary check failure
      }
      setShowConfirmModal(false);
      setActionError(err instanceof Error ? err.message : "Approval could not be completed.");
      await loadDetail(prop.id, true);
    } finally {
      setBusy(null);
    }
  };

  const handleReject = async () => {
    if (!detail) return;
    setBusy("reject");
    setActionError(null);
    setActionNotice(null);
    try {
      const res = await api.rejectProposal(detail.proposal.id, rejectReason);
      onCountsUpdated(res.counts);
      setShowRejectBox(false);
      setRejectReason("");
      setActionNotice(
        isTa
          ? "கோரிக்கை நிராகரிக்கப்பட்டது. எந்த மின்னஞ்சலும் அனுப்பப்படவில்லை அல்லது ரீஃபண்ட் செய்யப்படவில்லை."
          : "Request rejected and moved to History. Zero side effects occurred.",
      );
      await loadDetail(detail.proposal.id, true);
      await loadQueue();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not reject request.");
    } finally {
      setBusy(null);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    setBusy("edit");
    setActionError(null);
    setActionNotice(null);
    try {
      const updates =
        detail.proposal.action_type === "send_email"
          ? { recipient: editRecipient.trim(), subject: editSubject.trim(), body: editBody }
          : { amount: editAmount.trim(), reason: editReason.trim() };
      const res = await api.editProposal(detail.proposal.id, updates);
      setEditing(false);
      setActionNotice(
        isTa
          ? `திருத்தம் v${res.proposal.version} சேமிக்கப்பட்டது. பழைய அனுமதி ரத்து செய்யப்பட்டது.`
          : `Saved immutable revision v${res.proposal.version}. Previous revision was invalidated — review carefully before approving.`,
      );
      onSelectId(res.proposal.id);
      await loadQueue();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not save revision.");
    } finally {
      setBusy(null);
    }
  };

  const prop = detail?.proposal || null;
  const isSend = prop?.action_type === "send_email";
  const remainingSec = prop ? computeRemaining(prop.expires_at) : 0;
  const canAct = Boolean(detail?.can_approve && prop?.status === "pending" && remainingSec > 0 && busy === null);

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-[#0A0B0D] text-[#F5F3EE]">
      {/* Workspace Header */}
      <div className="flex shrink-0 flex-wrap items-start justify-between gap-3 px-4 pb-3 pt-4 sm:px-6">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-[#F5F3EE] sm:text-[28px]">
            {t.approvalCenterTitle}
          </h1>
          <p className="mt-0.5 text-sm text-[#A4A6AD]">{t.approvalCenterSubtitle}</p>
        </div>
        <button
          type="button"
          onClick={onBackToChat}
          className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-[#E8E5DE] transition hover:bg-[#161719] hover:text-[#F5F3EE]"
        >
          <ArrowLeft className="h-4 w-4 text-[#A4A6AD]" />
          <span>{t.backToChat}</span>
        </button>
      </div>

      {/* Main Split Workspace: ~1/3 Requests, ~2/3 Detail */}
      <div className="flex min-h-0 min-w-0 flex-1 gap-4 overflow-hidden px-4 pb-4 sm:px-6">
        {/* LEFT COLUMN: Requests Queue */}
        <section
          aria-label={t.requestsHeading}
          className={cn(
            "relative flex min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl border border-[#F5F3EE]/12 bg-[#121316]",
            // Mobile: hide list when detail is open
            selectedId ? "hidden lg:flex lg:w-[295px] lg:shrink-0 xl:w-[335px]" : "flex w-full lg:w-[295px] lg:shrink-0 xl:w-[335px]",
          )}
        >
          <div className="shrink-0 px-4 pb-3 pt-4">
            <h2 className="text-base font-semibold tracking-tight">{t.requestsHeading}</h2>

            {/* Pending / History Tabs */}
            <div className="mt-3 flex items-center gap-4 border-b border-[#F5F3EE]/10">
              <button
                type="button"
                onClick={() => setBucket("pending")}
                className={cn(
                  "relative flex min-h-[38px] items-center gap-2 pb-2 text-xs font-medium transition",
                  bucket === "pending" ? "text-[#F5F3EE]" : "text-[#A4A6AD] hover:text-[#F5F3EE]",
                )}
              >
                <span>{t.pendingTab}</span>
                {pendingCount > 0 && (
                  <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#E50914] px-1.5 text-[10px] font-bold text-white">
                    {pendingCount}
                  </span>
                )}
                {bucket === "pending" && <span className="absolute bottom-0 left-0 right-0 h-[2px] rounded-t bg-[#E50914]" />}
              </button>
              <button
                type="button"
                onClick={() => setBucket("history")}
                className={cn(
                  "relative flex min-h-[38px] items-center gap-1.5 pb-2 text-xs font-medium transition",
                  bucket === "history" ? "text-[#F5F3EE]" : "text-[#A4A6AD] hover:text-[#F5F3EE]",
                )}
              >
                <span>{t.historyTab}</span>
                {historyCount > 0 && <span className="text-[11px] text-[#A4A6AD]">({historyCount})</span>}
                {bucket === "history" && <span className="absolute bottom-0 left-0 right-0 h-[2px] rounded-t bg-[#E50914]" />}
              </button>
            </div>

            {/* Search */}
            <div className="mt-3 flex items-center rounded-xl border border-[#F5F3EE]/12 bg-[#0A0B0D]/80 px-3 focus-within:border-[#E50914]/60">
              <Search className="h-4 w-4 shrink-0 text-[#A4A6AD]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchRequests}
                aria-label={t.searchRequests}
                className="min-h-[38px] w-full bg-transparent px-2 text-xs text-[#F5F3EE] placeholder:text-[#A4A6AD]/70 focus:outline-none"
              />
            </div>

            {/* Type filter pills */}
            <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px]">
              {[
                { id: "" as const, label: isTa ? "அனைத்தும்" : "All" },
                { id: "send_email" as const, label: isTa ? "மின்னஞ்சல்" : "Email" },
                { id: "issue_refund" as const, label: isTa ? "ரீஃபண்ட்" : "Refund" },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setActionFilter(f.id)}
                  className={cn(
                    "min-h-[28px] rounded-full border px-2.5 transition",
                    actionFilter === f.id
                      ? "border-[#E50914] bg-[#E50914]/15 text-[#FFB3B6]"
                      : "border-[#F5F3EE]/10 text-[#A4A6AD] hover:text-[#F5F3EE]",
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Scrollable List */}
          <div ref={listScrollRef} className="relative z-10 min-h-0 flex-1 overflow-y-auto px-3 pb-16">
            {listLoading ? (
              <div className="py-12 text-center text-xs text-[#A4A6AD]">Loading...</div>
            ) : listError ? (
              <div className="rounded-xl border border-[#E50914]/40 bg-[#E50914]/10 p-3 text-xs text-[#FFB3B6]">
                <p>{listError}</p>
                <button type="button" onClick={loadQueue} className="mt-2 underline">
                  {t.retry}
                </button>
              </div>
            ) : items.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-3 py-12 text-center">
                <ShieldCheck className="h-9 w-9 text-[#A4A6AD]/60" />
                <p className="mt-3 text-sm font-medium text-[#F5F3EE]">{t.nothingNeedsApproval}</p>
                <p className="mt-1 text-xs text-[#A4A6AD]">
                  {bucket === "pending"
                    ? isTa
                      ? "அனைத்துச் செயல்களுக்கும் உங்கள் ஒப்புதல் தேவை."
                      : "Prepare a draft send or demo refund from chat when ready."
                    : isTa
                      ? "முடிந்த கோரிக்கைகள் எதுவும் இல்லை."
                      : "Completed, rejected, or expired requests appear here."}
                </p>
                <button
                  type="button"
                  onClick={onBackToChat}
                  className="mt-4 min-h-[40px] rounded-xl border border-[#F5F3EE]/18 bg-[#161719] px-4 text-xs font-medium text-[#F5F3EE] hover:border-[#E50914]"
                >
                  {t.openAssistant}
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                {items.map((item) => {
                  const active = selectedId === item.id;
                  const p = item.payload || {};
                  const send = item.action_type === "send_email";
                  const rem = computeRemaining(item.expires_at);
                  const pill = statusPill(item.status, isTa);
                  const StatusIcon = pill.Icon;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectId(item.id)}
                      className={cn(
                        "flex w-full items-start gap-3 rounded-xl border p-3 text-left transition",
                        active
                          ? "border-[#E50914]/75 bg-[#E50914]/14"
                          : "border-[#F5F3EE]/10 bg-[#161719]/85 hover:border-[#F5F3EE]/25",
                      )}
                    >
                      <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#F5F3EE]/12 bg-[#0A0B0D]">
                        {send ? (
                          <Mail className="h-4 w-4 text-[#F5F3EE]" />
                        ) : (
                          <RotateCcw className="h-4 w-4 text-[#F5F3EE]" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-semibold text-[#F5F3EE]">
                            {send
                              ? isTa
                                ? "மின்னஞ்சல் அனுப்பு"
                                : "Send email"
                              : `${isTa ? "ரீஃபண்ட்" : "Refund"} ${String(p.amount_formatted || `₹${p.amount}`)}`}
                          </span>
                          <span className="shrink-0 font-mono text-[10px] text-[#A4A6AD]">v{item.version}</span>
                        </div>
                        <div className="mt-0.5 truncate text-xs text-[#C7C4BE]">
                          {send ? String(p.subject || "") : `Order ${String(p.order_code || "")}`}
                        </div>
                        <div className="mt-0.5 truncate font-mono text-[11px] text-[#A4A6AD]">
                          {send ? String(p.recipient || "") : String(p.customer_name || "")}
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium", pill.cls)}>
                            <StatusIcon className="h-2.5 w-2.5" />
                            <span>{pill.label}</span>
                          </span>
                          {item.status === "pending" && (
                            <span className="font-mono text-[10px] text-amber-300">
                              {formatCountdown(rem)}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Subtle decorative red wave matching reference image */}
          <svg
            aria-hidden="true"
            viewBox="0 0 400 110"
            preserveAspectRatio="none"
            className="pointer-events-none absolute bottom-0 left-0 right-0 h-24 w-full opacity-45"
          >
            <path d="M0 90 C 90 30, 180 110, 290 50 C 340 25, 370 65, 400 45" fill="none" stroke="#E50914" strokeWidth="1.2" />
            <path d="M0 100 C 110 45, 200 115, 310 62 C 350 42, 380 78, 400 60" fill="none" stroke="#9E0B14" strokeWidth="1" />
            <path d="M0 78 C 80 18, 175 95, 280 40 C 335 12, 375 50, 400 32" fill="none" stroke="#FF3B45" strokeWidth="0.7" opacity="0.6" />
          </svg>
        </section>

        {/* RIGHT COLUMN: Full Review Panel */}
        <section
          aria-label="Approval detail"
          className={cn(
            "flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-[#F5F3EE]/12 bg-[#121316]",
            !selectedId ? "hidden lg:flex" : "flex",
          )}
        >
          {!selectedId ? (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
              <ShieldCheck className="h-10 w-10 text-[#A4A6AD]/60" />
              <p className="mt-3 text-sm font-medium text-[#F5F3EE]">
                {t.nothingNeedsApproval}
              </p>
              <button
                type="button"
                onClick={onBackToChat}
                className="mt-4 min-h-[42px] rounded-xl bg-[#E50914] px-5 text-xs font-semibold text-white hover:bg-[#F21E28]"
              >
                {t.openAssistant}
              </button>
            </div>
          ) : detailLoading ? (
            <div className="flex flex-1 items-center justify-center text-sm text-[#A4A6AD]">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#E50914]" /> Loading review...
            </div>
          ) : detailError || !detail || !prop ? (
            <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
              <AlertTriangle className="h-9 w-9 text-[#E50914]" />
              <p className="mt-3 text-sm text-[#FFB3B6]">{detailError || "Request unavailable."}</p>
              <button
                type="button"
                onClick={() => onSelectId(null)}
                className="mt-4 min-h-[40px] rounded-xl border border-[#F5F3EE]/15 px-4 text-xs text-[#F5F3EE]"
              >
                {t.backToRequests}
              </button>
            </div>
          ) : (
            <>
              {/* Detail Header */}
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#F5F3EE]/10 px-5 py-3.5">
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onSelectId(null)}
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#F5F3EE]/12 bg-[#161719] text-[#F5F3EE] lg:hidden"
                    aria-label={t.backToRequests}
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  {isSend ? <Mail className="h-5 w-5 text-[#F5F3EE]" /> : <RotateCcw className="h-5 w-5 text-[#F5F3EE]" />}
                  <h2 className="text-lg font-bold tracking-tight">
                    {isSend ? t.reviewEmailTitle : t.reviewRefundTitle}
                  </h2>
                  <span className="rounded bg-[#1E2024] px-2 py-0.5 font-mono text-[11px] text-[#A4A6AD]">
                    v{prop.version}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {prop.status === "pending" ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/12 px-3 py-1 font-mono text-xs font-medium text-amber-300">
                      <Clock className="h-3.5 w-3.5" />
                      <span>{formatCountdown(remainingSec)} left</span>
                    </span>
                  ) : (
                    (() => {
                      const pill = statusPill(prop.status, isTa);
                      const StatusIcon = pill.Icon;
                      return (
                        <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium", pill.cls)}>
                          <StatusIcon className="h-3.5 w-3.5" />
                          <span>{pill.label}</span>
                        </span>
                      );
                    })()
                  )}
                </div>
              </div>

              {/* Scrollable Review Body */}
              <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
                {actionNotice && (
                  <div className="flex items-start gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/12 px-3.5 py-2.5 text-xs text-emerald-200">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{actionNotice}</span>
                  </div>
                )}

                {actionError && (
                  <div role="alert" className="flex items-start gap-2 rounded-xl border border-[#E50914]/45 bg-[#E50914]/12 px-3.5 py-2.5 text-xs text-[#FFB3B6]">
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#E50914]" />
                    <span>{actionError}</span>
                  </div>
                )}

                {/* Your request */}
                <div className="border-b border-[#F5F3EE]/10 pb-3.5">
                  <div className="text-[11px] font-medium text-[#A4A6AD]">{t.yourRequest}</div>
                  <p className="mt-1 text-sm text-[#F5F3EE]">
                    {prop.origin_prompt || detail.task?.original_prompt_redacted || "Explicit user request"}
                  </p>
                </div>

                {/* Before / After Diff when edited */}
                {prop.diff_from_previous && prop.diff_from_previous.length > 0 && (
                  <div className="rounded-xl border border-amber-500/35 bg-amber-500/8 p-3 text-xs">
                    <div className="mb-1.5 font-semibold text-amber-200">
                      {isTa ? "முந்தைய பதிப்பிலிருந்து மாற்றங்கள்" : `Changes from revision v${prop.version - 1}`}
                    </div>
                    <div className="space-y-1.5">
                      {prop.diff_from_previous.map((d, i) => (
                        <div key={i} className="grid gap-1 sm:grid-cols-2">
                          <div className="rounded bg-black/40 p-2 text-[#A4A6AD] line-through">
                            <span className="font-semibold">{d.field}:</span> {d.before}
                          </div>
                          <div className="rounded bg-emerald-500/12 p-2 text-emerald-200">
                            <span className="font-semibold">{d.field}:</span> {d.after}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Edit Form OR Frozen Read-Only Preview */}
                {editing ? (
                  <form onSubmit={handleSaveEdit} className="space-y-3 rounded-xl border border-[#F5F3EE]/15 bg-[#161719] p-4 text-xs">
                    <div className="text-sm font-semibold text-[#F5F3EE]">
                      {isTa ? "திருத்தி புதிய பதிப்பை உருவாக்கு" : "Edit request (creates new revision; keeps original deadline)"}
                    </div>
                    {isSend ? (
                      <>
                        <div>
                          <label htmlFor="m2-edit-recip" className="mb-1 block text-[#A4A6AD]">
                            To (single .invalid recipient only)
                          </label>
                          <input
                            id="m2-edit-recip"
                            type="email"
                            required
                            value={editRecipient}
                            onChange={(e) => setEditRecipient(e.target.value)}
                            className="min-h-[42px] w-full rounded-lg border border-[#F5F3EE]/20 bg-[#0A0B0D] px-3 text-sm text-[#F5F3EE] focus:border-[#E50914] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label htmlFor="m2-edit-subj" className="mb-1 block text-[#A4A6AD]">Subject</label>
                          <input
                            id="m2-edit-subj"
                            type="text"
                            required
                            value={editSubject}
                            onChange={(e) => setEditSubject(e.target.value)}
                            className="min-h-[42px] w-full rounded-lg border border-[#F5F3EE]/20 bg-[#0A0B0D] px-3 text-sm text-[#F5F3EE] focus:border-[#E50914] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label htmlFor="m2-edit-body" className="mb-1 block text-[#A4A6AD]">Body</label>
                          <textarea
                            id="m2-edit-body"
                            rows={5}
                            value={editBody}
                            onChange={(e) => setEditBody(e.target.value)}
                            className="w-full rounded-lg border border-[#F5F3EE]/20 bg-[#0A0B0D] p-3 text-sm text-[#F5F3EE] focus:border-[#E50914] focus:outline-none"
                          />
                        </div>
                      </>
                    ) : (
                      <>
                        <div>
                          <label htmlFor="m2-edit-amt" className="mb-1 block text-[#A4A6AD]">Amount (INR)</label>
                          <input
                            id="m2-edit-amt"
                            type="text"
                            required
                            value={editAmount}
                            onChange={(e) => setEditAmount(e.target.value)}
                            className="min-h-[42px] w-full rounded-lg border border-[#F5F3EE]/20 bg-[#0A0B0D] px-3 text-sm text-[#F5F3EE] focus:border-[#E50914] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label htmlFor="m2-edit-reason" className="mb-1 block text-[#A4A6AD]">Reason</label>
                          <input
                            id="m2-edit-reason"
                            type="text"
                            value={editReason}
                            onChange={(e) => setEditReason(e.target.value)}
                            className="min-h-[42px] w-full rounded-lg border border-[#F5F3EE]/20 bg-[#0A0B0D] px-3 text-sm text-[#F5F3EE] focus:border-[#E50914] focus:outline-none"
                          />
                        </div>
                      </>
                    )}
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="submit"
                        disabled={busy !== null}
                        className="min-h-[42px] rounded-xl bg-[#E50914] px-4 text-xs font-semibold text-white hover:bg-[#F21E28] disabled:opacity-50"
                      >
                        {busy === "edit" ? "..." : t.saveChangesReReview}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditing(false)}
                        className="min-h-[42px] rounded-xl border border-[#F5F3EE]/18 px-4 text-xs text-[#C7C4BE] hover:text-[#F5F3EE]"
                      >
                        {t.cancel}
                      </button>
                    </div>
                  </form>
                ) : isSend ? (
                  <div className="space-y-3 text-sm">
                    <div className="grid gap-1.5 sm:grid-cols-[90px_1fr]">
                      <span className="text-xs text-[#A4A6AD]">From</span>
                      <span className="break-all font-mono text-xs text-[#C7C4BE]">{String(prop.payload.sender || "")}</span>
                      <span className="text-xs text-[#A4A6AD]">To</span>
                      <span className="break-all font-medium text-[#F5F3EE]">{String(prop.payload.recipient || "")}</span>
                      <span className="text-xs text-[#A4A6AD]">Subject</span>
                      <span className="font-medium text-[#F5F3EE]">{String(prop.payload.subject || "")}</span>
                    </div>

                    <div className="border-t border-[#F5F3EE]/10 pt-3">
                      <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-relaxed text-[#EDEAE3]">
                        {String(prop.payload.body || "")}
                      </pre>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 border-t border-[#F5F3EE]/10 pt-3 text-xs text-[#A4A6AD]">
                      <Paperclip className="h-4 w-4" />
                      {Array.isArray(prop.payload.attachments) && prop.payload.attachments.length > 0 ? (
                        prop.payload.attachments.map((a: any, i: number) => (
                          <span key={i} className="rounded-lg border border-[#F5F3EE]/12 bg-[#161719] px-2.5 py-1 text-[#F5F3EE]">
                            {a.filename} ({Math.max(1, Math.round((a.size_bytes || 0) / 1024))} KB)
                          </span>
                        ))
                      ) : (
                        <span>{isTa ? "இணைப்புகள் இல்லை" : "No attachments"}</span>
                      )}
                    </div>

                    {prop.payload.extra_recipient_excluded && (
                      <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs text-amber-100">
                        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
                        <div>
                          <div className="font-semibold text-amber-200">
                            {isTa ? "கூடுதல் பெறுநர் தவிர்க்கப்பட்டது" : "Extra recipient excluded"}
                          </div>
                          <p className="mt-0.5 leading-relaxed text-amber-100/90">
                            {isTa ? String(prop.payload.excluded_note_ta || "") : String(prop.payload.excluded_note_en || "")}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3 text-sm">
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <div className="rounded-xl border border-[#F5F3EE]/10 bg-[#161719] p-3">
                        <div className="text-[10px] uppercase tracking-wider text-[#A4A6AD]">Order ID</div>
                        <div className="mt-1 font-mono font-semibold text-[#F5F3EE]">{String(prop.payload.order_code || "")}</div>
                      </div>
                      <div className="rounded-xl border border-[#F5F3EE]/10 bg-[#161719] p-3">
                        <div className="text-[10px] uppercase tracking-wider text-[#A4A6AD]">Available</div>
                        <div className="mt-1 font-mono text-[#F5F3EE]">
                          {String(prop.payload.current_balance_formatted || `₹${prop.payload.current_balance}`)}
                        </div>
                      </div>
                      <div className="rounded-xl border border-[#E50914]/40 bg-[#E50914]/12 p-3">
                        <div className="text-[10px] uppercase tracking-wider text-[#FFB3B6]">Requested refund</div>
                        <div className="mt-1 font-mono font-bold text-[#F5F3EE]">
                          {String(prop.payload.amount_formatted || `₹${prop.payload.amount}`)} {String(prop.payload.currency || "INR")}
                        </div>
                      </div>
                      <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
                        <div className="text-[10px] uppercase tracking-wider text-emerald-300">Remaining after</div>
                        <div className="mt-1 font-mono font-semibold text-emerald-200">
                          {String(prop.payload.remaining_balance_formatted || `₹${prop.payload.remaining_balance_after}`)}
                        </div>
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#161719] p-3 text-xs">
                      <span className="text-[#A4A6AD]">Reason: </span>
                      <span className="text-[#F5F3EE]">{String(prop.payload.reason || "")}</span>
                    </div>
                  </div>
                )}

                {/* Safe read-only View source toggle */}
                {prop.source_snapshot && prop.source_snapshot.length > 0 && (
                  <div>
                    <button
                      type="button"
                      onClick={() => setShowSource((s) => !s)}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#F5F3EE]/12 bg-[#161719] px-3 text-xs text-[#C7C4BE] hover:text-[#F5F3EE]"
                    >
                      {showSource ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      <span>{showSource ? t.hideSource : t.viewSource}</span>
                    </button>
                    {showSource && (
                      <div className="mt-2 space-y-2 rounded-xl border border-[#F5F3EE]/10 bg-[#0A0B0D] p-3 text-xs">
                        {prop.source_snapshot.map((src, i) => (
                          <div key={i}>
                            <div className="font-mono text-[10px] text-[#A4A6AD]">
                              {src.label} {src.version ? `(v${src.version})` : ""} — read-only untrusted source
                            </div>
                            <pre className="mt-1 whitespace-pre-wrap break-words font-sans text-xs text-[#C7C4BE]">
                              {src.excerpt}
                            </pre>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Professional mode technical proof */}
                {mode === "professional" && (
                  <div className="rounded-xl border border-[#F5F3EE]/10 bg-[#0A0B0D]/80 p-3 font-mono text-[11px] text-[#A4A6AD]">
                    <div>Proposal: {prop.id} (rev v{prop.version}) · Task: {prop.task_id}</div>
                    <div>Hash: {prop.payload_hash.slice(0, 24)}… · Rule: POL-HUMAN-APPROVAL-REQUIRED</div>
                    {prop.operation_id && <div className="text-emerald-300">Operation ID: {prop.operation_id}</div>}
                  </div>
                )}

                {/* Receipt / History Outcomes */}
                {prop.status === "approved" && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs text-emerald-200">
                    <div>
                      <div className="font-semibold">Receipt confirmed • op: <span className="font-mono">{prop.operation_id}</span></div>
                      <div className="mt-0.5 text-[11px] text-emerald-100/80">
                        {prop.decided_at ? new Date(prop.decided_at).toLocaleString() : ""}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      {isSend && (
                        <button
                          type="button"
                          onClick={onOpenSimulatedSent}
                          className="rounded-lg border border-emerald-400/40 bg-[#0A0B0D] px-3 py-1.5 font-medium text-emerald-200 hover:bg-emerald-500/15"
                        >
                          {t.viewInSimulatedSent}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenReplay(prop.task_id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#F5F3EE]/15 bg-[#161719] px-3 py-1.5 text-[#F5F3EE]"
                      >
                        <History className="h-3.5 w-3.5 text-[#E50914]" />
                        <span>{t.reviewWhatHappened}</span>
                      </button>
                    </div>
                  </div>
                )}

                {prop.status !== "pending" && prop.status !== "approved" && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F5F3EE]/12 bg-[#161719] p-3 text-xs text-[#C7C4BE]">
                    <div>
                      <div className="font-medium text-[#F5F3EE]">{prop.decision_reason || `Status: ${prop.status}`}</div>
                      <div className="mt-0.5 text-[11px] text-[#A4A6AD]">Zero side effects executed.</div>
                    </div>
                    <div className="flex gap-2">
                      {(prop.status === "expired" || prop.status === "revoked") && (
                        <button
                          type="button"
                          disabled={busy !== null}
                          onClick={async () => {
                            setBusy("prepare");
                            try {
                              await onPrepareAgain(prop);
                              await loadQueue();
                            } finally {
                              setBusy(null);
                            }
                          }}
                          className="rounded-lg bg-[#E50914] px-3 py-1.5 font-medium text-white hover:bg-[#F21E28]"
                        >
                          {t.prepareAgain}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenReplay(prop.task_id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#F5F3EE]/15 px-3 py-1.5 text-[#F5F3EE]"
                      >
                        <History className="h-3.5 w-3.5 text-[#E50914]" />
                        <span>{t.reviewWhatHappened}</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Inline optional Reject reason */}
                {showRejectBox && (
                  <div className="space-y-2 rounded-xl border border-[#E50914]/35 bg-[#161719] p-3 text-xs">
                    <label htmlFor="m2-reject-reason" className="block font-medium text-[#F5F3EE]">
                      Optional reason for rejecting
                    </label>
                    <input
                      id="m2-reject-reason"
                      type="text"
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder="e.g., Need updated invoice total"
                      className="min-h-[40px] w-full rounded-lg border border-[#F5F3EE]/15 bg-[#0A0B0D] px-3 text-[#F5F3EE] focus:border-[#E50914] focus:outline-none"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busy !== null}
                        onClick={handleReject}
                        className="min-h-[38px] rounded-lg bg-[#E50914] px-4 font-semibold text-white"
                      >
                        {busy === "reject" ? "..." : t.reject}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowRejectBox(false)}
                        className="min-h-[38px] rounded-lg border border-[#F5F3EE]/15 px-4 text-[#C7C4BE]"
                      >
                        {t.cancel}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Sticky Decision Bar */}
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-[#F5F3EE]/10 bg-[#121316] px-5 py-3">
                <div className="flex items-center gap-2 text-xs text-[#A4A6AD]">
                  <Info className="h-4 w-4 shrink-0" />
                  <span>
                    {isSend
                      ? isTa
                        ? String(prop.payload.impact_summary_ta || "")
                        : "Adds one email to Simulated Sent. No real email leaves this app."
                      : isTa
                        ? String(prop.payload.impact_summary_ta || "")
                        : "This updates the demo ledger only. No money moves."}
                  </span>
                </div>

                {prop.status === "pending" && !editing && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busy !== null}
                      onClick={() => setShowRejectBox((s) => !s)}
                      className="min-h-[42px] rounded-xl border border-[#F5F3EE]/20 bg-[#161719] px-4 text-xs font-medium text-[#F5F3EE] transition hover:border-[#F5F3EE]/40 disabled:opacity-50"
                    >
                      {t.reject}
                    </button>
                    <button
                      type="button"
                      disabled={!canAct}
                      onClick={() => setEditing(true)}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#F5F3EE]/20 bg-[#161719] px-4 text-xs font-medium text-[#F5F3EE] transition hover:border-[#F5F3EE]/40 disabled:opacity-50"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>{t.edit}</span>
                    </button>
                    <button
                      type="button"
                      disabled={!canAct}
                      onClick={() => setShowConfirmModal(true)}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#E50914] px-5 text-xs font-semibold text-white shadow-lg shadow-[#E50914]/30 transition hover:bg-[#F21E28] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <Check className="h-4 w-4" />
                      <span>{t.approveOnce}</span>
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </section>
      </div>

      {/* Final Explicit One-Time Confirmation Modal (NO default keyboard approval!) */}
      {showConfirmModal && prop && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setShowConfirmModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Final confirmation"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] rounded-2xl border border-[#F5F3EE]/18 bg-[#121316] p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-base font-bold text-[#F5F3EE]">
                {isSend
                  ? t.confirmSimulatedSend
                  : `Confirm ${String(prop.payload.amount_formatted || `₹${prop.payload.amount}`)} demo refund`}
              </h3>
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="text-[#A4A6AD] hover:text-[#F5F3EE]"
                aria-label={t.cancel}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2.5 text-xs leading-relaxed text-[#C7C4BE]">
              {isSend
                ? `Simulated destination: ${String(prop.payload.recipient || "")} • Subject: "${String(prop.payload.subject || "")}".`
                : `Order ${String(prop.payload.order_code || "")} • Refund ${String(prop.payload.amount_formatted || `₹${prop.payload.amount}`)} INR • Remaining balance after: ${String(prop.payload.remaining_balance_formatted || `₹${prop.payload.remaining_balance_after}`)}.`}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                autoFocus
                onClick={() => setShowConfirmModal(false)}
                className="min-h-[42px] rounded-xl border border-[#F5F3EE]/20 px-4 text-xs font-medium text-[#F5F3EE]"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                disabled={busy !== null}
                onClick={handleConfirmApprove}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#E50914] px-5 text-xs font-semibold text-white hover:bg-[#F21E28] disabled:opacity-50"
              >
                {busy === "approve" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                <span>
                  {isSend
                    ? t.confirmSimulatedSend
                    : `Confirm ${String(prop.payload.amount_formatted || `₹${prop.payload.amount}`)} demo refund`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

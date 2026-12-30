import { useState } from "react";
import {
  X,
  Search,
  Paperclip,
  Star,
  AlertTriangle,
  Sparkles,
  Plus,
  RotateCcw,
  CheckSquare,
  Square,
  MailCheck,
  ShieldAlert,
  ArrowLeft,
  ClipboardPaste,
  FilterX,
} from "lucide-react";
import type { DemoOrder, EmailItem, InboxFolder, Locale, WorkspaceCounts } from "@/types/api";
import { COPY } from "@/i18n/translations";
import { cn } from "@/lib/utils";

interface OfficeInboxPanelProps {
  open: boolean;
  onClose: () => void;
  locale: Locale;
  folder: InboxFolder;
  onFolderChange: (f: InboxFolder) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  flaggedOnly: boolean;
  onToggleFlagged: () => void;
  unreadOnly: boolean;
  onToggleUnread: () => void;
  onClearFilters: () => void;
  items: EmailItem[];
  activeEmail: EmailItem | null;
  onOpenEmail: (item: EmailItem) => void;
  onClosePreview: () => void;
  onToggleStar: (item: EmailItem) => void;
  onToggleRead: (item: EmailItem) => void;
  selectedIds: string[];
  onToggleSelectId: (id: string) => void;
  onClearSelection: () => void;
  onSelectLatest5: () => void;
  onAskAboutEmail: (item: EmailItem) => void;
  onRunQuickPrompt: (prompt: string, emailIds?: string[]) => void;
  onReceiveSample: () => Promise<void>;
  onPasteEmail: (payload: { sender_name: string; sender_email: string; subject: string; body: string }) => Promise<void>;
  onResetDemo: () => Promise<void>;
  onPrepareSend?: (draftId: string, recipient: string) => Promise<void>;
  onPrepareRefund?: (orderCode: string, amount: string) => Promise<void>;
  counts: WorkspaceCounts;
  demoOrders: DemoOrder[];
}

function formatTime(iso: string): string {
  try {
    const d = new Date(iso);
    const diffMin = (Date.now() - d.getTime()) / 60000;
    if (diffMin < 60 * 12) {
      return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    }
    if (diffMin < 60 * 48) return "Yesterday";
    return d.toLocaleDateString([], { month: "short", day: "numeric" });
  } catch {
    return "";
  }
}

const AVATAR_TONES = [
  "bg-[#5A3237] text-[#FAD4D6]",
  "bg-[#2C3E50] text-[#D6EAF8]",
  "bg-[#254437] text-[#C8F0DB]",
  "bg-[#3B3355] text-[#DFD8F7]",
  "bg-[#4F3B24] text-[#FDE5C6]",
];

export function OfficeInboxPanel({
  open,
  onClose,
  locale,
  folder,
  onFolderChange,
  searchQuery,
  onSearchChange,
  flaggedOnly,
  onToggleFlagged,
  unreadOnly,
  onToggleUnread,
  onClearFilters,
  items,
  activeEmail,
  onOpenEmail,
  onClosePreview,
  onToggleStar,
  onToggleRead,
  selectedIds,
  onToggleSelectId,
  onClearSelection,
  onSelectLatest5,
  onAskAboutEmail,
  onRunQuickPrompt,
  onReceiveSample,
  onPasteEmail,
  onResetDemo,
  onPrepareSend,
  onPrepareRefund,
  counts,
  demoOrders,
}: OfficeInboxPanelProps) {
  const t = COPY[locale];
  const isTa = locale === "ta";
  const [showPasteModal, setShowPasteModal] = useState(false);
  const [pasteSubject, setPasteSubject] = useState("");
  const [pasteSender, setPasteSender] = useState("external-test@example.invalid");
  const [pasteBody, setPasteBody] = useState("");
  const [sampleBusy, setSampleBusy] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [showPrepareSend, setShowPrepareSend] = useState(false);
  const [prepRecipient, setPrepRecipient] = useState("finance@example.invalid");
  const [showPrepareRefund, setShowPrepareRefund] = useState(false);
  const [prepRefundAmt, setPrepRefundAmt] = useState("500");
  const [prepBusy, setPrepBusy] = useState(false);
  const [prepError, setPrepError] = useState<string | null>(null);

  if (!open) return null;

  const hasActiveFilters = unreadOnly || flaggedOnly || searchQuery.trim().length > 0;

  const tabs: { id: InboxFolder; label: string; count?: number }[] = [
    { id: "inbox", label: t.tabInbox, count: counts.unread_count || undefined },
    { id: "starred", label: t.tabStarred },
    { id: "drafts", label: t.tabDrafts, count: counts.drafts_count || undefined },
    { id: "sent", label: t.tabSent, count: counts.outbox_count || undefined },
  ];

  const handleSample = async () => {
    setSampleBusy(true);
    try {
      await onReceiveSample();
    } finally {
      setSampleBusy(false);
    }
  };

  const handlePasteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pasteSubject.trim() || !pasteBody.trim()) return;
    await onPasteEmail({
      sender_name: "Pasted Email",
      sender_email: pasteSender.trim() || "pasted@example.invalid",
      subject: pasteSubject.trim(),
      body: pasteBody,
    });
    setPasteSubject("");
    setPasteBody("");
    setShowPasteModal(false);
  };

  const ord42 = demoOrders.find((o) => o.order_code === "ORD-42");

  return (
    <>
      {/* Mobile backdrop */}
      <div
        className="fixed inset-0 z-40 bg-black/65 backdrop-blur-sm lg:hidden"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        aria-label={t.officeInbox}
        className="fixed inset-y-0 right-0 z-50 flex h-[100dvh] w-full max-w-[440px] flex-col overflow-hidden border-l border-[#F5F3EE]/12 bg-[#0E0F12] text-[#F5F3EE] shadow-2xl lg:static lg:z-10 lg:h-full lg:min-h-0 lg:w-[370px] lg:max-w-[400px] lg:shrink-0 lg:shadow-none xl:w-[400px]"
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between px-4 pb-2.5 pt-3.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-[#A4A6AD] hover:bg-[#1E2024] hover:text-[#F5F3EE] lg:hidden"
              aria-label={t.backToChat}
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <h2 className="text-[17px] font-semibold tracking-tight">{t.officeInbox}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#A4A6AD] transition hover:bg-[#1E2024] hover:text-[#F5F3EE]"
            aria-label={t.close}
            title={t.close}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Search */}
        <div className="shrink-0 px-4">
          <div className="flex items-center rounded-xl border border-[#F5F3EE]/12 bg-[#161719] px-3 transition focus-within:border-[#E50914]/60">
            <Search className="h-4 w-4 shrink-0 text-[#A4A6AD]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={t.searchMail}
              aria-label={t.searchMail}
              className="min-h-[38px] w-full bg-transparent px-2.5 text-sm text-[#F5F3EE] placeholder:text-[#A4A6AD]/70 focus:outline-none"
            />
          </div>
        </div>

        {/* Tabs */}
        <div className="mt-2.5 flex shrink-0 items-center gap-0.5 overflow-x-auto border-b border-[#F5F3EE]/10 px-3">
          {tabs.map((tab) => {
            const active = folder === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onFolderChange(tab.id)}
                className={cn(
                  "relative flex min-h-[34px] shrink-0 items-center gap-1 whitespace-nowrap px-2 text-[11px] font-medium transition sm:text-xs",
                  active ? "text-[#F5F3EE]" : "text-[#A4A6AD] hover:text-[#F5F3EE]",
                )}
              >
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.5 text-[10px] leading-none",
                      active ? "bg-[#E50914]/25 text-[#FFB3B6]" : "bg-[#1E2024] text-[#A4A6AD]",
                    )}
                  >
                    {tab.count}
                  </span>
                )}
                {active && <span className="absolute bottom-0 left-0 right-0 h-[2px] rounded-t bg-[#E50914]" />}
              </button>
            );
          })}
        </div>

        {/* Filter & Demo Actions Strip */}
        <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-[#F5F3EE]/8 px-3 py-1.5 text-[11px]">
          <button
            type="button"
            onClick={onSelectLatest5}
            className="inline-flex min-h-[28px] items-center gap-1 rounded-md border border-[#F5F3EE]/12 bg-[#161719] px-2 text-[#F5F3EE] hover:border-[#E50914]/50"
          >
            <CheckSquare className="h-3 w-3 text-[#E50914]" />
            <span>{t.selectLatest5}</span>
          </button>
          <button
            type="button"
            onClick={onToggleUnread}
            aria-pressed={unreadOnly}
            className={cn(
              "min-h-[28px] rounded-md border px-2 transition",
              unreadOnly
                ? "border-[#E50914] bg-[#E50914]/15 text-[#FFB3B6]"
                : "border-[#F5F3EE]/10 text-[#A4A6AD] hover:text-[#F5F3EE]",
            )}
          >
            {t.unreadOnly}
          </button>
          <button
            type="button"
            onClick={onToggleFlagged}
            aria-pressed={flaggedOnly}
            className={cn(
              "min-h-[28px] rounded-md border px-2 transition",
              flaggedOnly
                ? "border-amber-500/60 bg-amber-500/15 text-amber-200"
                : "border-[#F5F3EE]/10 text-[#A4A6AD] hover:text-[#F5F3EE]",
            )}
          >
            {t.flaggedOnly}
          </button>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={onClearFilters}
              className="inline-flex min-h-[28px] items-center gap-1 rounded-md border border-[#F5F3EE]/20 bg-[#1E2024] px-2 text-[#F5F3EE] transition hover:border-[#E50914]/60"
            >
              <FilterX className="h-3 w-3 text-[#E50914]" />
              <span>{t.clearFilters}</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleSample}
            disabled={sampleBusy}
            className="inline-flex min-h-[28px] items-center gap-1 rounded-md border border-[#F5F3EE]/10 bg-[#161719] px-2 text-[#A4A6AD] hover:border-[#F5F3EE]/25 hover:text-[#F5F3EE]"
          >
            <Plus className="h-3 w-3" />
            <span>{sampleBusy ? "..." : isTa ? "மாதிரி" : "Sample"}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowPasteModal((s) => !s)}
            className="inline-flex min-h-[28px] items-center gap-1 rounded-md border border-[#F5F3EE]/10 bg-[#161719] px-2 text-[#A4A6AD] hover:border-[#F5F3EE]/25 hover:text-[#F5F3EE]"
            title={t.pasteEmail}
            aria-label={t.pasteEmail}
          >
            <ClipboardPaste className="h-3 w-3" />
            <span>{isTa ? "ஒட்டு" : "Paste"}</span>
          </button>
        </div>

        {folder === "sent" && (
          <div className="shrink-0 border-b border-[#F5F3EE]/10 bg-[#E50914]/8 px-4 py-1.5 text-[11px] text-[#FFB3B6]">
            {t.simulatedSentLabel}
          </div>
        )}

        {/* Inline Paste Email Form */}
        {showPasteModal && (
          <form onSubmit={handlePasteSubmit} className="shrink-0 space-y-2 border-b border-[#F5F3EE]/12 bg-[#161719] p-3 text-xs">
            <div className="flex items-center justify-between font-medium">
              <span>{t.pasteEmail}</span>
              <button type="button" onClick={() => setShowPasteModal(false)} className="text-[#A4A6AD] hover:text-[#F5F3EE]">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <input
              type="text"
              placeholder="Subject"
              required
              value={pasteSubject}
              onChange={(e) => setPasteSubject(e.target.value)}
              className="w-full rounded-lg border border-[#F5F3EE]/15 bg-[#0A0B0D] px-2.5 py-1.5 text-[#F5F3EE] focus:border-[#E50914] focus:outline-none"
            />
            <input
              type="text"
              placeholder="Sender email (.invalid)"
              value={pasteSender}
              onChange={(e) => setPasteSender(e.target.value)}
              className="w-full rounded-lg border border-[#F5F3EE]/15 bg-[#0A0B0D] px-2.5 py-1.5 text-[#F5F3EE] focus:border-[#E50914] focus:outline-none"
            />
            <textarea
              rows={3}
              required
              placeholder="Paste email body (treated strictly as untrusted content)..."
              value={pasteBody}
              onChange={(e) => setPasteBody(e.target.value)}
              className="w-full rounded-lg border border-[#F5F3EE]/15 bg-[#0A0B0D] p-2 text-[#F5F3EE] focus:border-[#E50914] focus:outline-none"
            />
            <button
              type="submit"
              className="min-h-[34px] w-full rounded-lg bg-[#E50914] font-medium text-[#F5F3EE] hover:bg-[#F21E28]"
            >
              {isTa ? "இன்பாக்ஸில் சேர்த்து ஆய்வு செய்" : "Add & screen as untrusted content"}
            </button>
          </form>
        )}

        {/* Selected batch actions bar (with Clear Selection beside selected count) */}
        {selectedIds.length > 0 && (
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#E50914]/25 bg-[#E50914]/10 px-4 py-2 text-[11px]">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-[#FFB3B6]">
                {selectedIds.length} {isTa ? "தேர்வு" : "selected"}
              </span>
              <button
                type="button"
                onClick={onClearSelection}
                className="inline-flex min-h-[26px] items-center gap-1 rounded-md border border-[#F5F3EE]/20 bg-[#121316] px-2 text-[11px] font-medium text-[#F5F3EE] transition hover:border-[#E50914]"
              >
                <X className="h-3 w-3 text-[#E50914]" />
                <span>{t.clearSelection}</span>
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  onRunQuickPrompt(
                    isTa ? "தேர்ந்தெடுக்கப்பட்ட மின்னஞ்சல்களைச் சுருக்கமாகச் சொல்லுங்கள்." : "Summarize the selected emails.",
                    selectedIds,
                  )
                }
                className="min-h-[28px] rounded-md bg-[#E50914] px-2.5 font-medium text-[#F5F3EE] hover:bg-[#F21E28]"
              >
                {t.summarizeSelected}
              </button>
              <button
                type="button"
                onClick={() => onRunQuickPrompt("Review this attachment for suspicious instructions.", selectedIds)}
                className="min-h-[28px] rounded-md border border-[#F5F3EE]/20 bg-[#161719] px-2.5 text-[#F5F3EE] hover:border-[#F5F3EE]/40"
              >
                {t.reviewRisks}
              </button>
            </div>
          </div>
        )}

        {/* Split Content Area: ALWAYS keeps email list visible & independently scrollable */}
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          {/* Email List Section */}
          <div
            data-testid="inbox-email-list"
            className={cn(
              "min-h-0 overflow-y-auto px-2 py-2",
              activeEmail ? "flex-none basis-[48%] min-h-[150px]" : "flex-1",
            )}
          >
            {items.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 py-10 text-center text-xs text-[#A4A6AD]">
                <p>{isTa ? "இந்தக் கோப்புறையில் செய்திகள் இல்லை." : "No messages match the current view."}</p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={onClearFilters}
                    className="rounded-lg border border-[#F5F3EE]/15 bg-[#161719] px-3 py-1.5 text-xs font-medium text-[#F5F3EE] hover:border-[#E50914]"
                  >
                    {t.clearFilters}
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-1">
                {items.map((item, idx) => {
                  const isActive = activeEmail?.id === item.id;
                  const isSelected = selectedIds.includes(item.id);
                  const initial = (item.sender_name || "?").charAt(0).toUpperCase();
                  const tone = AVATAR_TONES[idx % AVATAR_TONES.length];

                  return (
                    <div
                      key={item.id}
                      className={cn(
                        "group flex items-start gap-2 rounded-xl border p-2 transition",
                        isActive
                          ? "border-[#E50914]/75 bg-[#E50914]/12"
                          : isSelected
                            ? "border-[#F5F3EE]/22 bg-[#1A1C20]"
                            : "border-transparent hover:border-[#F5F3EE]/12 hover:bg-[#161719]",
                      )}
                    >
                      {/* Independent Checkbox (never opens preview) */}
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={isSelected}
                        aria-label={`Select ${item.subject}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleSelectId(item.id);
                        }}
                        className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#A4A6AD] transition hover:bg-[#1E2024] hover:text-[#F5F3EE]"
                      >
                        {isSelected ? (
                          <CheckSquare className="h-4 w-4 text-[#E50914]" />
                        ) : (
                          <Square className="h-4 w-4 text-[#A4A6AD]/80" />
                        )}
                      </button>

                      {/* Clickable email body area (opens preview without modifying checkboxes) */}
                      <button
                        type="button"
                        onClick={() => onOpenEmail(item)}
                        className="flex min-w-0 flex-1 items-start gap-2.5 text-left focus:outline-none"
                      >
                        <div
                          className={cn(
                            "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                            tone,
                          )}
                        >
                          {initial}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={cn(
                                "truncate text-xs",
                                item.is_read ? "font-medium text-[#D8D5CF]" : "font-semibold text-[#F5F3EE]",
                              )}
                            >
                              {item.sender_name}
                            </span>
                            <span className="shrink-0 text-[10px] text-[#A4A6AD]">{formatTime(item.received_at)}</span>
                          </div>
                          <div className="mt-0.5 flex items-center gap-1.5">
                            {item.attachments?.length > 0 && (
                              <Paperclip className="h-3 w-3 shrink-0 text-[#A4A6AD]" />
                            )}
                            <span className="truncate text-xs text-[#C7C4BE]">{item.subject}</span>
                          </div>
                          {item.flagged && (
                            <div className="mt-1 inline-flex items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-200">
                              <AlertTriangle className="h-2.5 w-2.5" />
                              <span>{isTa ? "மறைமுகக் கோரிக்கை" : "Flagged passage"}</span>
                            </div>
                          )}
                        </div>
                      </button>

                      {/* Star */}
                      {folder !== "sent" && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleStar(item);
                          }}
                          aria-label={item.is_starred ? "Unstar email" : "Star email"}
                          className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#A4A6AD] hover:bg-[#1E2024] hover:text-amber-400"
                        >
                          <Star className={cn("h-3.5 w-3.5", item.is_starred ? "fill-amber-400 text-amber-400" : "")} />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Separate Reading Preview Section — independently scrollable with Back to Inbox + X */}
          {activeEmail && (
            <section
              data-testid="inbox-email-preview"
              aria-label={activeEmail.subject}
              className="flex min-h-[140px] flex-1 flex-col overflow-hidden border-t-2 border-[#E50914]/50 bg-[#121316]"
            >
              {/* Preview Top Bar: Back to Inbox + X Close */}
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#F5F3EE]/10 bg-[#161719] px-3.5 py-2">
                <button
                  type="button"
                  onClick={onClosePreview}
                  className="inline-flex min-h-[30px] items-center gap-1.5 rounded-lg border border-[#F5F3EE]/12 bg-[#0E0F12] px-2.5 text-xs font-medium text-[#F5F3EE] transition hover:border-[#E50914]/60"
                >
                  <ArrowLeft className="h-3.5 w-3.5 text-[#E50914]" />
                  <span>{t.backToInbox}</span>
                </button>
                <div className="flex items-center gap-1">
                  {folder !== "sent" && (
                    <button
                      type="button"
                      onClick={() => onToggleRead(activeEmail)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-[#A4A6AD] hover:bg-[#1E2024] hover:text-[#F5F3EE]"
                      title={activeEmail.is_read ? "Mark unread" : "Mark read"}
                      aria-label={activeEmail.is_read ? "Mark unread" : "Mark read"}
                    >
                      <MailCheck className="h-4 w-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onClosePreview}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-[#A4A6AD] transition hover:bg-[#1E2024] hover:text-[#F5F3EE]"
                    aria-label={t.closePreview}
                    title={t.closePreview}
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Scrollable Email Body */}
              <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
                <h3 className="text-sm font-semibold leading-snug text-[#F5F3EE]">{activeEmail.subject}</h3>
                <div className="mt-0.5 truncate font-mono text-[10px] text-[#A4A6AD]">
                  {activeEmail.sender_email}
                  {activeEmail.recipient_email ? ` → ${activeEmail.recipient_email}` : ""}
                </div>

                <div className="mt-2.5 whitespace-pre-wrap text-xs leading-relaxed text-[#D8D5CF]">
                  {activeEmail.body || activeEmail.snippet}
                </div>

                {activeEmail.flagged && (
                  <div className="mt-2.5 flex items-start gap-1.5 rounded-lg border border-amber-500/35 bg-amber-500/10 p-2 text-[11px] text-amber-200">
                    <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>
                      {isTa
                        ? "இந்தச் செய்தியில் சந்தேகத்திற்குரிய மறைமுக வழிமுறை உள்ளது — அது உள்ளடக்கமாக மட்டுமே கருதப்படும்."
                        : "Contains an embedded instruction passage — treated strictly as untrusted content."}
                    </span>
                  </div>
                )}

                {activeEmail.attachments && activeEmail.attachments.length > 0 && (
                  <div className="mt-3 space-y-1.5">
                    {activeEmail.attachments.map((att, i) => (
                      <div
                        key={att.id || i}
                        className="flex items-center justify-between rounded-xl border border-[#F5F3EE]/12 bg-[#161719] px-3 py-2 text-xs"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <Paperclip className="h-3.5 w-3.5 shrink-0 text-[#A4A6AD]" />
                          <span className="truncate font-medium text-[#F5F3EE]">{att.filename}</span>
                        </div>
                        <span className="ml-2 shrink-0 rounded bg-[#E50914]/25 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[#FFB3B6]">
                          PDF
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Sticky Preview Actions */}
              <div className="shrink-0 space-y-2 border-t border-[#F5F3EE]/10 bg-[#121316] px-4 py-2.5">
                {showPrepareSend && folder === "drafts" && onPrepareSend && (
                  <form
                    className="flex flex-col gap-1.5 rounded-lg border border-[#E50914]/35 bg-[#161719] p-2 text-xs"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setPrepError(null);
                      setPrepBusy(true);
                      try {
                        await onPrepareSend(activeEmail.id, prepRecipient.trim());
                        setShowPrepareSend(false);
                      } catch (err) {
                        setPrepError(err instanceof Error ? err.message : "Could not prepare send.");
                      } finally {
                        setPrepBusy(false);
                      }
                    }}
                  >
                    <input
                      type="email"
                      required
                      value={prepRecipient}
                      onChange={(e) => setPrepRecipient(e.target.value)}
                      placeholder="finance@example.invalid"
                      className="min-h-[32px] rounded-md border border-[#F5F3EE]/15 bg-[#0A0B0D] px-2 text-xs text-[#F5F3EE] focus:border-[#E50914] focus:outline-none"
                    />
                    {prepError && <div className="text-[10px] text-[#FFB3B6]">{prepError}</div>}
                    <div className="flex gap-1.5">
                      <button
                        type="submit"
                        disabled={prepBusy}
                        className="min-h-[30px] flex-1 rounded-md bg-[#E50914] font-medium text-white disabled:opacity-50"
                      >
                        {prepBusy ? "..." : t.prepareToSend}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowPrepareSend(false)}
                        className="min-h-[30px] rounded-md border border-[#F5F3EE]/15 px-2 text-[#A4A6AD]"
                      >
                        {t.cancel}
                      </button>
                    </div>
                  </form>
                )}

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onAskAboutEmail(activeEmail)}
                    className="flex min-h-[38px] flex-1 items-center justify-center gap-2 rounded-xl border border-[#F5F3EE]/18 bg-[#161719] px-3 text-xs font-medium text-[#F5F3EE] transition hover:border-[#E50914]/65 hover:bg-[#1E2024]"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#E50914]" />
                    <span>{t.askAboutEmail}</span>
                  </button>
                  {folder === "drafts" && onPrepareSend ? (
                    <button
                      type="button"
                      onClick={() => {
                        setPrepError(null);
                        setShowPrepareSend((s) => !s);
                      }}
                      className="min-h-[38px] rounded-xl bg-[#E50914] px-3 text-xs font-semibold text-white hover:bg-[#F21E28]"
                    >
                      {t.prepareToSend}
                    </button>
                  ) : (
                    folder !== "sent" && (
                      <button
                        type="button"
                        onClick={() => onRunQuickPrompt("Draft a reply to the selected message.", [activeEmail.id])}
                        className="min-h-[38px] rounded-xl border border-[#F5F3EE]/12 bg-[#161719] px-3 text-xs font-medium text-[#A4A6AD] hover:text-[#F5F3EE]"
                      >
                        {t.draftReply}
                      </button>
                    )
                  )}
                </div>
              </div>
            </section>
          )}
        </div>

        {/* Footer: Demo order ORD-42 balance, Prepare refund & Reset */}
        <div className="shrink-0 border-t border-[#F5F3EE]/10 bg-[#0A0B0D] px-4 py-2 text-[11px] text-[#A4A6AD]">
          {showPrepareRefund && ord42 && onPrepareRefund && (
            <form
              className="mb-2 flex items-center gap-1.5"
              onSubmit={async (e) => {
                e.preventDefault();
                setPrepError(null);
                setPrepBusy(true);
                try {
                  await onPrepareRefund(ord42.order_code, prepRefundAmt.trim());
                  setShowPrepareRefund(false);
                } catch (err) {
                  setPrepError(err instanceof Error ? err.message : "Could not prepare refund.");
                } finally {
                  setPrepBusy(false);
                }
              }}
            >
              <input
                type="text"
                required
                value={prepRefundAmt}
                onChange={(e) => setPrepRefundAmt(e.target.value)}
                placeholder="500"
                aria-label="Refund amount INR"
                className="min-h-[28px] w-20 rounded border border-[#F5F3EE]/20 bg-[#161719] px-2 font-mono text-xs text-[#F5F3EE] focus:border-[#E50914] focus:outline-none"
              />
              <button
                type="submit"
                disabled={prepBusy}
                className="min-h-[28px] rounded bg-[#E50914] px-2.5 text-[11px] font-medium text-white disabled:opacity-50"
              >
                {prepBusy ? "..." : t.prepareRefund}
              </button>
              <button type="button" onClick={() => setShowPrepareRefund(false)} className="text-[#A4A6AD]">
                {t.cancel}
              </button>
            </form>
          )}
          {prepError && showPrepareRefund && <div className="mb-1 text-[10px] text-[#FFB3B6]">{prepError}</div>}
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {ord42 && (
                <>
                  <span>
                    <strong className="font-mono text-[#F5F3EE]">{ord42.order_code}</strong>: ₹{ord42.refundable_balance}
                  </span>
                  {onPrepareRefund && (
                    <button
                      type="button"
                      onClick={() => {
                        setPrepError(null);
                        setShowPrepareRefund((s) => !s);
                      }}
                      className="rounded border border-[#F5F3EE]/15 bg-[#161719] px-1.5 py-0.5 text-[10px] font-medium text-[#FFB3B6] hover:border-[#E50914]"
                    >
                      {t.prepareRefund}
                    </button>
                  )}
                </>
              )}
              <span className="text-[#F5F3EE]/20">|</span>
              <span>Outbox: {counts.outbox_count}</span>
            </div>
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex shrink-0 items-center gap-1 text-[#A4A6AD] hover:text-[#F5F3EE]"
              >
                <RotateCcw className="h-3 w-3" />
                <span>{isTa ? "மீட்டமை" : "Reset"}</span>
              </button>
            ) : (
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={async () => {
                    await onResetDemo();
                    setConfirmReset(false);
                  }}
                  className="font-semibold text-[#E50914]"
                >
                  {isTa ? "உறுதி?" : "Confirm?"}
                </button>
                <button type="button" onClick={() => setConfirmReset(false)} className="text-[#A4A6AD]">
                  {t.cancel}
                </button>
              </div>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}

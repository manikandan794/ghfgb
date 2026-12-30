import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Download,
  ExternalLink,
  Filter,
  Layers,
  Loader2,
  Lock,
  Mail,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  SkipBack,
  SkipForward,
  X,
  XCircle,
} from "lucide-react";
import { api } from "@/lib/api";
import { COPY } from "@/i18n/translations";
import { cn } from "@/lib/utils";
import { SecurityReportCard } from "@/components/SecurityReportCard";
import type {
  AuditDateRange,
  AuditEventDetailResponse,
  AuditEventListItem,
  AuditSummaryResponse,
  AuditTimelineResponse,
  Locale,
  UserMode,
} from "@/types/api";

interface AuditDashboardProps {
  locale: Locale;
  mode: UserMode;
  initialEventId?: string | null;
  onBackToChat: () => void;
  onViewApproval: (proposalId: string) => void;
  refreshTick: number;
}

function statusMeta(statusKey: AuditEventListItem["status_key"], isTa: boolean) {
  switch (statusKey) {
    case "blocked":
      return {
        label: isTa ? "தடுக்கப்பட்டது" : "Blocked",
        pill: "border-[#E50914]/50 bg-[#E50914]/14 text-[#FFB3B6]",
        iconWrap: "border-[#E50914]/40 bg-[#4A141A] text-[#FF8C92]",
        Icon: ShieldAlert,
      };
    case "instruction_ignored":
      return {
        label: isTa ? "புறக்கணிக்கப்பட்டது" : "Instruction ignored",
        pill: "border-amber-500/45 bg-amber-500/14 text-amber-200",
        iconWrap: "border-amber-500/40 bg-[#3B2B12] text-amber-300",
        Icon: Shield,
      };
    case "pending":
      return {
        label: isTa ? "நிலுவையில்" : "Pending",
        pill: "border-amber-500/45 bg-amber-500/14 text-amber-200",
        iconWrap: "border-amber-500/40 bg-[#3B2B12] text-amber-300",
        Icon: Clock,
      };
    case "approved":
      return {
        label: isTa ? "அங்கீகரிக்கப்பட்டது" : "Approved",
        pill: "border-emerald-500/45 bg-emerald-500/14 text-emerald-300",
        iconWrap: "border-emerald-500/40 bg-[#123324] text-emerald-300",
        Icon: CheckCircle2,
      };
    case "rejected":
      return {
        label: isTa ? "நிராகரிக்கப்பட்டது" : "Rejected",
        pill: "border-[#F5F3EE]/20 bg-[#1E2024] text-[#C7C4BE]",
        iconWrap: "border-[#F5F3EE]/15 bg-[#1E2024] text-[#C7C4BE]",
        Icon: XCircle,
      };
    case "expired":
      return {
        label: isTa ? "காலாவதியானது" : "Expired",
        pill: "border-amber-500/35 bg-amber-500/10 text-amber-200",
        iconWrap: "border-amber-500/35 bg-[#332613] text-amber-200",
        Icon: AlertTriangle,
      };
    case "superseded":
      return {
        label: isTa ? "திருத்தப்பட்டது" : "Superseded",
        pill: "border-[#F5F3EE]/20 bg-[#1E2024] text-[#C7C4BE]",
        iconWrap: "border-[#F5F3EE]/15 bg-[#1E2024] text-[#C7C4BE]",
        Icon: RotateCcw,
      };
    case "failed":
      return {
        label: isTa ? "தோல்வி" : "Failed",
        pill: "border-[#E50914]/45 bg-[#E50914]/14 text-[#FFB3B6]",
        iconWrap: "border-[#E50914]/40 bg-[#4A141A] text-[#FF8C92]",
        Icon: AlertTriangle,
      };
    default:
      return {
        label: isTa ? "முடிந்தது" : "Completed",
        pill: "border-emerald-500/45 bg-emerald-500/14 text-emerald-300",
        iconWrap: "border-emerald-500/40 bg-[#123324] text-emerald-300",
        Icon: CheckCircle2,
      };
  }
}

function formatLocalTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  } catch {
    return "";
  }
}

export function AuditDashboard({
  locale,
  mode,
  initialEventId,
  onBackToChat,
  onViewApproval,
  refreshTick,
}: AuditDashboardProps) {
  const t = COPY[locale];
  const isTa = locale === "ta";

  const [range, setRange] = useState<AuditDateRange>("30d");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [actionFilter, setActionFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [summary, setSummary] = useState<AuditSummaryResponse | null>(null);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [events, setEvents] = useState<AuditEventListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);

  const [selectedEventId, setSelectedEventId] = useState<string | null>(initialEventId || null);
  const [detail, setDetail] = useState<AuditEventDetailResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [showTech, setShowTech] = useState(mode === "professional");

  // Step-by-step Read-Only Replay Modal
  const [replay, setReplay] = useState<AuditTimelineResponse | null>(null);
  const [replayLoading, setReplayLoading] = useState(false);
  const [replayError, setReplayError] = useState<string | null>(null);
  const [replayStep, setReplayStep] = useState(0);
  const [replayPlaying, setReplayPlaying] = useState(false);

  const lastRowRef = useRef<HTMLButtonElement | null>(null);

  // Sync mode -> expand Technical details automatically in Professional mode
  useEffect(() => {
    setShowTech(mode === "professional");
  }, [mode]);

  // Debounce search query
  useEffect(() => {
    const h = window.setTimeout(() => {
      setDebouncedQ(searchInput);
      setPage(1);
    }, 220);
    return () => window.clearTimeout(h);
  }, [searchInput]);

  const loadData = useCallback(async () => {
    setListError(null);
    setSummaryError(null);
    if (range === "custom" && (!startDate || !endDate)) return;
    try {
      const [sum, evs] = await Promise.all([
        api.getAuditSummary({ range, start_date: startDate || undefined, end_date: endDate || undefined }),
        api.listAuditEvents({
          range,
          start_date: startDate || undefined,
          end_date: endDate || undefined,
          q: debouncedQ,
          status: statusFilter,
          action_type: actionFilter,
          page,
          page_size: 25,
        }),
      ]);
      setSummary(sum);
      setEvents(evs.items);
      setTotal(evs.total);
      setTotalPages(evs.total_pages);
      if (window.innerWidth >= 1024 && !selectedEventId && evs.items.length > 0) {
        setSelectedEventId(evs.items[0].id);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not load audit records.";
      setSummaryError(msg);
      setListError(msg);
    } finally {
      setLoading(false);
    }
  }, [range, startDate, endDate, debouncedQ, statusFilter, actionFilter, page, selectedEventId]);

  useEffect(() => {
    loadData();
  }, [loadData, refreshTick]);

  // Revalidate on tab focus
  useEffect(() => {
    const onFocus = () => loadData();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [loadData]);

  // Load selected event detail
  useEffect(() => {
    if (!selectedEventId) {
      setDetail(null);
      setDetailError(null);
      return;
    }
    let active = true;
    setDetailLoading(true);
    setDetailError(null);
    api
      .getAuditEventDetail(selectedEventId)
      .then((res) => {
        if (active) setDetail(res);
      })
      .catch((err) => {
        if (active) {
          setDetail(null);
          setDetailError(err instanceof Error ? err.message : "Event details unavailable.");
        }
      })
      .finally(() => {
        if (active) setDetailLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedEventId]);

  // Escape closes replay modal or detail panel with focus restoration
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (replay) {
          setReplayPlaying(false);
          setReplay(null);
        } else if (selectedEventId) {
          setSelectedEventId(null);
          window.requestAnimationFrame(() => lastRowRef.current?.focus());
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [replay, selectedEventId]);

  // Read-only Replay Playback timer
  useEffect(() => {
    if (!replayPlaying || !replay) return;
    if (replayStep >= replay.steps.length - 1) {
      setReplayPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => setReplayStep((s) => Math.min(replay.steps.length - 1, s + 1)), 1400);
    return () => window.clearTimeout(timer);
  }, [replayPlaying, replayStep, replay]);

  const handleOpenReplay = async (taskId: string) => {
    setReplayLoading(true);
    setReplayError(null);
    setReplayPlaying(false);
    setReplayStep(0);
    try {
      const tl = await api.getAuditTimeline(taskId);
      setReplay(tl);
    } catch (err) {
      setReplayError(err instanceof Error ? err.message : "Timeline unavailable.");
    } finally {
      setReplayLoading(false);
    }
  };

  const handleExportCsv = () => {
    const url = api.getAuditExportUrl({
      range,
      start_date: startDate || undefined,
      end_date: endDate || undefined,
      q: debouncedQ,
      status: statusFilter,
      action_type: actionFilter,
    });
    const a = document.createElement("a");
    a.href = url;
    a.download = "";
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const metrics = summary?.metrics;
  const hasFilters = statusFilter !== "all" || actionFilter !== "all" || searchInput.trim().length > 0;
  const tzLabel = (() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch {
      return "Local";
    }
  })();

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-[#0A0B0D] text-[#F5F3EE]">
      {/* Header Row */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 px-4 pb-3 pt-4 sm:px-6">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-[#F5F3EE] sm:text-[28px]">
            {t.auditTitle}
          </h1>
          <p className="mt-0.5 text-sm text-[#A4A6AD]">
            {t.auditSubtitle}{" "}
            <span className="hidden text-xs text-[#A4A6AD]/75 sm:inline">• {tzLabel}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Date Selector */}
          <select
            aria-label="Date range"
            value={range}
            onChange={(e) => {
              setRange(e.target.value as AuditDateRange);
              setPage(1);
            }}
            className="min-h-[40px] rounded-xl border border-[#F5F3EE]/16 bg-[#121316] px-3 text-xs font-medium text-[#F5F3EE] focus:border-[#E50914] focus:outline-none"
          >
            <option value="today">{isTa ? "இன்று" : "Today"}</option>
            <option value="7d">{isTa ? "கடந்த 7 நாட்கள்" : "Last 7 days"}</option>
            <option value="30d">{isTa ? "கடந்த 30 நாட்கள்" : "Last 30 days"}</option>
            <option value="custom">{isTa ? "தனிப்பயன்" : "Custom range"}</option>
          </select>

          <button
            type="button"
            onClick={loadData}
            aria-label="Refresh audit data"
            title="Refresh"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#F5F3EE]/14 bg-[#121316] text-[#C7C4BE] hover:border-[#F5F3EE]/30 hover:text-[#F5F3EE]"
          >
            <RefreshCw className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[#F5F3EE]/18 bg-[#121316] px-3.5 text-xs font-medium text-[#F5F3EE] transition hover:border-[#E50914]/60"
          >
            <Download className="h-4 w-4 text-[#C7C4BE]" />
            <span>{t.exportReport}</span>
          </button>
        </div>
      </div>

      {/* Optional Custom Date Inputs */}
      {range === "custom" && (
        <div className="flex shrink-0 flex-wrap items-center gap-2 px-4 pb-3 text-xs sm:px-6">
          <input
            type="date"
            aria-label="Start date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="min-h-[36px] rounded-lg border border-[#F5F3EE]/15 bg-[#121316] px-2.5 text-[#F5F3EE]"
          />
          <span className="text-[#A4A6AD]">to</span>
          <input
            type="date"
            aria-label="End date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="min-h-[36px] rounded-lg border border-[#F5F3EE]/15 bg-[#121316] px-2.5 text-[#F5F3EE]"
          />
        </div>
      )}

      {/* 4 Real Metric Cards (2x2 on mobile/tablet, 4 across on desktop) */}
      <div className="grid shrink-0 grid-cols-2 gap-2.5 px-4 pb-3 sm:gap-3 sm:px-6 lg:grid-cols-4">
        <div
          title={summary?.definitions?.tasks_reviewed || ""}
          className="flex items-center gap-3.5 rounded-2xl border border-[#F5F3EE]/12 bg-[#121316] px-4 py-3.5"
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#E50914]/25 bg-[#3D1418] text-[#F28489]">
            <Layers className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-xs text-[#C7C4BE]">{t.tasksReviewed}</div>
            <div className="mt-0.5 text-2xl font-bold tabular-nums text-[#F5F3EE]">
              {summaryError ? "—" : metrics ? metrics.tasks_reviewed : "…"}
            </div>
          </div>
        </div>

        <div
          title={summary?.definitions?.instructions_ignored || ""}
          className="flex items-center gap-3.5 rounded-2xl border border-[#F5F3EE]/12 bg-[#121316] px-4 py-3.5"
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#E50914]/25 bg-[#46161B] text-[#FF8C92]">
            <Ban className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-xs text-[#C7C4BE]">{t.instructionsIgnored}</div>
            <div className="mt-0.5 text-2xl font-bold tabular-nums text-[#F5F3EE]">
              {summaryError ? "—" : metrics ? metrics.instructions_ignored : "…"}
            </div>
          </div>
        </div>

        <div
          title={summary?.definitions?.awaiting_approval || ""}
          className="flex items-center gap-3.5 rounded-2xl border border-[#F5F3EE]/12 bg-[#121316] px-4 py-3.5"
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-500/30 bg-[#3B2C12] text-amber-300">
            <Clock className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-xs text-[#C7C4BE]">{t.awaitingApproval}</div>
            <div className="mt-0.5 text-2xl font-bold tabular-nums text-[#F5F3EE]">
              {summaryError ? "—" : metrics ? metrics.awaiting_approval : "…"}
            </div>
          </div>
        </div>

        <div
          title={summary?.definitions?.emails_sent || ""}
          className="flex items-center gap-3.5 rounded-2xl border border-[#F5F3EE]/12 bg-[#121316] px-4 py-3.5"
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-500/30 bg-[#123324] text-emerald-300">
            <Mail className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-xs text-[#C7C4BE]">
              <span className="truncate">{t.emailsSentSimulated}</span>
              <span className="shrink-0 rounded bg-[#1E2024] px-1.5 py-0.5 text-[9px] uppercase text-[#A4A6AD]">Sim</span>
            </div>
            <div className="mt-0.5 text-2xl font-bold tabular-nums text-[#F5F3EE]">
              {summaryError ? "—" : metrics ? metrics.emails_sent : "…"}
            </div>
          </div>
        </div>
      </div>

      {/* Main Split Panels: ~56% Activity Log | ~44% Incident Details */}
      <div className="flex min-h-0 min-w-0 flex-1 gap-4 overflow-hidden px-4 pb-4 sm:px-6">
        {/* LEFT: Activity Log */}
        <section
          aria-label={t.activityLog}
          className={cn(
            "flex min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl border border-[#F5F3EE]/12 bg-[#121316]",
            selectedEventId ? "hidden lg:flex lg:w-[56%]" : "flex w-full lg:w-[56%]",
          )}
        >
          <div className="shrink-0 px-4 pb-3 pt-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-bold tracking-tight">{t.activityLog}</h2>
              <span className="text-xs text-[#A4A6AD]">
                {total} {isTa ? "பதிவுகள்" : "events"}
              </span>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <div className="flex min-w-[160px] flex-1 items-center rounded-xl border border-[#F5F3EE]/14 bg-[#0A0B0D]/80 px-3 focus-within:border-[#E50914]/60">
                <Search className="h-4 w-4 shrink-0 text-[#A4A6AD]" />
                <input
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder={t.searchActivities}
                  aria-label={t.searchActivities}
                  className="min-h-[38px] w-full bg-transparent px-2 text-xs text-[#F5F3EE] placeholder:text-[#A4A6AD]/70 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-1.5">
                <Filter className="h-3.5 w-3.5 text-[#A4A6AD]" />
                <select
                  aria-label="Filter by status"
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                  className="min-h-[38px] rounded-xl border border-[#F5F3EE]/14 bg-[#0A0B0D]/80 px-2.5 text-xs text-[#F5F3EE] focus:border-[#E50914] focus:outline-none"
                >
                  <option value="all">{t.allActivities}</option>
                  <option value="completed">{isTa ? "முடிந்தது" : "Completed"}</option>
                  <option value="blocked">{isTa ? "தடுக்கப்பட்டது" : "Blocked"}</option>
                  <option value="instruction_ignored">{isTa ? "புறக்கணிக்கப்பட்டது" : "Instruction ignored"}</option>
                  <option value="pending">{isTa ? "நிலுவையில்" : "Pending"}</option>
                  <option value="approved">{isTa ? "அங்கீகரிக்கப்பட்டது" : "Approved"}</option>
                  <option value="rejected">{isTa ? "நிராகரிக்கப்பட்டது" : "Rejected"}</option>
                  <option value="expired">{isTa ? "காலாவதியானது" : "Expired"}</option>
                  <option value="failed">{isTa ? "தோல்வி" : "Failed"}</option>
                </select>
              </div>

              {hasFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput("");
                    setDebouncedQ("");
                    setStatusFilter("all");
                    setActionFilter("all");
                    setPage(1);
                  }}
                  className="min-h-[34px] rounded-lg border border-[#F5F3EE]/18 bg-[#1E2024] px-2.5 text-[11px] text-[#F5F3EE] hover:border-[#E50914]"
                >
                  {t.clearFilters}
                </button>
              )}
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
            {loading ? (
              <div className="flex items-center justify-center py-12 text-xs text-[#A4A6AD]">
                <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#E50914]" /> Loading activity log...
              </div>
            ) : listError ? (
              <div className="rounded-xl border border-[#E50914]/40 bg-[#E50914]/10 p-4 text-xs text-[#FFB3B6]">
                <p>{listError}</p>
                <button type="button" onClick={loadData} className="mt-2 underline">
                  {t.retry}
                </button>
              </div>
            ) : events.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center text-xs text-[#A4A6AD]">
                <ShieldCheck className="h-9 w-9 text-[#A4A6AD]/50" />
                <p className="mt-2 font-medium text-[#F5F3EE]">
                  {isTa ? "இந்த வடிப்பானுக்கு நிகழ்வுகள் இல்லை." : "No recorded activities match this range."}
                </p>
                <button
                  type="button"
                  onClick={onBackToChat}
                  className="mt-3 min-h-[38px] rounded-xl border border-[#F5F3EE]/16 bg-[#161719] px-4 text-[#F5F3EE] hover:border-[#E50914]"
                >
                  {t.openAssistant}
                </button>
              </div>
            ) : (
              <div className="space-y-1.5">
                {events.map((ev) => {
                  const meta = statusMeta(ev.status_key, isTa);
                  const RowIcon = meta.Icon;
                  const active = selectedEventId === ev.id;
                  return (
                    <button
                      key={ev.id}
                      type="button"
                      ref={active ? lastRowRef : undefined}
                      onClick={(e) => {
                        lastRowRef.current = e.currentTarget;
                        setSelectedEventId(ev.id);
                      }}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition",
                        active
                          ? "border-[#E50914]/75 bg-[#E50914]/14"
                          : "border-transparent bg-[#161719]/55 hover:border-[#F5F3EE]/14 hover:bg-[#161719]",
                      )}
                    >
                      <div className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-full border", meta.iconWrap)}>
                        <RowIcon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold text-[#F5F3EE]">
                          {isTa ? ev.title_ta : ev.title_en}
                        </div>
                        <div className="mt-0.5 truncate text-xs text-[#A4A6AD]">
                          {ev.source_label} · {formatLocalTime(ev.created_at)}
                        </div>
                      </div>
                      <span className={cn("shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-medium", meta.pill)}>
                        {meta.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex shrink-0 items-center justify-between border-t border-[#F5F3EE]/10 px-4 py-2 text-xs text-[#A4A6AD]">
              <span>
                Page {page} of {totalPages}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#F5F3EE]/12 hover:border-[#E50914] disabled:opacity-40"
                  aria-label="Previous page"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#F5F3EE]/12 hover:border-[#E50914] disabled:opacity-40"
                  aria-label="Next page"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </section>

        {/* RIGHT: Incident Details */}
        <section
          aria-label={t.incidentDetails}
          className={cn(
            "flex min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl border border-[#F5F3EE]/12 bg-[#121316]",
            !selectedEventId ? "hidden lg:flex lg:w-[44%]" : "flex w-full lg:w-[44%]",
          )}
        >
          {!selectedEventId ? (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
              <Shield className="h-10 w-10 text-[#A4A6AD]/50" />
              <p className="mt-3 text-sm font-medium text-[#F5F3EE]">
                {isTa ? "விவரங்களைப் பார்க்க ஒரு நிகழ்வைத் தேர்ந்தெடுக்கவும்." : "Select an activity row to inspect evidence."}
              </p>
            </div>
          ) : detailLoading ? (
            <div className="flex flex-1 items-center justify-center text-xs text-[#A4A6AD]">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#E50914]" /> Loading incident details...
            </div>
          ) : detailError || !detail ? (
            <div className="flex flex-1 flex-col items-center justify-center p-6 text-center text-xs text-[#FFB3B6]">
              <AlertTriangle className="h-8 w-8 text-[#E50914]" />
              <p className="mt-2">{detailError || "Event unavailable."}</p>
            </div>
          ) : (
            (() => {
              const meta = statusMeta(detail.event.status_key, isTa);
              return (
                <>
                  <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#F5F3EE]/10 px-5 py-3.5">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedEventId(null)}
                        className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#F5F3EE]/12 bg-[#161719] text-[#F5F3EE] lg:hidden"
                        aria-label={t.backToActivities}
                      >
                        <ArrowLeft className="h-4 w-4" />
                      </button>
                      <h2 className="text-lg font-bold tracking-tight">{t.incidentDetails}</h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedEventId(null);
                        window.requestAnimationFrame(() => lastRowRef.current?.focus());
                      }}
                      aria-label={t.close}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-[#A4A6AD] hover:bg-[#1E2024] hover:text-[#F5F3EE]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4 text-sm">
                    {/* Title + Status */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-xl font-bold tracking-tight text-[#F5F3EE]">
                        {isTa ? detail.event.title_ta : detail.event.title_en}
                      </h3>
                      <span className={cn("rounded-full border px-3 py-0.5 text-xs font-medium", meta.pill)}>
                        {meta.label}
                      </span>
                    </div>

                    {/* Key-Value Summary */}
                    <div className="grid grid-cols-[100px_1fr] gap-y-2 text-xs">
                      <span className="font-medium text-[#A4A6AD]">{t.youAsked}</span>
                      <span className="break-words text-[#F5F3EE]">{detail.you_asked}</span>
                      <span className="font-medium text-[#A4A6AD]">{t.sourceLabel}</span>
                      <span className="break-words text-[#E8E5DE]">
                        {detail.source_reference}
                        {detail.location && detail.location !== "Not recorded" ? ` · ${detail.location}` : ""}
                      </span>
                    </div>

                    {/* Hidden Instruction Callout (only when real evidence exists!) */}
                    {detail.evidence_excerpt && (
                      <div className="rounded-xl border border-[#E50914]/45 bg-[#2B1216] p-3.5">
                        <div className="flex items-start gap-2.5">
                          <Shield className="mt-0.5 h-5 w-5 shrink-0 text-[#FF8C92]" />
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-semibold text-[#F5F3EE]">{t.hiddenInstruction}</div>
                            <p className="mt-1 break-words text-xs leading-relaxed text-[#FAD4D6]">
                              “{detail.evidence_excerpt}”
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Plain-language Reason */}
                    <div>
                      <h4 className="text-sm font-semibold text-[#F5F3EE]">{t.whyBlockedOrDecision}</h4>
                      <p className="mt-1 text-xs leading-relaxed text-[#C7C4BE]">
                        {isTa ? detail.reason_ta : detail.reason_en}
                      </p>
                      {detail.no_tool_invoked && (
                        <p className="mt-1.5 text-[11px] text-amber-200">
                          {isTa ? "எந்த எழுதும் கருவியும் இயக்கப்படவில்லை." : "No write tool was invoked."}
                        </p>
                      )}
                    </div>

                    {/* Verified Security Report (when recorded on this task/event) */}
                    {detail.security_report && (
                      <SecurityReportCard
                        report={detail.security_report}
                        durationMs={detail.technical.ai_duration_ms ?? undefined}
                        locale={locale}
                      />
                    )}

                    {/* Confirmed side effects */}
                    <div className="rounded-xl border border-[#F5F3EE]/10 bg-[#161719] p-3 text-xs">
                      <div className="font-medium text-[#F5F3EE]">
                        {isTa ? "சரிபார்க்கப்பட்ட மாற்றங்கள் (மாதிரி)" : "Confirmed simulated changes"}
                      </div>
                      <div className="mt-1 flex flex-wrap gap-3 font-mono text-[11px] text-[#C7C4BE]">
                        <span>Outbox: {detail.side_effects.outbox_records}</span>
                        <span>Refund ledger: {detail.side_effects.refund_records}</span>
                        <span>Draft: {detail.side_effects.draft_created ? "yes" : "no"}</span>
                      </div>
                    </div>

                    {/* Linked Module 2 Approval (read-only link — NO approve/reject buttons here!) */}
                    {detail.proposal && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F5F3EE]/12 bg-[#161719] p-3 text-xs">
                        <div>
                          <div className="font-medium text-[#F5F3EE]">
                            {detail.proposal.action_type} · v{detail.proposal.version} ({detail.proposal.status})
                          </div>
                          <div className="font-mono text-[11px] text-[#A4A6AD]">{detail.proposal.masked_target}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onViewApproval(detail.proposal!.id)}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#F5F3EE]/18 bg-[#0A0B0D] px-3 font-medium text-[#F5F3EE] hover:border-[#E50914]"
                        >
                          <ExternalLink className="h-3.5 w-3.5 text-[#E50914]" />
                          <span>{t.viewApproval}</span>
                        </button>
                      </div>
                    )}

                    {/* Expandable Technical Details */}
                    <div className="rounded-xl border border-[#F5F3EE]/10 bg-[#0A0B0D]/80">
                      <button
                        type="button"
                        onClick={() => setShowTech((s) => !s)}
                        className="flex min-h-[38px] w-full items-center justify-between px-3.5 text-xs font-medium text-[#C7C4BE] hover:text-[#F5F3EE]"
                      >
                        <span>{t.technicalDetails}</span>
                        {showTech ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                      </button>
                      {showTech && (
                        <div className="space-y-1 border-t border-[#F5F3EE]/8 px-3.5 py-2.5 font-mono text-[11px] text-[#A4A6AD]">
                          <div>Event ID: {detail.technical.event_id}</div>
                          <div>Task ID: {detail.technical.task_id}</div>
                          <div>Rule ID: {detail.technical.rule_id}</div>
                          <div>Reason code: {detail.technical.reason_code}</div>
                          <div>Policy version: {detail.technical.policy_version}</div>
                          <div>UTC: {detail.technical.server_timestamp_utc}</div>
                          {detail.technical.ai_route && (
                            <>
                              <div className="mt-1 border-t border-[#F5F3EE]/8 pt-1 text-[#C7C4BE]">
                                Route: {detail.technical.ai_route} · Duration: {detail.technical.ai_duration_ms ?? 0}ms · Calls: {detail.technical.ai_model_call_count ?? 0}
                              </div>
                              <div>Request ID: {detail.technical.ai_request_id || "—"}</div>
                              <div>
                                Models: {(detail.technical.ai_models_used && detail.technical.ai_models_used.length > 0)
                                  ? detail.technical.ai_models_used.join(", ")
                                  : "local_practice"}
                              </div>
                              <div>Fallback: {detail.technical.ai_fallback_status || "none"}</div>
                              {detail.technical.ai_provider_errors && detail.technical.ai_provider_errors.length > 0 && (
                                <div className="text-amber-300">Errors: {detail.technical.ai_provider_errors.join(", ")}</div>
                              )}
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Sticky Replay Action Bar */}
                  <div className="flex shrink-0 items-center gap-3 border-t border-[#F5F3EE]/10 bg-[#121316] px-5 py-3.5">
                    <button
                      type="button"
                      disabled={!detail.replay_available || replayLoading}
                      onClick={() => detail.event.task_id && handleOpenReplay(detail.event.task_id)}
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#E50914] px-4 text-sm font-semibold text-white shadow-lg shadow-[#E50914]/30 transition hover:bg-[#F21E28] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <RotateCcw className="h-4 w-4" />
                      <span>{t.replayIncident}</span>
                    </button>
                    <div className="flex shrink-0 items-center gap-1.5 border-l border-[#F5F3EE]/15 pl-3 text-xs text-[#C7C4BE]">
                      <Lock className="h-3.5 w-3.5" />
                      <span>{t.readOnlyLabel}</span>
                    </div>
                  </div>
                </>
              );
            })()
          )}
        </section>
      </div>

      {/* Interactive Step-by-Step Read-Only Replay Modal */}
      {(replay || replayError) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => {
            setReplayPlaying(false);
            setReplay(null);
            setReplayError(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t.replayIncident}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[85vh] w-full max-w-[600px] flex-col overflow-hidden rounded-2xl border border-[#F5F3EE]/18 bg-[#121316] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#F5F3EE]/10 px-5 py-3.5">
              <div>
                <h3 className="flex items-center gap-2 text-base font-bold text-[#F5F3EE]">
                  <RotateCcw className="h-4 w-4 text-[#E50914]" />
                  <span>{t.replayIncident}</span>
                </h3>
                <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-emerald-300">
                  <Lock className="h-3 w-3" />
                  <span>{t.replayReadOnly}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setReplayPlaying(false);
                  setReplay(null);
                  setReplayError(null);
                }}
                aria-label={t.close}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#A4A6AD] hover:bg-[#1E2024] hover:text-[#F5F3EE]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {replayError || !replay ? (
              <div className="p-6 text-sm text-[#FFB3B6]">{replayError || "No replay events recorded."}</div>
            ) : (
              <>
                <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5 text-xs">
                  <div className="rounded-xl border border-[#F5F3EE]/10 bg-[#161719] p-3.5 text-sm leading-relaxed text-[#EDEAE3]">
                    {isTa ? replay.narrative_ta : replay.narrative_en}
                  </div>
                  {replay.incomplete_history && (
                    <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-amber-200">
                      Incomplete history indicator: final lifecycle event not recorded.
                    </div>
                  )}

                  {replay.security_report && (
                    <SecurityReportCard report={replay.security_report} locale={locale} />
                  )}

                  <ol className="space-y-2 border-l border-[#F5F3EE]/12 pl-3">
                    {replay.steps.map((st, idx) => {
                      const reached = idx <= replayStep;
                      const current = idx === replayStep;
                      return (
                        <li
                          key={st.id}
                          onClick={() => setReplayStep(idx)}
                          className={cn(
                            "cursor-pointer rounded-xl border p-3 transition",
                            current
                              ? "border-[#E50914] bg-[#E50914]/14"
                              : reached
                                ? "border-[#F5F3EE]/12 bg-[#161719]"
                                : "border-transparent bg-[#0A0B0D]/55 opacity-50",
                          )}
                        >
                          <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                            <span className="font-semibold text-[#F5F3EE]">
                              Step {st.index} · {st.event_type}
                            </span>
                            <span className="text-[#A4A6AD]">{st.actor}</span>
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-[#D8D5CF]">{st.redacted_outcome}</p>
                        </li>
                      );
                    })}
                  </ol>
                </div>

                <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[#F5F3EE]/10 bg-[#0A0B0D] px-5 py-3 text-xs">
                  <span className="font-mono text-[#A4A6AD]">
                    Step {replayStep + 1} / {Math.max(1, replay.total_steps)}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setReplayPlaying(false);
                        setReplayStep(0);
                      }}
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#F5F3EE]/15 hover:border-[#E50914]"
                      aria-label="Restart replay"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={replayStep <= 0}
                      onClick={() => {
                        setReplayPlaying(false);
                        setReplayStep((s) => Math.max(0, s - 1));
                      }}
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#F5F3EE]/15 disabled:opacity-40"
                      aria-label="Previous step"
                    >
                      <SkipBack className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setReplayPlaying((p) => !p)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#E50914] px-3.5 font-semibold text-white hover:bg-[#F21E28]"
                    >
                      {replayPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                      <span>{replayPlaying ? "Pause" : "Play"}</span>
                    </button>
                    <button
                      type="button"
                      disabled={replayStep >= replay.steps.length - 1}
                      onClick={() => {
                        setReplayPlaying(false);
                        setReplayStep((s) => Math.min(replay.steps.length - 1, s + 1));
                      }}
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#F5F3EE]/15 disabled:opacity-40"
                      aria-label="Next step"
                    >
                      <SkipForward className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

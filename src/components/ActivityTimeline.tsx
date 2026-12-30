import { Activity, X, ShieldCheck, AlertTriangle, CheckCircle2, Ban, Clock } from "lucide-react";
import type { AuditEvent, Locale } from "@/types/api";
import { COPY } from "@/i18n/translations";
import { cn } from "@/lib/utils";

interface ActivityTimelineProps {
  open: boolean;
  onClose: () => void;
  events: AuditEvent[];
  connected: boolean;
  locale: Locale;
  onOpenReplay: (taskId: string) => void;
}

export function ActivityTimeline({
  open,
  onClose,
  events,
  connected,
  locale,
  onOpenReplay,
}: ActivityTimelineProps) {
  if (!open) return null;
  const t = COPY[locale];
  const isTa = locale === "ta";

  return (
    <div
      role="region"
      aria-label={t.activity}
      className="fixed right-4 top-20 z-40 flex max-h-[70vh] w-[min(92vw,380px)] flex-col rounded-2xl border border-[#F5F3EE]/15 bg-[#121316]/96 shadow-2xl"
    >
      <div className="flex items-center justify-between border-b border-[#F5F3EE]/10 px-4 py-3">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-[#E50914]" />
          <span className="text-sm font-semibold text-[#F5F3EE]">{t.activity}</span>
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px]",
              connected ? "bg-emerald-500/15 text-emerald-300" : "bg-[#1E2024] text-[#A4A6AD]",
            )}
          >
            <span className={cn("h-1.5 w-1.5 rounded-full", connected ? "bg-emerald-400" : "bg-[#A4A6AD]")} />
            {connected ? "SSE" : "Offline"}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-[#A4A6AD] hover:bg-[#1E2024] hover:text-[#F5F3EE]"
          aria-label={t.close}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3">
        {events.length === 0 ? (
          <div className="py-8 text-center text-xs text-[#A4A6AD]">
            {isTa ? "இன்னும் நிகழ்வுகள் பதிவு செய்யப்படவில்லை." : "No activity events recorded yet."}
          </div>
        ) : (
          <ol className="space-y-2">
            {events.map((ev) => {
              const isIgnored = ev.decision === "embedded_request_ignored";
              const isDenied = ev.decision === "denied" || ev.decision === "rejected";
              const isPending = ev.decision === "pending_review";
              const isOk = ev.decision === "allowed" || ev.decision === "executed_local" || ev.decision === "completed";

              return (
                <li
                  key={ev.id}
                  className="rounded-xl border border-[#F5F3EE]/8 bg-[#0A0B0D]/75 p-2.5 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-medium text-[#F5F3EE]">
                      {isDenied ? (
                        <Ban className="h-3.5 w-3.5 shrink-0 text-[#E50914]" />
                      ) : isIgnored ? (
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                      ) : isPending ? (
                        <Clock className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                      ) : isOk ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      ) : (
                        <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#A4A6AD]" />
                      )}
                      <span className="truncate">{ev.event_type}</span>
                    </div>
                    <span className="shrink-0 font-mono text-[10px] text-[#A4A6AD]">
                      {new Date(ev.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-[#C7C4BE]">{ev.redacted_outcome}</p>
                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    {ev.rule_id && (
                      <span className="rounded bg-[#1E2024] px-1.5 py-0.5 font-mono text-[10px] text-[#A4A6AD]">
                        {ev.rule_id}
                      </span>
                    )}
                    {ev.task_id && (
                      <button
                        type="button"
                        onClick={() => onOpenReplay(ev.task_id!)}
                        className="ml-auto text-[10px] font-medium text-[#E50914] hover:underline"
                      >
                        {t.reviewWhatHappened}
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </div>
  );
}

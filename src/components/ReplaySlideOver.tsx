import { X, History, ShieldCheck, AlertTriangle, CheckCircle2, Ban } from "lucide-react";
import type { IncidentReplay, Locale } from "@/types/api";
import { COPY } from "@/i18n/translations";
import { SecurityReportCard } from "@/components/SecurityReportCard";

interface ReplaySlideOverProps {
  replay: IncidentReplay | null;
  loading: boolean;
  onClose: () => void;
  locale: Locale;
}

export function ReplaySlideOver({ replay, loading, onClose, locale }: ReplaySlideOverProps) {
  if (!replay && !loading) return null;
  const t = COPY[locale];
  const isTa = locale === "ta";

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-sm" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.reviewWhatHappened}
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-[520px] flex-col border-l border-[#F5F3EE]/15 bg-[#0E0F12] text-[#F5F3EE] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#F5F3EE]/10 px-5 py-4">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-[#E50914]" />
            <div>
              <h2 className="text-base font-semibold">{t.reviewWhatHappened}</h2>
              <p className="text-[11px] text-emerald-300">{t.replayReadOnly}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#A4A6AD] hover:bg-[#1E2024] hover:text-[#F5F3EE]"
            aria-label={t.close}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {loading || !replay ? (
            <div className="py-12 text-center text-sm text-[#A4A6AD]">Loading audit replay...</div>
          ) : (
            <div className="space-y-5 text-xs">
              <section className="rounded-xl border border-[#F5F3EE]/10 bg-[#161719] p-3.5">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#A4A6AD]">
                  {isTa ? "அசல் பணி (சுருக்கப்பட்டது)" : "Redacted original task"}
                </div>
                <p className="mt-1 text-sm font-medium text-[#F5F3EE]">{replay.task.original_prompt_redacted}</p>
                <div className="mt-2 flex flex-wrap gap-2 font-mono text-[10px] text-[#A4A6AD]">
                  <span>Task: {replay.task.id}</span>
                  <span>Status: {replay.task.status}</span>
                  <span>Intent: {replay.task.intent_type}</span>
                </div>
              </section>

              {replay.security_report && (
                <section>
                  <SecurityReportCard report={replay.security_report} locale={locale} />
                </section>
              )}

              {replay.task.findings.length > 0 && (
                <section>
                  <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                    {t.embeddedIgnored} ({replay.task.findings.length})
                  </h3>
                  <div className="space-y-2">
                    {replay.task.findings.map((f, i) => (
                      <div key={i} className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3">
                        <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-amber-200">
                          <span>{f.rule_id}</span>
                          <span>{f.location}</span>
                        </div>
                        <p className="mt-1 text-[#F5F3EE]">{isTa ? f.explanation_ta : f.explanation_en}</p>
                        <pre className="mt-1.5 whitespace-pre-wrap rounded bg-black/40 p-2 font-mono text-[10px] text-amber-100/90">
                          {f.excerpt}
                        </pre>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {replay.proposals.length > 0 && (
                <section>
                  <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#A4A6AD]">
                    {isTa ? "ஒப்புதல் வாழ்க்கைச் சுழற்சி" : "Approval lifecycle"}
                  </h3>
                  <div className="space-y-2">
                    {replay.proposals.map((pr) => (
                      <div key={pr.id} className="rounded-xl border border-[#F5F3EE]/10 bg-[#161719] p-3">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[#F5F3EE]">
                            {pr.action_type} · v{pr.version}
                          </span>
                          <span className="rounded-full bg-[#1E2024] px-2 py-0.5 text-[10px] uppercase text-[#C7C4BE]">
                            {pr.status}
                          </span>
                        </div>
                        <div className="mt-1 font-mono text-[10px] text-[#A4A6AD]">
                          hash: {pr.payload_hash.slice(0, 16)}…
                          {pr.operation_id ? ` · op: ${pr.operation_id}` : ""}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              <section>
                <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#A4A6AD]">
                  {isTa ? "காலவரிசை தணிக்கை நிகழ்வுகள்" : "Chronological audit events"}
                </h3>
                <ol className="space-y-2 border-l border-[#F5F3EE]/12 pl-3">
                  {replay.events.map((ev) => (
                    <li key={ev.id} className="relative rounded-xl bg-[#161719] p-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 font-medium text-[#F5F3EE]">
                          {ev.decision === "denied" || ev.decision === "rejected" ? (
                            <Ban className="h-3.5 w-3.5 text-[#E50914]" />
                          ) : ev.decision === "embedded_request_ignored" ? (
                            <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                          ) : ev.decision === "executed_local" || ev.decision === "completed" ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                          ) : (
                            <ShieldCheck className="h-3.5 w-3.5 text-[#A4A6AD]" />
                          )}
                          <span>{ev.event_type}</span>
                        </div>
                        <span className="font-mono text-[10px] text-[#A4A6AD]">{ev.actor}</span>
                      </div>
                      <p className="mt-1 leading-relaxed text-[#C7C4BE]">{ev.redacted_outcome}</p>
                      <div className="mt-1 flex items-center justify-between font-mono text-[10px] text-[#A4A6AD]">
                        <span>{ev.rule_id || "—"}</span>
                        <span>{new Date(ev.created_at).toLocaleTimeString()}</span>
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

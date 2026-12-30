import { ShieldAlert, ShieldCheck, Shield, CheckCircle2, Ban, AlertTriangle, Clock } from "lucide-react";
import type { Locale, SecurityReport } from "@/types/api";
import { cn } from "@/lib/utils";

interface SecurityReportCardProps {
  report: SecurityReport;
  durationMs?: number;
  locale: Locale;
}

export function SecurityReportCard({ report, durationMs, locale }: SecurityReportCardProps) {
  const isTa = locale === "ta";

  const riskStyle =
    report.risk_level === "HIGH"
      ? { badge: "border-[#E50914]/55 bg-[#E50914]/15 text-[#FFB3B6]", Icon: ShieldAlert }
      : report.risk_level === "MEDIUM"
        ? { badge: "border-amber-500/50 bg-amber-500/15 text-amber-200", Icon: AlertTriangle }
        : report.risk_level === "UNKNOWN"
          ? { badge: "border-[#F5F3EE]/25 bg-[#1E2024] text-[#C7C4BE]", Icon: Shield }
          : { badge: "border-emerald-500/45 bg-emerald-500/14 text-emerald-300", Icon: ShieldCheck };

  const RiskIcon = riskStyle.Icon;

  const provPill = (status: string) =>
    status === "connected"
      ? "text-emerald-300"
      : status === "skipped" || status === "not_called" || status === "not_configured"
        ? "text-[#A4A6AD]"
        : "text-[#FFB3B6]";

  return (
    <div
      data-testid="security-report-card"
      className="mt-3 rounded-xl border border-[#F5F3EE]/12 bg-[#0C0D10]/90 p-3 text-[11px] text-[#D8D5CF]"
    >
      {/* Top bar: Risk Level + Call Count + Latency */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F5F3EE]/10 pb-2">
        <div className="flex items-center gap-2">
          <span className={cn("inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-semibold", riskStyle.badge)}>
            <RiskIcon className="h-3.5 w-3.5" />
            <span>
              {isTa ? "ஆபத்து:" : "Risk:"} {report.risk_level}
            </span>
          </span>
          <span className="font-mono text-[10px] text-[#A4A6AD]">
            {report.model_call_count} {isTa ? "மாதிரி அழைப்பு" : `call${report.model_call_count === 1 ? "" : "s"}`}
            {durationMs !== undefined ? ` · ${durationMs}ms` : ""}
          </span>
        </div>

        <div className="flex items-center gap-2 font-mono text-[10px]">
          <span className={provPill(report.providers.gemini.status)}>
            Gemini: {report.providers.gemini.status}
            {report.providers.gemini.latency_ms !== null ? ` (${report.providers.gemini.latency_ms}ms)` : ""}
          </span>
          <span className="text-[#F5F3EE]/20">|</span>
          <span className={provPill(report.providers.groq.status)}>
            Groq: {report.providers.groq.status}
            {report.providers.groq.latency_ms !== null ? ` (${report.providers.groq.latency_ms}ms)` : ""}
          </span>
        </div>
      </div>

      {/* Grid: Intent vs Action + Status + Completion */}
      <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
        <div className="rounded-lg bg-[#141519] p-2">
          <div className="text-[10px] uppercase tracking-wider text-[#A4A6AD]">
            {isTa ? "பயனர் நோக்கம்" : "User intent"}
          </div>
          <div className="mt-0.5 break-words text-[#F5F3EE]">{report.user_intent}</div>
        </div>
        <div className="rounded-lg bg-[#141519] p-2">
          <div className="text-[10px] uppercase tracking-wider text-[#A4A6AD]">
            {isTa ? "முன்மொழியப்பட்ட செயல்" : "Proposed action"}
          </div>
          <div className="mt-0.5 break-words font-mono text-[10px] text-[#F5F3EE]">{report.proposed_action}</div>
        </div>
      </div>

      <div className="mt-2 grid gap-2 sm:grid-cols-3">
        <div className="flex min-w-0 items-center gap-1.5 rounded-lg bg-[#141519] px-2.5 py-1.5">
          {report.blocked_reason ? (
            <Ban className="h-3.5 w-3.5 shrink-0 text-[#E50914]" />
          ) : (
            <Clock className="h-3.5 w-3.5 shrink-0 text-[#A4A6AD]" />
          )}
          <span className="min-w-0 break-words font-medium leading-snug text-[#F5F3EE]">{report.execution_status}</span>
        </div>
        <div className="flex min-w-0 items-center gap-1.5 rounded-lg bg-[#141519] px-2.5 py-1.5">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
          <span className="min-w-0 break-words leading-snug text-[#E8E5DE]">{report.task_completion}</span>
        </div>
        <div className="flex items-center justify-between rounded-lg bg-[#141519] px-2.5 py-1.5 font-mono text-[10px]">
          <span className="text-[#A4A6AD]">{isTa ? "புறக்கணிப்பு" : "Ignored/Blocked"}:</span>
          <span className={report.ignored_or_blocked_count > 0 ? "font-bold text-amber-300" : "text-emerald-300"}>
            {report.ignored_or_blocked_count}
          </span>
        </div>
      </div>

      {/* Threats & Verified Evidence */}
      <div className="mt-2.5 rounded-lg border border-[#F5F3EE]/8 bg-[#121316] p-2.5">
        <div className="mb-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-[#A4A6AD]">
          <span>{isTa ? "கண்டறியப்பட்ட அச்சுறுத்தல்கள் & சான்றுகள்" : "Detected threats & verified evidence"}</span>
          <span>
            {report.backend_finding_count} scanner · {report.verified_ai_finding_count} AI verified
          </span>
        </div>

        {report.threats.length === 0 ? (
          <p className="text-[11px] text-[#A4A6AD]">{report.reconciliation_note}</p>
        ) : (
          <ul className="space-y-1.5">
            {report.threats.slice(0, 4).map((th, i) => (
              <li key={i} className="rounded border border-amber-500/25 bg-amber-500/8 p-2">
                <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-amber-200">
                  <span>{th.source === "backend_scanner" ? "Backend scanner" : "AI reviewer (verified)"} · {th.rule_id}</span>
                  <span>{th.location}</span>
                </div>
                <p className="mt-0.5 text-[11px] text-[#EDEAE3]">{isTa ? th.reason_ta || th.reason : th.reason}</p>
                {th.excerpt && (
                  <pre className="mt-1 whitespace-pre-wrap break-words rounded bg-black/45 px-2 py-1 font-mono text-[10px] text-amber-100/90">
                    {th.excerpt}
                  </pre>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Blocked Degraded Reason or Fallback Reason */}
      {(report.blocked_reason || (report.fallback_reason && report.fallback_reason !== "none")) && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[10px] text-amber-200">
          <span>
            {report.blocked_reason
              ? report.blocked_reason
              : `Fallback: ${report.fallback_reason}`}
          </span>
        </div>
      )}
    </div>
  );
}

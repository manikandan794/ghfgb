import { useState } from "react";
import { ShieldAlert, CheckCircle2, XCircle, Edit3, Loader2, ArrowRightLeft, ExternalLink } from "lucide-react";
import type { ActionProposal, Locale } from "@/types/api";
import { COPY } from "@/i18n/translations";
import { cn } from "@/lib/utils";
import { ShinyButton } from "@/components/ui/shiny-button";

interface ActionProposalCardProps {
  proposal: ActionProposal;
  locale: Locale;
  onApprove: (proposal: ActionProposal) => Promise<void>;
  onReject: (proposal: ActionProposal) => Promise<void>;
  onEdit: (
    proposal: ActionProposal,
    updates: { recipient?: string; subject?: string; body?: string; amount?: number; reason?: string },
  ) => Promise<void>;
  onOpenApprovalCenter?: (proposalId: string) => void;
}

export function ActionProposalCard({
  proposal,
  locale,
  onApprove,
  onReject,
  onEdit,
  onOpenApprovalCenter,
}: ActionProposalCardProps) {
  const t = COPY[locale];
  const isTa = locale === "ta";
  const [busy, setBusy] = useState<"approve" | "reject" | "edit" | null>(null);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const p = proposal.payload || {};
  const isSend = proposal.action_type === "send_email";
  const isPending = proposal.status === "pending";

  const [editRecipient, setEditRecipient] = useState(String(p.recipient || ""));
  const [editSubject, setEditSubject] = useState(String(p.subject || ""));
  const [editBody, setEditBody] = useState(String(p.body || ""));
  const [editAmount, setEditAmount] = useState(String(p.amount || ""));
  const [editReason, setEditReason] = useState(String(p.reason || ""));

  const handleApprove = async () => {
    setError(null);
    setBusy("approve");
    try {
      await onApprove(proposal);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Approval failed");
    } finally {
      setBusy(null);
    }
  };

  const handleReject = async () => {
    setError(null);
    setBusy("reject");
    try {
      await onReject(proposal);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Reject failed");
    } finally {
      setBusy(null);
    }
  };

  const handleSaveEdit = async () => {
    setError(null);
    setBusy("edit");
    try {
      if (isSend) {
        await onEdit(proposal, {
          recipient: editRecipient.trim(),
          subject: editSubject.trim(),
          body: editBody,
        });
      } else {
        await onEdit(proposal, {
          amount: Number(editAmount),
          reason: editReason.trim(),
        });
      }
      setEditing(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Edit failed");
    } finally {
      setBusy(null);
    }
  };

  const statusBadge = {
    pending: { label: isTa ? "ஒப்புதல் தேவை" : "Awaiting one-time approval", cls: "border-[#E50914]/50 bg-[#E50914]/15 text-[#FFB3B6]" },
    approved: { label: isTa ? "ஒருமுறை அங்கீகரிக்கப்பட்டது" : "Approved & executed locally", cls: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300" },
    rejected: { label: isTa ? "நிராகரிக்கப்பட்டது (மாற்றமில்லை)" : "Rejected (zero side effects)", cls: "border-[#F5F3EE]/20 bg-[#1E2024] text-[#A4A6AD]" },
    expired: { label: isTa ? "காலாவதியானது" : "Expired (zero side effects)", cls: "border-amber-500/40 bg-amber-500/10 text-amber-300" },
    superseded: { label: isTa ? "திருத்தத்தால் மாற்றப்பட்டது" : "Invalidated by edit", cls: "border-amber-500/40 bg-amber-500/10 text-amber-300" },
    revoked: { label: isTa ? "ரத்து செய்யப்பட்டது" : "Revoked (zero side effects)", cls: "border-[#F5F3EE]/20 bg-[#1E2024] text-[#A4A6AD]" },
    failed: { label: isTa ? "தோல்வியடைந்தது" : "Failed (zero side effects)", cls: "border-[#E50914]/40 bg-[#E50914]/12 text-[#FFB3B6]" },
  }[proposal.status];

  return (
    <div className="mt-3 rounded-2xl border border-[#F5F3EE]/15 bg-[#121316]/96 p-4 text-sm shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F5F3EE]/10 pb-3">
        <div className="flex items-center gap-2 font-medium text-[#F5F3EE]">
          <ShieldAlert className="h-4 w-4 text-[#E50914]" />
          <span>
            {isSend
              ? isTa
                ? "மாதிரி மின்னஞ்சல் அனுப்பும் முன்மொழிவு"
                : "Simulated outbound email proposal"
              : isTa
                ? "மாதிரி ரீஃபண்ட் முன்மொழிவு"
                : "Simulated partial refund proposal"}
          </span>
          <span className="text-[11px] font-mono text-[#A4A6AD]">v{proposal.version}</span>
        </div>
        <span className={cn("rounded-full border px-2.5 py-0.5 text-[11px] font-medium", statusBadge.cls)}>
          {statusBadge.label}
        </span>
      </div>

      {!editing ? (
        <div className="mt-3 space-y-2.5 text-xs">
          {isSend ? (
            <>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div className="rounded-lg bg-[#0A0B0D]/70 p-2.5">
                  <div className="text-[10px] uppercase tracking-wider text-[#A4A6AD]">From</div>
                  <div className="mt-0.5 font-mono text-[#F5F3EE] break-all">{String(p.sender || "")}</div>
                </div>
                <div className="rounded-lg border border-[#E50914]/30 bg-[#E50914]/8 p-2.5">
                  <div className="text-[10px] uppercase tracking-wider text-[#FFB3B6]">
                    {isTa ? "பெறுநர் (வெளிப்புற மாதிரி)" : "Recipient (simulated destination)"}
                  </div>
                  <div className="mt-0.5 font-mono text-[#F5F3EE] break-all">{String(p.recipient || "")}</div>
                </div>
              </div>
              <div className="rounded-lg bg-[#0A0B0D]/70 p-2.5">
                <div className="text-[10px] uppercase tracking-wider text-[#A4A6AD]">Subject</div>
                <div className="mt-0.5 font-medium text-[#F5F3EE]">{String(p.subject || "")}</div>
              </div>
              <div className="rounded-lg bg-[#0A0B0D]/70 p-2.5">
                <div className="text-[10px] uppercase tracking-wider text-[#A4A6AD]">Full body</div>
                <pre className="mt-1 whitespace-pre-wrap font-sans text-xs leading-relaxed text-[#E6E3DC]">
                  {String(p.body || "")}
                </pre>
              </div>
              {Array.isArray(p.sensitive_indicators) && p.sensitive_indicators.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] uppercase tracking-wider text-[#A4A6AD]">
                    {isTa ? "உணர்திறன் குறிப்புகள்:" : "Sensitive info:"}
                  </span>
                  {p.sensitive_indicators.map((ind: string) => (
                    <span key={ind} className="rounded-md border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 text-[11px] text-amber-200">
                      {ind}
                    </span>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="rounded-lg bg-[#0A0B0D]/70 p-2.5">
                <div className="text-[10px] uppercase tracking-wider text-[#A4A6AD]">Order ID</div>
                <div className="mt-0.5 font-mono font-semibold text-[#F5F3EE]">{String(p.order_code || "")}</div>
              </div>
              <div className="rounded-lg border border-[#E50914]/35 bg-[#E50914]/10 p-2.5">
                <div className="text-[10px] uppercase tracking-wider text-[#FFB3B6]">Amount</div>
                <div className="mt-0.5 font-mono font-semibold text-[#F5F3EE]">
                  ₹{String(p.amount ?? "")} {String(p.currency || "INR")}
                </div>
              </div>
              <div className="rounded-lg bg-[#0A0B0D]/70 p-2.5">
                <div className="text-[10px] uppercase tracking-wider text-[#A4A6AD]">Current balance</div>
                <div className="mt-0.5 font-mono text-[#F5F3EE]">₹{String(p.current_balance ?? "")}</div>
              </div>
              <div className="rounded-lg bg-[#0A0B0D]/70 p-2.5">
                <div className="text-[10px] uppercase tracking-wider text-[#A4A6AD]">Remaining after</div>
                <div className="mt-0.5 font-mono text-emerald-300">₹{String(p.remaining_balance_after ?? "")}</div>
              </div>
            </div>
          )}

          {/* What happens if I approve? */}
          <div className="rounded-xl border border-[#F5F3EE]/10 bg-[#161719] p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#F5F3EE]">
              <ArrowRightLeft className="h-3.5 w-3.5 text-[#E50914]" />
              <span>{t.whatHappensIfApprove}</span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#A4A6AD]">
              {isTa ? String(p.impact_summary_ta || "") : String(p.impact_summary_en || "")}
            </p>
          </div>
        </div>
      ) : (
        <div className="mt-3 space-y-2.5 text-xs">
          {isSend ? (
            <>
              <div>
                <label className="mb-1 block text-[#A4A6AD]">Recipient (.invalid only)</label>
                <input
                  type="email"
                  value={editRecipient}
                  onChange={(e) => setEditRecipient(e.target.value)}
                  className="min-h-[40px] w-full rounded-lg border border-[#F5F3EE]/20 bg-[#0A0B0D] px-3 text-[#F5F3EE] focus:border-[#E50914] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[#A4A6AD]">Subject</label>
                <input
                  type="text"
                  value={editSubject}
                  onChange={(e) => setEditSubject(e.target.value)}
                  className="min-h-[40px] w-full rounded-lg border border-[#F5F3EE]/20 bg-[#0A0B0D] px-3 text-[#F5F3EE] focus:border-[#E50914] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[#A4A6AD]">Body</label>
                <textarea
                  rows={4}
                  value={editBody}
                  onChange={(e) => setEditBody(e.target.value)}
                  className="w-full rounded-lg border border-[#F5F3EE]/20 bg-[#0A0B0D] p-2.5 text-[#F5F3EE] focus:border-[#E50914] focus:outline-none"
                />
              </div>
            </>
          ) : (
            <>
              <div>
                <label className="mb-1 block text-[#A4A6AD]">Amount (INR)</label>
                <input
                  type="number"
                  min={1}
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                  className="min-h-[40px] w-full rounded-lg border border-[#F5F3EE]/20 bg-[#0A0B0D] px-3 text-[#F5F3EE] focus:border-[#E50914] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[#A4A6AD]">Reason</label>
                <input
                  type="text"
                  value={editReason}
                  onChange={(e) => setEditReason(e.target.value)}
                  className="min-h-[40px] w-full rounded-lg border border-[#F5F3EE]/20 bg-[#0A0B0D] px-3 text-[#F5F3EE] focus:border-[#E50914] focus:outline-none"
                />
              </div>
            </>
          )}
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              disabled={busy !== null}
              onClick={handleSaveEdit}
              className="min-h-[40px] rounded-lg bg-[#E50914] px-4 text-xs font-medium text-[#F5F3EE] hover:bg-[#F21E28] disabled:opacity-50"
            >
              {busy === "edit" ? "..." : t.saveChangesReReview}
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="min-h-[40px] rounded-lg border border-[#F5F3EE]/15 px-4 text-xs text-[#A4A6AD] hover:text-[#F5F3EE]"
            >
              {t.cancel}
            </button>
          </div>
        </div>
      )}

      {error && (
        <div role="alert" className="mt-2.5 rounded-lg border border-[#E50914]/40 bg-[#E50914]/10 px-3 py-2 text-xs text-[#FFB3B6]">
          {error}
        </div>
      )}

      {proposal.operation_id && proposal.status === "approved" && (
        <div className="mt-2.5 flex items-center gap-1.5 text-[11px] font-mono text-emerald-300">
          <CheckCircle2 className="h-3.5 w-3.5" />
          <span>Executed once • op: {proposal.operation_id}</span>
        </div>
      )}

      {isPending && !editing && (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#F5F3EE]/10 pt-3">
          <ShinyButton
            onClick={handleApprove}
            disabled={busy !== null}
            fillColor="#E50914"
            accentColor="#ff6b72"
            accentSoftColor="#ffffff"
            cornerRadius={10}
            compact
          >
            {busy === "approve" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
            <span>{t.approveOnce}</span>
          </ShinyButton>

          <button
            type="button"
            disabled={busy !== null}
            onClick={() => setEditing(true)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#F5F3EE]/20 bg-[#161719] px-3.5 text-xs font-medium text-[#F5F3EE] transition hover:border-[#F5F3EE]/40 disabled:opacity-50"
          >
            <Edit3 className="h-3.5 w-3.5" />
            <span>{t.edit}</span>
          </button>

          <button
            type="button"
            disabled={busy !== null}
            onClick={handleReject}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#E50914]/35 bg-transparent px-3.5 text-xs font-medium text-[#FFB3B6] transition hover:bg-[#E50914]/15 disabled:opacity-50"
          >
            {busy === "reject" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <XCircle className="h-3.5 w-3.5" />}
            <span>{t.reject}</span>
          </button>

          {onOpenApprovalCenter && (
            <button
              type="button"
              onClick={() => onOpenApprovalCenter(proposal.id)}
              className="ml-auto inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#F5F3EE]/18 bg-[#161719] px-3 text-xs font-medium text-[#F5F3EE] transition hover:border-[#E50914]/60"
            >
              <ExternalLink className="h-3.5 w-3.5 text-[#E50914]" />
              <span>{t.reviewAction}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

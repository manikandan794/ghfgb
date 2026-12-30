import { useState } from "react";
import { motion } from "framer-motion";
import { ShieldCheck, Sparkles, TerminalSquare, ArrowRight, Loader2 } from "lucide-react";
import { BRAND } from "@/lib/brand";
import { COPY } from "@/i18n/translations";
import type { Locale, UserMode } from "@/types/api";
import { ShinyButton } from "@/components/ui/shiny-button";
import { cn } from "@/lib/utils";

interface PreferencePickerProps {
  locale: Locale;
  initialMode?: UserMode | null;
  onSave: (mode: UserMode) => Promise<void>;
}

export function PreferencePicker({ locale, initialMode, onSave }: PreferencePickerProps) {
  const [selected, setSelected] = useState<UserMode>(initialMode || "personal");
  const [saving, setSaving] = useState(false);
  const t = COPY[locale];

  const handleContinue = async () => {
    setSaving(true);
    try {
      await onSave(selected);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-center bg-[#0A0B0D] px-4 py-10 text-[#F5F3EE]">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="w-full max-w-[680px] rounded-2xl border border-[#F5F3EE]/12 bg-[#121316] p-6 shadow-2xl sm:p-10"
      >
        <div className="mb-6 flex items-center gap-2.5">
          <img src={BRAND.markLogoPath} alt="SafeAgent" className="h-8 w-8 object-contain" />
          <span className="text-base font-semibold">{BRAND.name}</span>
          <span className="rounded-full border border-[#F5F3EE]/15 bg-[#161719] px-2.5 py-0.5 text-[11px] text-[#A4A6AD]">
            {t.localPractice}
          </span>
        </div>

        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t.chooseStyleTitle}</h1>
        <p className="mt-2 text-sm leading-relaxed text-[#A4A6AD]">{t.chooseStyleSubtitle}</p>

        <div className="mt-7 grid gap-4 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setSelected("personal")}
            className={cn(
              "flex flex-col items-start rounded-2xl border p-5 text-left transition",
              selected === "personal"
                ? "border-[#E50914] bg-[#E50914]/10 shadow-lg shadow-[#E50914]/10"
                : "border-[#F5F3EE]/12 bg-[#161719] hover:border-[#F5F3EE]/25",
            )}
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E50914]/15 text-[#E50914]">
              <Sparkles className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-base font-semibold">{t.modePersonal}</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[#A4A6AD]">{t.personalDesc}</p>
          </button>

          <button
            type="button"
            onClick={() => setSelected("professional")}
            className={cn(
              "flex flex-col items-start rounded-2xl border p-5 text-left transition",
              selected === "professional"
                ? "border-[#E50914] bg-[#E50914]/10 shadow-lg shadow-[#E50914]/10"
                : "border-[#F5F3EE]/12 bg-[#161719] hover:border-[#F5F3EE]/25",
            )}
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E50914]/15 text-[#E50914]">
              <TerminalSquare className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-base font-semibold">{t.modeProfessional}</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[#A4A6AD]">{t.professionalDesc}</p>
          </button>
        </div>

        <div className="mt-7 flex flex-col items-center justify-between gap-4 border-t border-[#F5F3EE]/10 pt-6 sm:flex-row">
          <div className="flex items-center gap-2 text-xs text-[#A4A6AD]">
            <ShieldCheck className="h-4 w-4 text-[#E50914]" />
            <span>{t.trustFooter}</span>
          </div>
          <ShinyButton
            onClick={handleContinue}
            disabled={saving}
            fillColor="#E50914"
            accentColor="#ff6b72"
            accentSoftColor="#ffffff"
            cornerRadius={12}
            compact
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            <span>{t.continueToAssistant}</span>
            <ArrowRight className="h-4 w-4" />
          </ShinyButton>
        </div>
      </motion.div>
    </div>
  );
}

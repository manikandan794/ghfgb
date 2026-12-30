import { useEffect } from "react";
import { BRAND } from "@/lib/brand";
import type { Locale } from "@/types/api";
import { COPY } from "@/i18n/translations";

interface SplashScreenProps {
  locale: Locale;
  onFinish: () => void;
}

export function SplashScreen({ locale, onFinish }: SplashScreenProps) {
  useEffect(() => {
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (reduced) {
      onFinish();
      return;
    }
    const timer = window.setTimeout(() => {
      onFinish();
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [onFinish]);

  return (
    <div
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-black px-6"
      role="dialog"
      aria-label="SafeAgent loading"
    >
      {/* Preserve centered wide black splash image composition without shrinking it to a tiny square */}
      <div className="safeagent-splash-animate flex w-full max-w-[680px] flex-col items-center justify-center">
        <img
          src={BRAND.splashLogoPath}
          alt="SafeAgent"
          width={540}
          height={304}
          fetchPriority="high"
          decoding="async"
          className="h-auto w-[280px] max-w-[85vw] object-contain sm:w-[440px] md:w-[540px]"
        />
      </div>

      <button
        type="button"
        onClick={onFinish}
        className="absolute bottom-8 right-8 min-h-[44px] rounded-full border border-[#F5F3EE]/20 bg-[#121316]/90 px-5 text-sm font-medium text-[#F5F3EE] transition hover:border-[#E50914] hover:bg-[#1E2024]"
      >
        {COPY[locale].skip}
      </button>
    </div>
  );
}

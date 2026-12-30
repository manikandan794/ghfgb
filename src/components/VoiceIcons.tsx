import { cn } from "@/lib/utils";

/**
 * Tiny standalone animated red waveform icon so the main composer bundle does NOT
 * pull in VoicePracticeView / Web Audio / SpeechRecognition until opened.
 */
export function WaveformBarsIcon({
  className = "",
  active = true,
  level = 0.5,
}: {
  className?: string;
  active?: boolean;
  level?: number;
}) {
  const heights = [0.42, 0.78, 1.0, 0.65, 0.88, 0.45];
  return (
    <span className={cn("inline-flex items-center gap-[2px]", className)} aria-hidden="true">
      {heights.map((h, i) => (
        <span
          key={i}
          className={cn(
            "w-[2.5px] rounded-full bg-[#E50914] transition-all duration-100",
            active ? "animate-pulse" : "opacity-45",
          )}
          style={{
            height: `${Math.max(4, Math.round((active ? h * (0.55 + level * 0.65) : 0.25) * 18))}px`,
            animationDelay: `${i * 90}ms`,
          }}
        />
      ))}
    </span>
  );
}

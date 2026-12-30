import { memo, useEffect, useRef, useState } from "react";
import { BRAND } from "@/lib/brand";
import { cn } from "@/lib/utils";

export type VideoScrimMode = "welcome" | "chat" | "voice";

interface PersistentBackgroundVideoProps {
  paused: boolean;
  scrimMode: VideoScrimMode;
  hiddenBehindModule?: boolean;
}

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

/**
 * Isolated, memoized persistent background video layer.
 * - Prioritizes the lightweight static poster image (51 KB) on initial paint.
 * - Defers attaching the MP4 source until after critical content paints (idle callback / 150ms)
 *   so the 1.24 MB video never blocks LCP or critical JS/CSS.
 * - Once mounted and playing, switching chats, toggling the inbox, selecting emails,
 *   receiving AI responses, or navigating between Module 1 / 2 / 3 never remounts or restarts it.
 * - Keeps <video> at opacity: 1 when ready (with no duplicate <img> underneath) so Windows
 *   Chromium can promote it to a DirectComposition hardware overlay.
 * - Falls back cleanly to the static poster image on video error or prefers-reduced-motion.
 */
function PersistentBackgroundVideoImpl({
  paused,
  scrimMode,
  hiddenBehindModule = false,
}: PersistentBackgroundVideoProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [failed, setFailed] = useState(false);
  const [videoActivated, setVideoActivated] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== "undefined" ? Boolean(window.matchMedia?.(REDUCED_MOTION_QUERY)?.matches) : false,
  );
  const [docHidden, setDocHidden] = useState(() =>
    typeof document !== "undefined" ? document.hidden : false,
  );

  // Live prefers-reduced-motion listener
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia(REDUCED_MOTION_QUERY);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Defer MP4 fetch until after critical UI renders (poster paints immediately first)
  useEffect(() => {
    if (reducedMotion || failed) return;
    const ric = (window as any).requestIdleCallback as ((cb: () => void, opts?: { timeout: number }) => number) | undefined;
    const cic = (window as any).cancelIdleCallback as ((id: number) => void) | undefined;
    if (ric) {
      const id = ric(() => setVideoActivated(true), { timeout: 600 });
      return () => cic?.(id);
    }
    const timer = window.setTimeout(() => setVideoActivated(true), 150);
    return () => window.clearTimeout(timer);
  }, [reducedMotion, failed]);

  // Pause only when browser tab is hidden; resume seamlessly without resetting currentTime or reloading
  useEffect(() => {
    const onVis = () => setDocHidden(document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  const shouldPlay = videoActivated && !failed && !paused && !reducedMotion && !docHidden;

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid || !videoActivated) return;
    if (shouldPlay) {
      if (vid.paused) {
        vid.play().catch(() => {
          // Autoplay may be deferred until user gesture; poster stays visible
        });
      }
    } else if (!vid.paused) {
      vid.pause();
    }
  }, [shouldPlay, videoActivated]);

  const showStaticFallback = failed || reducedMotion || !videoActivated || !videoReady;

  return (
    <div
      aria-hidden="true"
      data-testid="persistent-bg-video-layer"
      className={cn(
        "pointer-events-none absolute inset-0 overflow-hidden bg-[#0A0B0D]",
        hiddenBehindModule ? "invisible" : "visible",
      )}
      style={{ contain: "layout paint style" }}
    >
      {/* Static poster shown immediately while video is deferred/buffering or under reduced motion */}
      {showStaticFallback && (
        <img
          src={BRAND.agentVideoPosterPath}
          alt=""
          width={1280}
          height={720}
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
      )}

      {videoActivated && !failed && !reducedMotion && (
        <video
          ref={videoRef}
          data-testid="safeagent-bg-video"
          width={1280}
          height={720}
          poster={BRAND.agentVideoPosterPath}
          autoPlay
          loop
          muted
          playsInline
          preload="metadata"
          disablePictureInPicture
          disableRemotePlayback
          onCanPlay={() => setVideoReady(true)}
          onError={() => setFailed(true)}
          className="absolute inset-0 h-full w-full object-cover object-center"
        >
          <source src={BRAND.agentVideoPath} type="video/mp4" />
        </video>
      )}

      {/* Pure alpha-gradient contrast scrim (controls dimming so <video> stays opacity: 1 for HW overlay) */}
      <div
        className={cn(
          "absolute inset-0 transition-opacity duration-200",
          scrimMode === "voice"
            ? "bg-[#0A0B0D]/92"
            : scrimMode === "welcome"
              ? "bg-gradient-to-b from-[#0A0B0D]/62 via-[#0A0B0D]/38 to-[#0A0B0D]/82"
              : "bg-gradient-to-b from-[#0A0B0D]/78 via-[#0A0B0D]/68 to-[#0A0B0D]/88",
        )}
      />
    </div>
  );
}

export const PersistentBackgroundVideo = memo(PersistentBackgroundVideoImpl);

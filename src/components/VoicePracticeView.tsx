import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowUp,
  FileText,
  Lock,
  Mic,
  MicOff,
  Paperclip,
  Pencil,
  PhoneOff,
  Play,
  ShieldAlert,
  Square,
  Volume2,
  X,
} from "lucide-react";
import {
  BrowserVoicePracticeProvider,
  getRecognitionLang,
  isMeaningfulTranscript,
  type AudioInputDevice,
  type AudioProcessingStatus,
  type VadStatus,
  type VoiceSessionState,
} from "@/lib/voiceProvider";
import { COPY } from "@/i18n/translations";
import { cn } from "@/lib/utils";
import type { ActionProposal, ChatMessage, EmailItem, Locale, UploadMeta } from "@/types/api";
import { MessageContent } from "@/components/MessageContent";

const AUTO_SEND_KEY = "safeagent_voice_autosend_v1";
const SILENCE_MS_KEY = "safeagent_voice_silence_ms_v1";
const DUPLICATE_COOLDOWN_MS = 4000;
const MANUAL_EDIT_GRACE_MS = 2500;

function readInitialAutoSend(): boolean {
  try {
    const v = localStorage.getItem(AUTO_SEND_KEY);
    if (v === "0" || v === "false") return false;
  } catch {
    // ignore storage errors
  }
  return true;
}

function readInitialSilenceMs(): number {
  try {
    const v = Number(localStorage.getItem(SILENCE_MS_KEY));
    if ([1000, 1500, 2000, 2500, 3000].includes(v)) return v;
  } catch {
    // ignore storage errors
  }
  return 1500;
}

/**
 * Compact animated red waveform icon for the composer "Live" button and Voice practice badge.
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

/**
 * Audio-reactive glowing red AI orb & flowing harmonic waveform drawn smoothly on canvas.
 */
function ReactiveVoiceOrb({ state, level }: { state: VoiceSessionState; level: number }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const levelRef = useRef(level);
  const stateRef = useRef(state);

  useEffect(() => {
    levelRef.current = level;
  }, [level]);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

    let raf = 0;
    let t = 0;
    let smoothLevel = 0;

    const render = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(240, rect.width);
      const h = Math.max(180, rect.height);
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const curState = stateRef.current;
      const target =
        curState === "muted" || curState === "disconnected"
          ? 0.03
          : curState === "processing"
            ? 0.25 + Math.abs(Math.sin(t * 2.2)) * 0.18
            : curState === "transcribing"
              ? Math.max(levelRef.current, 0.35)
              : Math.max(levelRef.current, curState === "ready" || curState === "reviewing" ? 0.08 : 0.12);
      smoothLevel += (target - smoothLevel) * 0.16;

      if (!reduced) t += 0.022 + smoothLevel * 0.035;

      const cx = w / 2;
      const cy = h / 2;
      const baseR = Math.min(w * 0.22, h * 0.36);
      const r = baseR * (1 + smoothLevel * 0.14);

      const dimFactor = curState === "disconnected" ? 0.35 : curState === "muted" ? 0.55 : 1;

      const halo = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 2.25);
      halo.addColorStop(0, `rgba(229, 9, 20, ${0.42 * dimFactor + smoothLevel * 0.22})`);
      halo.addColorStop(0.5, `rgba(140, 10, 18, ${0.18 * dimFactor})`);
      halo.addColorStop(1, "rgba(10, 11, 13, 0)");
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, w, h);

      const ribbonCount = 5;
      for (let k = 0; k < ribbonCount; k++) {
        ctx.beginPath();
        const phaseOffset = k * 0.55;
        const amp = (14 + k * 7) * (0.4 + smoothLevel * 1.45) * dimFactor;
        for (let x = 0; x <= w; x += 6) {
          const nx = (x - cx) / (w * 0.5);
          const env = Math.exp(-nx * nx * 2.6);
          const y =
            cy +
            Math.sin(nx * 5.2 + t * (1.2 + k * 0.12) + phaseOffset) * amp * (0.35 + 0.65 * env) +
            Math.cos(nx * 9.0 - t * 0.8 + k) * (amp * 0.22 * env);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = `rgba(255, ${48 + k * 14}, ${62 + k * 12}, ${(0.28 - k * 0.04) * dimFactor + smoothLevel * 0.18})`;
        ctx.lineWidth = k === 0 ? 1.8 : 1.1;
        ctx.stroke();
      }

      const sphere = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.28, r * 0.1, cx, cy, r);
      sphere.addColorStop(0, `rgba(255, 84, 92, ${0.42 * dimFactor + smoothLevel * 0.25})`);
      sphere.addColorStop(0.5, `rgba(115, 8, 16, ${0.72 * dimFactor})`);
      sphere.addColorStop(1, "rgba(18, 4, 6, 0.96)");
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = sphere;
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r - 1, 0, Math.PI * 2);
      ctx.clip();

      for (let j = 0; j < 4; j++) {
        ctx.beginPath();
        const rot = t * (0.55 + j * 0.14) + j * 1.1;
        for (let a = 0; a <= Math.PI * 2 + 0.1; a += 0.12) {
          const wobble = Math.sin(a * 3 + rot * 2) * (6 + smoothLevel * 18);
          const rx = r * (0.94 - j * 0.13) + wobble;
          const ry = r * (0.36 + (j % 2) * 0.14 + smoothLevel * 0.12);
          const px = cx + Math.cos(a) * rx * Math.cos(rot) - Math.sin(a) * ry * Math.sin(rot);
          const py = cy + Math.cos(a) * rx * Math.sin(rot) + Math.sin(a) * ry * Math.cos(rot);
          if (a === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.strokeStyle =
          j === 0
            ? `rgba(255, 195, 198, ${0.65 * dimFactor})`
            : `rgba(255, 65, 76, ${(0.52 - j * 0.08) * dimFactor})`;
        ctx.lineWidth = j === 0 ? 1.8 : 1.2;
        ctx.stroke();
      }
      ctx.restore();

      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 120, 126, ${0.58 * dimFactor + smoothLevel * 0.28})`;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      if (!reduced) {
        raf = window.requestAnimationFrame(render);
      }
    };

    render();
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="h-[195px] w-full max-w-[660px] select-none sm:h-[230px]"
    />
  );
}

interface VoicePracticeViewProps {
  locale: Locale;
  attachedEmails: EmailItem[];
  uploads: UploadMeta[];
  onRemoveEmailChip: (id: string) => void;
  onRemoveUploadChip: (id: string) => void;
  onBackToChat: () => void;
  onSendTranscript: (text: string) => Promise<ChatMessage | null>;
  onJumpToProposal: (proposal: ActionProposal) => void;
  registerStopHook?: (fn: () => void) => void;
}

export function VoicePracticeView({
  locale,
  attachedEmails,
  uploads,
  onRemoveEmailChip,
  onRemoveUploadChip,
  onBackToChat,
  onSendTranscript,
  onJumpToProposal,
  registerStopHook,
}: VoicePracticeViewProps) {
  const t = COPY[locale];
  const isTa = locale === "ta";
  const provider = useMemo(() => new BrowserVoicePracticeProvider(), []);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  const mutedRef = useRef(false);
  const localeRef = useRef<Locale>(locale);
  const voiceStateRef = useRef<VoiceSessionState>("ready");
  const registerStopHookRef = useRef(registerStopHook);
  const submittingRef = useRef(false);
  const lastSubmittedRef = useRef<{ text: string; at: number }>({ text: "", at: 0 });
  const lastActivityAtRef = useRef(0);
  const manualEditUntilRef = useRef(0);
  const transcriptRef = useRef("");
  const interimRef = useRef("");
  const autoSendRef = useRef(readInitialAutoSend());
  const silenceMsRef = useRef(readInitialSilenceMs());
  const vadSpeakingRef = useRef(false);
  const hasVoiceActivityRef = useRef(false);
  const errorCooldownTimerRef = useRef<number | null>(null);

  const [voiceState, setVoiceState] = useState<VoiceSessionState>("ready");
  const [audioLevel, setAudioLevel] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [muted, setMuted] = useState(false);
  const [autoSend, setAutoSend] = useState<boolean>(readInitialAutoSend);
  const [silenceMs, setSilenceMs] = useState<number>(readInitialSilenceMs);
  const [silenceProgress, setSilenceProgress] = useState(0); // 0..1 countdown bar
  const [transcript, setTranscript] = useState("");
  const [interim, setInterim] = useState("");
  const [statusError, setStatusError] = useState<string | null>(null);
  const [lastReply, setLastReply] = useState<ChatMessage | null>(null);
  const [sending, setSending] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [audioDevices, setAudioDevices] = useState<AudioInputDevice[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);
  const [audioProc, setAudioProc] = useState<AudioProcessingStatus | null>(null);
  const [vadInfo, setVadInfo] = useState<VadStatus>({ noiseFloor: 0.03, speechThreshold: 0.08, speaking: false });
  const prevLocaleRef = useRef<Locale>(locale);

  useEffect(() => {
    registerStopHookRef.current = registerStopHook;
  }, [registerStopHook]);
  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);
  useEffect(() => {
    localeRef.current = locale;
  }, [locale]);
  useEffect(() => {
    voiceStateRef.current = voiceState;
  }, [voiceState]);
  useEffect(() => {
    transcriptRef.current = transcript;
  }, [transcript]);
  useEffect(() => {
    interimRef.current = interim;
  }, [interim]);
  useEffect(() => {
    autoSendRef.current = autoSend;
    try {
      localStorage.setItem(AUTO_SEND_KEY, autoSend ? "1" : "0");
    } catch {
      // ignore
    }
    if (!autoSend) setSilenceProgress(0);
  }, [autoSend]);
  useEffect(() => {
    silenceMsRef.current = silenceMs;
    try {
      localStorage.setItem(SILENCE_MS_KEY, String(silenceMs));
    } catch {
      // ignore
    }
  }, [silenceMs]);

  // Live timer (runs while connected, pauses cleanly when disconnected)
  useEffect(() => {
    if (voiceState === "disconnected") return;
    const timer = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [voiceState]);

  const submitText = useCallback(
    async (rawText: string, source: "auto_vad" | "manual") => {
      const combined = (rawText || "").replace(/\s+/g, " ").trim();
      if (!isMeaningfulTranscript(combined)) {
        // Reject noise-only / empty transcripts cleanly
        setSilenceProgress(0);
        if (source === "auto_vad") {
          setTranscript("");
          setInterim("");
          provider.resetTranscript();
        }
        return;
      }

      // Prevent duplicate submissions & overlapping API requests
      if (submittingRef.current) return;
      const norm = combined.toLowerCase();
      if (
        norm === lastSubmittedRef.current.text &&
        Date.now() - lastSubmittedRef.current.at < DUPLICATE_COOLDOWN_MS
      ) {
        setSilenceProgress(0);
        setTranscript("");
        setInterim("");
        provider.resetTranscript();
        return;
      }

      submittingRef.current = true;
      lastSubmittedRef.current = { text: norm, at: Date.now() };
      hasVoiceActivityRef.current = false;
      setSilenceProgress(0);
      setStatusError(null);
      setSending(true);
      provider.stopSpeaking();
      setSpeaking(false);
      setVoiceState("processing");
      // Pause STT immediately while calling Gemini/Groq & speaking so AI never hears itself
      provider.pauseForSpeaking();

      try {
        const reply = await onSendTranscript(combined);
        setTranscript("");
        setInterim("");
        transcriptRef.current = "";
        interimRef.current = "";
        provider.resetTranscript();

        if (reply) {
          setLastReply(reply);
          if (reply.metadata?.proposal) {
            setStatusError(t.voiceApprovalWarning);
          }
          provider.speak(
            reply.content,
            localeRef.current,
            () => {
              setSpeaking(true);
              setVoiceState("speaking");
            },
            () => {
              setSpeaking(false);
              submittingRef.current = false;
              if (!mutedRef.current && voiceStateRef.current !== "disconnected") {
                provider.resumeAfterSpeaking();
              } else if (mutedRef.current) {
                setVoiceState("muted");
              }
            },
          );
        } else {
          submittingRef.current = false;
          if (!mutedRef.current && voiceStateRef.current !== "disconnected") {
            provider.resumeAfterSpeaking();
          } else if (mutedRef.current) {
            setVoiceState("muted");
          }
        }
      } catch (err) {
        setStatusError(err instanceof Error ? err.message : "Could not send voice request.");
        // Safe cooldown before resuming after an API failure (never infinite tight loop)
        if (errorCooldownTimerRef.current !== null) window.clearTimeout(errorCooldownTimerRef.current);
        errorCooldownTimerRef.current = window.setTimeout(() => {
          submittingRef.current = false;
          if (!mutedRef.current && voiceStateRef.current !== "disconnected") {
            provider.resumeAfterSpeaking();
          } else if (mutedRef.current) {
            setVoiceState("muted");
          }
        }, 1200);
      } finally {
        setSending(false);
      }
    },
    [onSendTranscript, provider, t.voiceApprovalWarning],
  );

  // Adaptive Hands-Free Silence Watcher (ticks every 100ms only when Auto Send is ON and text exists)
  useEffect(() => {
    const id = window.setInterval(() => {
      if (
        !autoSendRef.current ||
        mutedRef.current ||
        submittingRef.current ||
        voiceStateRef.current === "disconnected" ||
        voiceStateRef.current === "speaking" ||
        voiceStateRef.current === "processing"
      ) {
        setSilenceProgress(0);
        return;
      }

      const full = `${transcriptRef.current}${interimRef.current ? `${transcriptRef.current ? " " : ""}${interimRef.current}` : ""}`.trim();
      if (!isMeaningfulTranscript(full) || !hasVoiceActivityRef.current) {
        setSilenceProgress(0);
        return;
      }

      const now = Date.now();
      // Do not interrupt user mid-edit or while voice-band energy is still active
      if (now < manualEditUntilRef.current || vadSpeakingRef.current) {
        lastActivityAtRef.current = now;
        setSilenceProgress(0);
        return;
      }

      const silentFor = now - lastActivityAtRef.current;
      const target = silenceMsRef.current;
      const pct = Math.min(1, Math.max(0, silentFor / target));
      setSilenceProgress(pct);

      if (silentFor >= target) {
        hasVoiceActivityRef.current = false;
        setSilenceProgress(0);
        submitText(full, "auto_vad");
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [submitText]);

  const startSession = useCallback(
    async (opts?: { deviceId?: string | null; preserveTranscript?: boolean; targetLocale?: Locale }) => {
      setStatusError(null);
      setMuted(false);
      mutedRef.current = false;
      setInterim("");
      interimRef.current = "";
      setSilenceProgress(0);
      setVoiceState("ready");
      if (!opts?.preserveTranscript) {
        setTranscript("");
        transcriptRef.current = "";
        hasVoiceActivityRef.current = false;
      }
      await provider.startListening(
        opts?.targetLocale ?? localeRef.current,
        {
          onStateChange: (next) => setVoiceState(next),
          onLevelChange: (lvl) => setAudioLevel(lvl),
          onTranscript: ({ finalText, interimText }) => {
            setTranscript(finalText);
            setInterim(interimText);
            transcriptRef.current = finalText;
            interimRef.current = interimText;
            if (isMeaningfulTranscript(`${finalText} ${interimText}`)) {
              hasVoiceActivityRef.current = true;
              lastActivityAtRef.current = Date.now();
            }
          },
          onDevicesChange: (devices, activeId) => {
            setAudioDevices(devices);
            if (activeId) setSelectedDeviceId(activeId);
          },
          onAudioProcessing: (st) => setAudioProc(st),
          onVadChange: (v) => {
            vadSpeakingRef.current = v.speaking;
            if (v.speaking) {
              lastActivityAtRef.current = Date.now();
            }
            setVadInfo(v);
          },
          onError: (_code, msg) => setStatusError(msg),
        },
        {
          deviceId: opts?.deviceId,
          preserveTranscript: opts?.preserveTranscript,
        },
      );
    },
    [provider],
  );

  // StrictMode-safe mount: single stable provider instance, clean teardown on unmount
  useEffect(() => {
    startSession({ preserveTranscript: false });
    const stopAll = () => {
      if (errorCooldownTimerRef.current !== null) window.clearTimeout(errorCooldownTimerRef.current);
      submittingRef.current = false;
      provider.stopAll();
      setSpeaking(false);
      setSilenceProgress(0);
      setVoiceState("disconnected");
    };
    registerStopHookRef.current?.(stopAll);
    return () => {
      if (errorCooldownTimerRef.current !== null) window.clearTimeout(errorCooldownTimerRef.current);
      provider.stopAll();
    };
  }, [provider, startSession]);

  // Switch STT locale cleanly (en-IN <-> ta-IN) only when locale changes
  useEffect(() => {
    if (prevLocaleRef.current === locale) return;
    prevLocaleRef.current = locale;
    if (
      voiceStateRef.current !== "disconnected" &&
      voiceStateRef.current !== "muted" &&
      voiceStateRef.current !== "speaking" &&
      voiceStateRef.current !== "processing"
    ) {
      startSession({ targetLocale: locale, preserveTranscript: true });
    }
  }, [locale, startSession]);

  const handleToggleMute = () => {
    if (voiceState === "disconnected") {
      setElapsedSec(0);
      startSession({ preserveTranscript: true });
      return;
    }
    const next = !muted;
    setMuted(next);
    mutedRef.current = next;
    setSilenceProgress(0);
    setStatusError(null);
    provider.setMuted(next);
  };

  const handleInterruptSpeech = () => {
    provider.stopSpeaking();
    setSpeaking(false);
    submittingRef.current = false;
    if (!mutedRef.current && voiceStateRef.current !== "disconnected") {
      provider.resumeAfterSpeaking();
    } else if (mutedRef.current) {
      setVoiceState("muted");
    }
  };

  const handleEndConversation = () => {
    if (errorCooldownTimerRef.current !== null) window.clearTimeout(errorCooldownTimerRef.current);
    submittingRef.current = false;
    hasVoiceActivityRef.current = false;
    provider.stopAll();
    setSpeaking(false);
    setInterim("");
    interimRef.current = "";
    setSilenceProgress(0);
    setAudioLevel(0);
    setVoiceState("disconnected");
  };

  const handleManualSend = () => {
    const combined = `${transcript}${interim ? `${transcript ? " " : ""}${interim}` : ""}`.trim();
    submitText(combined, "manual");
  };

  const formattedTime = `${String(Math.floor(elapsedSec / 60)).padStart(2, "0")}:${String(elapsedSec % 60).padStart(2, "0")}`;

  const stateLabelMap: Record<VoiceSessionState, string> = {
    ready: t.voiceReady,
    listening: t.voiceListening,
    transcribing: t.voiceTranscribing,
    reviewing: autoSend ? (isTa ? "அனுப்பக் காத்திருக்கிறது..." : "Pausing to send...") : t.voiceReviewing,
    processing: t.voiceProcessing,
    speaking: t.voiceSpeaking,
    muted: t.voiceMuted,
    disconnected: t.voiceDisconnected,
  };

  const displayText = `${transcript}${interim ? `${transcript ? " " : ""}${interim}` : ""}`;
  const hasText = displayText.trim().length > 0;
  const activeWave =
    voiceState === "listening" ||
    voiceState === "transcribing" ||
    voiceState === "speaking" ||
    voiceState === "processing";
  const recLang = getRecognitionLang(locale);
  const micPct = Math.round(audioLevel * 100);
  const floorPct = Math.round(vadInfo.noiseFloor * 100);

  return (
    <div className="relative z-10 flex h-full min-h-0 min-w-0 w-full max-w-full flex-1 flex-col overflow-x-hidden overflow-y-auto px-3 pb-4 pt-3 sm:px-5">
      {/* Top Bar: Back to chat + Voice practice | lang | MM:SS badge */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            handleEndConversation();
            onBackToChat();
          }}
          className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2 text-xs font-medium text-[#F5F3EE] transition hover:bg-[#1E2024] sm:text-sm"
        >
          <ArrowLeft className="h-4 w-4 shrink-0 text-[#C7C4BE]" />
          <span>{t.backToChat}</span>
        </button>

        <div
          className="inline-flex min-h-[34px] max-w-full shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-[#F5F3EE]/18 bg-[#121316]/92 px-2.5 text-[11px] font-medium text-[#F5F3EE] sm:gap-2.5 sm:px-3.5 sm:text-xs"
          title={t.voicePracticeDisclosure}
        >
          <WaveformBarsIcon active={activeWave} level={audioLevel} />
          <span className="whitespace-nowrap">{t.voicePracticeLabel}</span>
          <span className="h-3.5 w-px bg-[#F5F3EE]/20" />
          <span className="whitespace-nowrap font-mono text-[10px] text-[#FFB3B6] sm:text-[11px]">{recLang}</span>
          <span className="h-3.5 w-px bg-[#F5F3EE]/20" />
          <span className="font-mono tabular-nums text-[#E8E5DE]" data-testid="voice-timer">
            {formattedTime}
          </span>
        </div>
      </div>

      {/* Main Centered Stage */}
      <div className="mx-auto flex w-full min-w-0 max-w-[660px] flex-1 flex-col items-center justify-center py-2">
        {/* Preserved Selected Email & Attachment Chips */}
        {(attachedEmails.length > 0 || uploads.length > 0) && (
          <div className="mb-2 flex flex-wrap items-center justify-center gap-2">
            {attachedEmails.map((em) => (
              <span
                key={em.id}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#F5F3EE]/20 bg-[#161719]/92 px-3 py-1 text-xs text-[#F5F3EE]"
              >
                <Paperclip className="h-3.5 w-3.5 text-[#C7C4BE]" />
                <span className="max-w-[200px] truncate">{em.subject}</span>
                <button
                  type="button"
                  onClick={() => onRemoveEmailChip(em.id)}
                  aria-label={`Remove ${em.subject}`}
                  className="text-[#A4A6AD] hover:text-[#E50914]"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
            {uploads.map((up) => (
              <span
                key={up.id}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E50914]/40 bg-[#E50914]/15 px-3 py-1 text-xs text-[#F5F3EE]"
              >
                <FileText className="h-3.5 w-3.5 text-[#FFB3B6]" />
                <span className="max-w-[180px] truncate">{up.original_filename}</span>
                <button
                  type="button"
                  onClick={() => onRemoveUploadChip(up.id)}
                  aria-label={`Remove ${up.original_filename}`}
                  className="text-[#A4A6AD] hover:text-[#E50914]"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}

        {/* Audio-reactive glowing red AI Orb */}
        <ReactiveVoiceOrb state={voiceState} level={audioLevel} />

        {/* Big State Label + animated waveform */}
        <div className="mt-1 flex items-center justify-center gap-3" role="status" aria-live="polite">
          <h2 className="text-2xl font-bold tracking-tight text-[#F5F3EE] sm:text-[34px]">
            {stateLabelMap[voiceState]}
          </h2>
          <WaveformBarsIcon active={activeWave} level={audioLevel} className="scale-125" />
        </div>

        {/* Editable "YOUR WORDS" Transcription Card + Auto-Send Countdown Bar */}
        <div className="relative mt-4 w-full max-w-[540px] overflow-hidden rounded-2xl border border-[#F5F3EE]/18 bg-[#121316]/94 px-4 py-3 shadow-xl focus-within:border-[#E50914]/65">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="voice-transcript-input" className="text-[10px] font-semibold uppercase tracking-wider text-[#A4A6AD]">
              {t.voiceYourWords}
              {interim && (
                <span className="ml-2 rounded bg-[#E50914]/20 px-1.5 py-0.5 text-[9px] font-medium text-[#FFB3B6]">
                  {t.voiceTranscribing}
                </span>
              )}
              {vadInfo.speaking && !interim && voiceState === "listening" && (
                <span className="ml-2 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-medium text-emerald-300">
                  {isTa ? "குரல் கண்டறியப்பட்டது" : "Voice detected"}
                </span>
              )}
            </label>
            <div className="flex items-center gap-1">
              {hasText && (
                <button
                  type="button"
                  onClick={() => {
                    setInterim("");
                    setTranscript("");
                    transcriptRef.current = "";
                    interimRef.current = "";
                    hasVoiceActivityRef.current = false;
                    setSilenceProgress(0);
                    provider.resetTranscript();
                  }}
                  aria-label="Clear transcript"
                  className="rounded p-1 text-[#A4A6AD] hover:bg-[#1E2024] hover:text-[#F5F3EE]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => inputRef.current?.focus()}
                aria-label="Edit transcript"
                className="rounded p-1 text-[#A4A6AD] hover:bg-[#1E2024] hover:text-[#F5F3EE]"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          <textarea
            id="voice-transcript-input"
            ref={inputRef}
            rows={2}
            value={displayText}
            onChange={(e) => {
              const val = e.target.value;
              setInterim("");
              interimRef.current = "";
              setTranscript(val);
              transcriptRef.current = val;
              provider.syncTranscript(val);
              // Give user breathing room while manually editing so auto-send won't interrupt
              manualEditUntilRef.current = Date.now() + MANUAL_EDIT_GRACE_MS;
              setSilenceProgress(0);
              if (val.trim() && (voiceState === "listening" || voiceState === "ready")) {
                setVoiceState("reviewing");
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleManualSend();
              }
            }}
            placeholder={
              isTa
                ? "பேசத் தொடங்குங்கள் அல்லது உங்கள் கேள்வியை இங்கே தட்டச்சு செய்யவும்..."
                : "Speak naturally, or type and edit your question here..."
            }
            className="mt-1 w-full resize-none bg-transparent text-base leading-snug text-[#F5F3EE] placeholder:text-[#A4A6AD]/65 focus:outline-none sm:text-lg"
          />

          {/* Subtle auto-send silence countdown progress bar */}
          {autoSend && silenceProgress > 0 && (
            <div
              aria-label="Auto-send silence countdown"
              className="absolute bottom-0 left-0 h-[3px] bg-[#E50914] transition-all duration-100"
              style={{ width: `${Math.round(silenceProgress * 100)}%` }}
            />
          )}
        </div>

        {/* Compact Hands-Free VAD + Auto-Send + Mic Diagnostics Strip */}
        <div className="mt-2.5 flex w-full max-w-[540px] flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-[#A4A6AD]">
          <div className="flex flex-wrap items-center gap-2">
            {/* Auto Send ON/OFF toggle */}
            <button
              type="button"
              data-testid="voice-autosend-toggle"
              aria-pressed={autoSend}
              onClick={() => setAutoSend((v) => !v)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition",
                autoSend
                  ? "border-[#E50914]/55 bg-[#E50914]/15 text-[#FFB3B6]"
                  : "border-[#F5F3EE]/15 bg-[#121316]/90 text-[#A4A6AD] hover:text-[#F5F3EE]",
              )}
            >
              <span className={cn("h-1.5 w-1.5 rounded-full", autoSend ? "bg-[#E50914]" : "bg-[#A4A6AD]/50")} />
              <span>{isTa ? `தானியங்கி அனுப்பு: ${autoSend ? "ON" : "OFF"}` : `Auto Send: ${autoSend ? "ON" : "OFF"}`}</span>
            </button>

            {/* Configurable Silence Duration */}
            <select
              aria-label={isTa ? "மௌன நேரம்" : "Silence timeout"}
              value={silenceMs}
              disabled={!autoSend}
              onChange={(e) => setSilenceMs(Number(e.target.value))}
              className="rounded-lg border border-[#F5F3EE]/12 bg-[#121316]/90 px-2 py-0.5 text-[11px] text-[#E8E5DE] focus:border-[#E50914] focus:outline-none disabled:opacity-45"
            >
              <option value={1000}>1.0s</option>
              <option value={1500}>1.5s</option>
              <option value={2000}>2.0s</option>
              <option value={2500}>2.5s</option>
              <option value={3000}>3.0s</option>
            </select>
          </div>

          {/* Real Mic Level + Adaptive Noise Floor */}
          <div className="flex items-center gap-2">
            <span>{isTa ? "ஒலி" : "Mic"}</span>
            <div className="h-1.5 w-20 overflow-hidden rounded-full bg-[#1E2024]" aria-label="Live microphone level">
              <div
                className={cn(
                  "h-full transition-all duration-75",
                  vadInfo.speaking ? "bg-emerald-400" : micPct > 12 ? "bg-amber-400" : "bg-[#E50914]",
                )}
                style={{ width: `${micPct}%` }}
              />
            </div>
            <span className="font-mono text-[10px] tabular-nums text-[#C7C4BE]">
              {micPct}% · {isTa ? "தரை" : "fl"}:{floorPct}%
            </span>
          </div>
        </div>

        {/* Audio Processing Constraint Badges + Mic Selector (transparent reporting!) */}
        <div className="mt-1.5 flex w-full max-w-[540px] flex-wrap items-center justify-between gap-2 px-1 text-[10px] text-[#A4A6AD]">
          <div className="flex flex-wrap items-center gap-1.5 font-mono">
            {audioProc ? (
              <>
                <span className={audioProc.noiseSuppression ? "text-emerald-300" : "text-[#A4A6AD]"}>
                  NS:{audioProc.noiseSuppression ? "on" : audioProc.noiseSuppression === false ? "off" : "?"}
                </span>
                <span className={audioProc.echoCancellation ? "text-emerald-300" : "text-[#A4A6AD]"}>
                  EC:{audioProc.echoCancellation ? "on" : audioProc.echoCancellation === false ? "off" : "?"}
                </span>
                <span className={audioProc.autoGainControl ? "text-emerald-300" : "text-[#A4A6AD]"}>
                  AGC:{audioProc.autoGainControl ? "on" : audioProc.autoGainControl === false ? "off" : "?"}
                </span>
                <span
                  className="text-[#A4A6AD]/85"
                  title={
                    audioProc.sttUsesCustomTrack
                      ? "Browser accepted the filtered track for STT"
                      : "Filters apply to the VAD audio meter; standard browser SpeechRecognition uses its own capture pipeline."
                  }
                >
                  {audioProc.sttUsesCustomTrack ? "(STT track)" : "(VAD meter)"}
                </span>
              </>
            ) : (
              <span>{isTa ? "இரைச்சல் வடிகட்டி: காத்திருக்கிறது" : "Audio filters: awaiting mic"}</span>
            )}
          </div>

          {audioDevices.length > 0 && (
            <select
              aria-label={isTa ? "மைக்ரோஃபோன் தேர்வு" : "Select microphone"}
              value={selectedDeviceId || audioDevices[0].deviceId}
              onChange={(e) => {
                const devId = e.target.value;
                setSelectedDeviceId(devId);
                if (voiceState !== "disconnected") {
                  startSession({ deviceId: devId, preserveTranscript: true });
                }
              }}
              className="w-full min-w-0 max-w-full truncate rounded-lg border border-[#F5F3EE]/12 bg-[#121316]/90 px-2 py-0.5 text-[10px] text-[#E8E5DE] focus:border-[#E50914] focus:outline-none sm:w-auto sm:max-w-[230px]"
            >
              {audioDevices.map((d) => (
                <option key={d.deviceId} value={d.deviceId}>
                  {d.label}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Permission / Network / No-Speech / Safety Notice */}
        {(statusError || lastReply?.metadata?.proposal) && (
          <div
            role="alert"
            className="mt-3 flex w-full max-w-[540px] items-start gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-100"
          >
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            <span className="leading-relaxed">
              {lastReply?.metadata?.proposal ? t.voiceApprovalWarning : statusError}
            </span>
          </div>
        )}

        {/* Primary Controls: Mute/Unmute | Send (manual fallback) | End (or Stop speaking) */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
          {voiceState === "disconnected" ? (
            <button
              type="button"
              onClick={() => {
                setElapsedSec(0);
                startSession({ preserveTranscript: false });
              }}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-full border border-[#F5F3EE]/20 bg-[#161719] px-6 text-sm font-medium text-[#F5F3EE] transition hover:border-[#E50914]"
            >
              <Play className="h-4 w-4 text-[#E50914]" />
              <span>{t.voiceRestart}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleToggleMute}
              aria-pressed={muted}
              className={cn(
                "inline-flex min-h-[46px] items-center gap-2 rounded-full border px-6 text-sm font-medium transition",
                muted
                  ? "border-amber-500/50 bg-amber-500/15 text-amber-100"
                  : "border-[#F5F3EE]/20 bg-[#121316]/90 text-[#F5F3EE] hover:border-[#F5F3EE]/40",
              )}
            >
              {muted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              <span>{muted ? t.voiceUnmute : t.voiceMute}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleManualSend}
            disabled={!hasText || sending}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[#E50914] px-8 text-sm font-semibold text-white shadow-lg shadow-[#E50914]/35 transition hover:bg-[#F21E28] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <ArrowUp className="h-4 w-4" />
            <span>{sending ? t.voiceProcessing : t.voiceSend}</span>
          </button>

          {speaking ? (
            <button
              type="button"
              onClick={handleInterruptSpeech}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-full border border-[#E50914]/55 bg-[#E50914]/15 px-6 text-sm font-medium text-[#FFB3B6] transition hover:bg-[#E50914]/25"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              <span>{t.voiceStopSpeaking}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleEndConversation}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-full border border-[#F5F3EE]/20 bg-[#121316]/90 px-6 text-sm font-medium text-[#F5F3EE] transition hover:border-[#E50914]/65 hover:text-[#FFB3B6]"
            >
              <PhoneOff className="h-4 w-4 text-[#E50914]" />
              <span>{t.voiceEnd}</span>
            </button>
          )}
        </div>

        {/* Last Assistant Response inside Voice Practice */}
        {lastReply && (
          <div className="mt-4 w-full max-w-[540px] rounded-2xl border border-[#F5F3EE]/12 bg-[#121316]/92 p-3.5 text-xs">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#A4A6AD]">
                {isTa ? "உதவியாளர் பதில்" : "Assistant reply"}
              </span>
              <div className="flex items-center gap-2">
                {speaking ? (
                  <button
                    type="button"
                    onClick={handleInterruptSpeech}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#FFB3B6]"
                  >
                    <Square className="h-3 w-3 fill-current" />
                    <span>{t.voiceStopSpeaking}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      provider.speak(
                        lastReply.content,
                        localeRef.current,
                        () => {
                          setSpeaking(true);
                          setVoiceState("speaking");
                        },
                        () => {
                          setSpeaking(false);
                          if (!mutedRef.current && voiceStateRef.current !== "disconnected") {
                            provider.resumeAfterSpeaking();
                          } else if (mutedRef.current) {
                            setVoiceState("muted");
                          }
                        },
                      )
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#C7C4BE] hover:text-[#F5F3EE]"
                  >
                    <Volume2 className="h-3.5 w-3.5 text-[#E50914]" />
                    <span>{t.readAloud}</span>
                  </button>
                )}
              </div>
            </div>
            <div className="max-h-[120px] overflow-y-auto text-xs">
              <MessageContent content={lastReply.content} />
            </div>
            {lastReply.metadata?.proposal && (
              <button
                type="button"
                onClick={() => {
                  handleEndConversation();
                  onJumpToProposal(lastReply.metadata!.proposal!);
                }}
                className="mt-2.5 inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#E50914] px-3 text-xs font-medium text-white hover:bg-[#F21E28]"
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                <span>{t.voiceReviewInChat}</span>
              </button>
            )}
          </div>
        )}

        {/* Security footer + honest Voice Practice disclosure */}
        <div className="mt-4 flex flex-col items-center gap-1 text-center text-xs text-[#C7C4BE]">
          <div className="flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5 text-[#F5F3EE]" />
            <span>
              {autoSend
                ? isTa
                  ? "முக்கியச் செயல்கள் குரலால் மட்டும் அங்கீகரிக்கப்படாது (Module 2 ஒப்புதல் கட்டாயம்)."
                  : "Sensitive actions never auto-approve by voice — Module 2 approval is required."
                : t.voiceReviewBeforeSending}
            </span>
          </div>
          <span className="text-[11px] text-[#A4A6AD]">{t.voicePracticeDisclosure}</span>
        </div>
      </div>
    </div>
  );
}

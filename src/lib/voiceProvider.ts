import type { Locale } from "@/types/api";

export type VoiceSessionState =
  | "ready"
  | "listening"
  | "transcribing"
  | "reviewing"
  | "processing"
  | "speaking"
  | "muted"
  | "disconnected";

export interface VoiceTranscriptUpdate {
  finalText: string;
  interimText: string;
}

export interface AudioInputDevice {
  deviceId: string;
  label: string;
}

export interface AudioProcessingStatus {
  noiseSuppression: boolean | null;
  echoCancellation: boolean | null;
  autoGainControl: boolean | null;
  sampleRate: number | null;
  appliedToMeter: boolean;
  sttUsesCustomTrack: boolean;
}

export interface VadStatus {
  noiseFloor: number; // 0..1 adaptive floor
  speechThreshold: number; // 0..1 dynamic onset threshold
  speaking: boolean; // sustained voice-band energy active
}

export interface VoiceProviderCapabilities {
  microphone: boolean;
  speechRecognition: boolean;
  speechSynthesis: boolean;
}

export type VoiceErrorCode =
  | "mic_denied"
  | "unsupported_stt"
  | "unsupported_tts"
  | "no_audio"
  | "no_speech"
  | "network"
  | "generic";

export interface VoiceProviderCallbacks {
  onStateChange: (state: VoiceSessionState) => void;
  onLevelChange: (level: number) => void; // 0..1 normalized real audio level
  onTranscript: (update: VoiceTranscriptUpdate) => void;
  onDevicesChange?: (devices: AudioInputDevice[], activeDeviceId: string | null) => void;
  onAudioProcessing?: (status: AudioProcessingStatus) => void;
  onVadChange?: (status: VadStatus) => void;
  onError: (code: VoiceErrorCode, message: string) => void;
}

export interface VoiceStartOptions {
  deviceId?: string | null;
  preserveTranscript?: boolean;
}

/**
 * Provider interface designed so Gemini Live API can be plugged in later
 * without changing the VoicePracticeView UI or backend security rules.
 */
export interface VoiceProvider {
  readonly kind: "local_voice_practice" | "gemini_live";
  readonly label: string;
  getCapabilities(): VoiceProviderCapabilities;
  startListening(locale: Locale, callbacks: VoiceProviderCallbacks, options?: VoiceStartOptions): Promise<boolean>;
  setMuted(muted: boolean): void;
  syncTranscript(text: string): void;
  resetTranscript(): void;
  pauseForSpeaking(): void;
  resumeAfterSpeaking(): void;
  speak(text: string, locale: Locale, onStart?: () => void, onEnd?: () => void): void;
  stopSpeaking(): void;
  stopAll(): void;
}

export function detectVoiceCapabilities(): VoiceProviderCapabilities {
  const hasWindow = typeof window !== "undefined";
  const hasMic = hasWindow && Boolean(navigator.mediaDevices?.getUserMedia);
  const hasSR = hasWindow && Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
  const hasTTS = hasWindow && "speechSynthesis" in window;
  return { microphone: hasMic, speechRecognition: hasSR, speechSynthesis: hasTTS };
}

export function getRecognitionLang(locale: Locale): string {
  return locale === "ta" ? "ta-IN" : "en-IN";
}

export function isMeaningfulTranscript(text: string): boolean {
  const stripped = (text || "").replace(/[\s.,!?'"’“”\-–—…()[\]{}:;/\\|]+/g, "");
  return stripped.length >= 2;
}

const MAX_AUTO_RESTARTS = 3;
const MAX_CONSECUTIVE_NO_SPEECH = 3;
const RESTART_DELAY_MS = 350;
const POST_TTS_ECHO_GUARD_MS = 280;
const VAD_MIN_SPEECH_MS = 120; // ignore brief clicks/taps/coughs
const VAD_MIN_THRESHOLD = 0.08;
const VAD_MIN_SILENCE_THRESHOLD = 0.05;

/**
 * Browser-only Hands-Free Voice Practice implementation using:
 * - Web Audio API voice-band (150Hz–3800Hz) adaptive VAD + AnalyserNode
 * - Requested noiseSuppression / echoCancellation / autoGainControl constraints
 *   (reported honestly via track.getSettings(); standard Web Speech API still manages
 *    its own internal capture pipeline unless the browser supports start(track)).
 * - Web Speech Recognition (STT) with ta-IN / en-IN and interimResults
 * - Web Speech Synthesis (TTS) with pause-while-speaking echo prevention
 */
export class BrowserVoicePracticeProvider implements VoiceProvider {
  readonly kind = "local_voice_practice" as const;
  readonly label = "Voice practice";

  private stream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private rafId: number | null = null;
  private recognition: any = null;
  private callbacks: VoiceProviderCallbacks | null = null;
  private currentLocale: Locale = "en";
  private selectedDeviceId: string | null = null;

  private sessionGen = 0;
  private active = false;
  private muted = false;
  private pausedForSpeech = false;
  private suppressRestart = false;
  private fatalError = false;
  private retriedWithoutMeter = false;

  private restartTimer: number | null = null;
  private resumeTimer: number | null = null;
  private restartAttempts = 0;
  private noSpeechCount = 0;
  private speakingTimer: number | null = null;

  // Adaptive VAD state
  private noiseFloor = 0.03;
  private vadSpeaking = false;
  private speechCandidateSince = 0;
  private lastVadEmitTs = 0;

  // Transcript buffers
  private baseFinal = "";
  private sessionFinal = "";
  private lastInterim = "";

  getCapabilities(): VoiceProviderCapabilities {
    return detectVoiceCapabilities();
  }

  private clearTimers(): void {
    if (this.restartTimer !== null) {
      window.clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }
    if (this.resumeTimer !== null) {
      window.clearTimeout(this.resumeTimer);
      this.resumeTimer = null;
    }
  }

  private stopAudioMeter(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((tr) => tr.stop());
      this.stream = null;
    }
    if (this.audioCtx) {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
    this.analyser = null;
    this.vadSpeaking = false;
    this.speechCandidateSince = 0;
  }

  private destroyRecognition(abort: boolean): void {
    this.clearTimers();
    const rec = this.recognition;
    this.recognition = null;
    if (!rec) return;
    this.suppressRestart = true;
    try {
      rec.onstart = null;
      rec.onaudiostart = null;
      rec.onspeechstart = null;
      rec.onspeechend = null;
      rec.onaudioend = null;
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      if (abort && typeof rec.abort === "function") rec.abort();
      else if (typeof rec.stop === "function") rec.stop();
    } catch {
      // ignore teardown errors
    }
  }

  private async emitAudioDevices(): Promise<void> {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      const inputs: AudioInputDevice[] = all
        .filter((d) => d.kind === "audioinput")
        .map((d, i) => ({
          deviceId: d.deviceId,
          label: d.label || `Microphone ${i + 1}`,
        }));
      const activeTrack = this.stream?.getAudioTracks?.()[0];
      const activeId = activeTrack?.getSettings?.().deviceId || this.selectedDeviceId || inputs[0]?.deviceId || null;
      this.callbacks?.onDevicesChange?.(inputs, activeId);
    } catch {
      // ignore enumeration errors
    }
  }

  private emitAudioProcessingSettings(track: MediaStreamTrack | null, sttUsesCustomTrack: boolean): void {
    if (!track) {
      this.callbacks?.onAudioProcessing?.({
        noiseSuppression: null,
        echoCancellation: null,
        autoGainControl: null,
        sampleRate: null,
        appliedToMeter: false,
        sttUsesCustomTrack: false,
      });
      return;
    }
    const settings = track.getSettings?.() || {};
    this.callbacks?.onAudioProcessing?.({
      noiseSuppression: typeof settings.noiseSuppression === "boolean" ? settings.noiseSuppression : null,
      echoCancellation: typeof settings.echoCancellation === "boolean" ? settings.echoCancellation : null,
      autoGainControl: typeof settings.autoGainControl === "boolean" ? settings.autoGainControl : null,
      sampleRate: typeof settings.sampleRate === "number" ? settings.sampleRate : null,
      appliedToMeter: true,
      sttUsesCustomTrack,
    });
  }

  private startAudioMeter(stream: MediaStream, gen: number): void {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    try {
      const ctx = new AudioCtx();
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.65;
      source.connect(analyser);

      this.audioCtx = ctx;
      this.analyser = analyser;

      // Focus energy calculation on human speech band (~150 Hz to 3800 Hz)
      const binCount = analyser.frequencyBinCount;
      const nyquist = ctx.sampleRate / 2;
      const binHz = nyquist / binCount;
      const lowBin = Math.max(1, Math.floor(150 / binHz));
      const highBin = Math.min(binCount - 1, Math.ceil(3800 / binHz));

      const data = new Uint8Array(binCount);
      this.noiseFloor = 0.03;
      this.vadSpeaking = false;
      this.speechCandidateSince = 0;

      const tick = () => {
        if (!this.analyser || !this.active || gen !== this.sessionGen) return;
        this.analyser.getByteFrequencyData(data);

        let sum = 0;
        let count = 0;
        for (let i = lowBin; i <= highBin; i++) {
          sum += data[i] * data[i];
          count++;
        }
        const rms = Math.sqrt(sum / Math.max(1, count)) / 105;
        const level = this.muted || this.pausedForSpeech ? 0 : Math.min(1, Math.max(0, rms));
        this.callbacks?.onLevelChange(level);

        const now = performance.now();
        if (!this.muted && !this.pausedForSpeech) {
          const onset = Math.max(VAD_MIN_THRESHOLD, this.noiseFloor * 2.4 + 0.045);
          const release = Math.max(VAD_MIN_SILENCE_THRESHOLD, this.noiseFloor * 1.6 + 0.025);

          if (!this.vadSpeaking) {
            if (level >= onset) {
              if (this.speechCandidateSince === 0) this.speechCandidateSince = now;
              if (now - this.speechCandidateSince >= VAD_MIN_SPEECH_MS) {
                this.vadSpeaking = true;
              }
            } else {
              this.speechCandidateSince = 0;
              // Adaptive EMA tracks room noise floor only during non-speech
              const alpha = level < this.noiseFloor ? 0.06 : 0.012;
              this.noiseFloor = Math.min(0.32, Math.max(0.01, this.noiseFloor * (1 - alpha) + level * alpha));
            }
          } else if (level < release) {
            this.vadSpeaking = false;
            this.speechCandidateSince = 0;
          }

          if (now - this.lastVadEmitTs >= 85) {
            this.lastVadEmitTs = now;
            this.callbacks?.onVadChange?.({
              noiseFloor: this.noiseFloor,
              speechThreshold: onset,
              speaking: this.vadSpeaking,
            });
          }
        } else if (this.vadSpeaking) {
          this.vadSpeaking = false;
          this.speechCandidateSince = 0;
          this.callbacks?.onVadChange?.({
            noiseFloor: this.noiseFloor,
            speechThreshold: VAD_MIN_THRESHOLD,
            speaking: false,
          });
        }

        this.rafId = window.requestAnimationFrame(tick);
      };
      this.rafId = window.requestAnimationFrame(tick);
    } catch {
      // meter unavailable; non-fatal
    }
  }

  private fullFinalText(): string {
    return `${this.baseFinal} ${this.sessionFinal}`.replace(/\s+/g, " ").trim();
  }

  private createAndStartRecognition(gen: number): boolean {
    if (!this.active || this.muted || this.pausedForSpeech || this.fatalError || gen !== this.sessionGen) {
      return false;
    }

    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      this.callbacks?.onError(
        "unsupported_stt",
        this.currentLocale === "ta"
          ? "மைக்ரோஃபோன் அலைவரிசை இயங்குகிறது, ஆனால் இந்த உலாவியில் STT ஆதரவு இல்லை. Chrome/Edge பயன்படுத்தவும் அல்லது கீழே தட்டச்சு செய்யவும்."
          : "Live mic meter is active, but browser Speech-to-Text is unsupported here. Use Chrome or Edge, or type below.",
      );
      return false;
    }

    this.baseFinal = this.fullFinalText();
    this.sessionFinal = "";
    this.lastInterim = "";
    this.destroyRecognition(true);

    const lang = getRecognitionLang(this.currentLocale);
    const rec = new SR();
    rec.lang = lang;
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    this.suppressRestart = false;

    rec.onstart = () => {
      if (gen !== this.sessionGen || !this.active) return;
      if (!this.muted && !this.pausedForSpeech) {
        this.callbacks?.onStateChange(this.lastInterim ? "transcribing" : "listening");
      }
    };

    rec.onspeechstart = () => {
      if (gen !== this.sessionGen || !this.active || this.muted || this.pausedForSpeech) return;
      this.restartAttempts = 0;
      this.noSpeechCount = 0;
      this.callbacks?.onStateChange("transcribing");
    };

    rec.onresult = (event: any) => {
      if (gen !== this.sessionGen || !this.active || this.muted || this.pausedForSpeech) return;
      this.restartAttempts = 0;
      this.noSpeechCount = 0;

      let finals = "";
      let interim = "";
      for (let i = 0; i < event.results.length; i++) {
        const res = event.results[i];
        const text = (res?.[0]?.transcript || "").trim();
        if (!text) continue;
        if (res.isFinal) finals = `${finals} ${text}`.trim();
        else interim = `${interim} ${text}`.trim();
      }
      this.sessionFinal = finals;
      this.lastInterim = interim;

      const combinedFinal = this.fullFinalText();
      this.callbacks?.onTranscript({
        finalText: combinedFinal,
        interimText: interim,
      });

      if (interim) {
        this.callbacks?.onStateChange("transcribing");
      } else if (combinedFinal) {
        this.callbacks?.onStateChange("reviewing");
      }
    };

    rec.onaudioend = () => {
      if (gen !== this.sessionGen || !this.active || this.muted || this.pausedForSpeech) return;
      const combined = this.fullFinalText();
      if (combined && !this.lastInterim) {
        this.callbacks?.onStateChange("reviewing");
      }
    };

    rec.onerror = (event: any) => {
      if (gen !== this.sessionGen || !this.active) return;
      const errCode: string = event?.error || "";

      if (errCode === "aborted") return;

      if (errCode === "no-speech") {
        this.noSpeechCount += 1;
        if (this.noSpeechCount >= MAX_CONSECUTIVE_NO_SPEECH) {
          this.suppressRestart = true;
          this.callbacks?.onError(
            "no_speech",
            this.currentLocale === "ta"
              ? "குரல் எதுவும் கேட்கவில்லை. மைக்ரோஃபோன் அமைப்பைச் சரிபார்த்து மீண்டும் தொடங்க 'மீண்டும் தொடங்கு' அழுத்தவும்."
              : "No speech detected after several attempts. Check your selected mic or speak closer, then click Unmute/Restart.",
          );
          this.callbacks?.onStateChange(this.fullFinalText() ? "reviewing" : "ready");
        } else if (this.noSpeechCount === 2) {
          this.callbacks?.onError(
            "no_speech",
            this.currentLocale === "ta"
              ? "குரல் இன்னும் கேட்கவில்லை — மைக்ரோஃபோன் அருகில் பேசவும்."
              : "No speech detected yet — speak closer or verify your mic input below.",
          );
        }
        return;
      }

      if (errCode === "not-allowed" || errCode === "service-not-allowed") {
        this.fatalError = true;
        this.suppressRestart = true;
        this.callbacks?.onError(
          "mic_denied",
          this.currentLocale === "ta"
            ? "குரல்-உரை (STT) அனுமதி மறுக்கப்பட்டது. உலாவி முகவரிப்பட்டியில் மைக்ரோஃபோனை அனுமதிக்கவும்."
            : "Speech recognition permission was denied. Allow microphone access in the browser address bar and try again.",
        );
        this.callbacks?.onStateChange("ready");
        return;
      }

      if (errCode === "audio-capture") {
        if (!this.retriedWithoutMeter && this.stream) {
          this.retriedWithoutMeter = true;
          this.stopAudioMeter();
          this.emitAudioProcessingSettings(null, false);
          this.callbacks?.onLevelChange(0);
          this.clearTimers();
          this.restartTimer = window.setTimeout(() => {
            if (this.active && !this.muted && !this.pausedForSpeech && gen === this.sessionGen) {
              this.createAndStartRecognition(gen);
            }
          }, 250);
          return;
        }
        this.fatalError = true;
        this.suppressRestart = true;
        this.callbacks?.onError(
          "no_audio",
          this.currentLocale === "ta"
            ? "மைக்ரோஃபோனிலிருந்து ஒலி பெற முடியவில்லை. வேறு செயலி மைக்ரோஃபோனைப் பயன்படுத்துகிறதா எனச் சரிபார்க்கவும்."
            : "Audio capture failed. Check that your microphone is connected and not locked by another app.",
        );
        this.callbacks?.onStateChange("ready");
        return;
      }

      if (errCode === "network") {
        this.fatalError = true;
        this.suppressRestart = true;
        this.callbacks?.onError(
          "network",
          this.currentLocale === "ta"
            ? "குரல்-உரை (STT) இணையப் பிழை. Chrome பேச்சு சேவைக்கு இணைய இணைப்பு தேவை."
            : "Speech recognition network error. Chrome's speech service requires an internet connection (or try typing below).",
        );
        this.callbacks?.onStateChange(this.fullFinalText() ? "reviewing" : "ready");
        return;
      }

      if (errCode === "language-not-supported") {
        this.fatalError = true;
        this.suppressRestart = true;
        this.callbacks?.onError(
          "unsupported_stt",
          this.currentLocale === "ta"
            ? "இந்த உலாவியில் தமிழ் (ta-IN) குரல்-உரை ஆதரிக்கப்படவில்லை."
            : `Speech recognition language (${lang}) is not supported in this browser.`,
        );
        this.callbacks?.onStateChange("ready");
        return;
      }

      this.fatalError = true;
      this.suppressRestart = true;
      this.callbacks?.onError(
        "generic",
        this.currentLocale === "ta"
          ? `குரல்-உரை பிழை (${errCode || "unknown"}). கீழே தட்டச்சு செய்யலாம்.`
          : `Speech recognition error (${errCode || "unknown"}). You can type your question below.`,
      );
      this.callbacks?.onStateChange("ready");
    };

    rec.onend = () => {
      if (this.recognition === rec) this.recognition = null;
      if (gen !== this.sessionGen || !this.active || this.muted || this.pausedForSpeech || this.fatalError || this.suppressRestart) {
        return;
      }
      if (this.restartAttempts >= MAX_AUTO_RESTARTS) {
        this.callbacks?.onStateChange(this.fullFinalText() ? "reviewing" : "ready");
        return;
      }
      this.restartAttempts += 1;
      this.clearTimers();
      this.restartTimer = window.setTimeout(() => {
        if (gen === this.sessionGen && this.active && !this.muted && !this.pausedForSpeech && !this.fatalError) {
          this.createAndStartRecognition(gen);
        }
      }, RESTART_DELAY_MS);
    };

    this.recognition = rec;
    try {
      // Feature-detect experimental SpeechRecognition.start(MediaStreamTrack)
      // Note: On standard Chromium, SpeechRecognition.start() ignores custom tracks and uses the OS default mic.
      const track = this.stream?.getAudioTracks?.()[0];
      let passedTrack = false;
      if (track && rec.start.length >= 1) {
        try {
          rec.start(track);
          passedTrack = true;
        } catch {
          rec.start();
        }
      } else {
        rec.start();
      }
      if (track) this.emitAudioProcessingSettings(track, passedTrack);
      return true;
    } catch (err: any) {
      this.recognition = null;
      this.callbacks?.onError(
        "generic",
        this.currentLocale === "ta"
          ? "குரல்-உரை (STT) தொடங்க இயலவில்லை. கீழே தட்டச்சு செய்யலாம்."
          : `Could not start speech recognition (${err?.message || "unknown"}). You can type below.`,
      );
      return false;
    }
  }

  async startListening(
    locale: Locale,
    callbacks: VoiceProviderCallbacks,
    options?: VoiceStartOptions,
  ): Promise<boolean> {
    const preserved = options?.preserveTranscript ? this.fullFinalText() : "";
    this.stopAll();

    const gen = ++this.sessionGen;
    this.callbacks = callbacks;
    this.currentLocale = locale;
    if (options?.deviceId !== undefined) {
      this.selectedDeviceId = options.deviceId;
    }
    this.active = true;
    this.muted = false;
    this.pausedForSpeech = false;
    this.suppressRestart = false;
    this.fatalError = false;
    this.retriedWithoutMeter = false;
    this.restartAttempts = 0;
    this.noSpeechCount = 0;
    this.baseFinal = preserved;
    this.sessionFinal = "";
    this.lastInterim = "";

    const caps = this.getCapabilities();
    if (!caps.microphone && !caps.speechRecognition) {
      this.active = false;
      callbacks.onStateChange("ready");
      callbacks.onError(
        "unsupported_stt",
        locale === "ta"
          ? "இந்த உலாவியில் மைக்ரோஃபோன் அல்லது குரல்-உரை (STT) ஆதரவு இல்லை. கீழேயுள்ள பெட்டியில் தட்டச்சு செய்யலாம்."
          : "This browser does not support microphone speech recognition. You can type your question below.",
      );
      return false;
    }

    // 1. Open mic stream with noiseSuppression, echoCancellation, autoGainControl (4s hang guard)
    if (caps.microphone) {
      try {
        const audioConstraints: MediaTrackConstraints = {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          ...(this.selectedDeviceId ? { deviceId: { exact: this.selectedDeviceId } } : {}),
        };
        const gumPromise = navigator.mediaDevices.getUserMedia({ audio: audioConstraints });
        const timeoutPromise = new Promise<"timeout">((resolve) =>
          window.setTimeout(() => resolve("timeout"), 4000),
        );
        const race = await Promise.race([gumPromise, timeoutPromise]);
        if (race === "timeout") {
          gumPromise
            .then((lateStream) => {
              if (gen !== this.sessionGen || !this.active) {
                lateStream.getTracks().forEach((tr) => tr.stop());
                return;
              }
              this.stream = lateStream;
              this.startAudioMeter(lateStream, gen);
              this.emitAudioProcessingSettings(lateStream.getAudioTracks()[0] || null, false);
              this.emitAudioDevices().catch(() => {});
            })
            .catch(() => {});
          callbacks.onError(
            "no_audio",
            locale === "ta"
              ? "மைக்ரோஃபோன் அனுமதி காத்திருக்கிறது — உலாவி முகவரிப்பட்டியில் அனுமதிக்கவும்."
              : "Waiting for microphone permission — check the mic icon in your browser address bar.",
          );
        } else {
          const stream = race;
          if (gen !== this.sessionGen || !this.active) {
            stream.getTracks().forEach((tr) => tr.stop());
            return false;
          }
          this.stream = stream;
          this.startAudioMeter(stream, gen);
          this.emitAudioProcessingSettings(stream.getAudioTracks()[0] || null, false);
          await this.emitAudioDevices();
          if (gen !== this.sessionGen || !this.active) {
            this.stopAudioMeter();
            return false;
          }
        }
      } catch (err: any) {
        if (gen !== this.sessionGen || !this.active) return false;
        const denied = err?.name === "NotAllowedError" || err?.name === "PermissionDeniedError";
        callbacks.onError(
          denied ? "mic_denied" : "no_audio",
          denied
            ? locale === "ta"
              ? "மைக்ரோஃபோன் அனுமதி மறுக்கப்பட்டது. உலாவி அமைப்புகளில் அனுமதிக்கவும் அல்லது கீழே தட்டச்சு செய்யவும்."
              : "Microphone permission was denied. Allow access in your browser settings or type your message below."
            : locale === "ta"
              ? "மைக்ரோஃபோன் அணுக இயலவில்லை. சாதனம் இணைக்கப்பட்டுள்ளதா எனச் சரிபார்க்கவும்."
              : "Could not access a microphone device. Check your audio input or type below.",
        );
        if (denied) {
          this.active = false;
          callbacks.onStateChange("ready");
          return false;
        }
      }
    }

    const started = this.createAndStartRecognition(gen);
    if (started) {
      callbacks.onStateChange("listening");
    }
    return started;
  }

  syncTranscript(text: string): void {
    this.baseFinal = (text || "").trim();
    this.sessionFinal = "";
    this.lastInterim = "";
  }

  resetTranscript(): void {
    this.baseFinal = "";
    this.sessionFinal = "";
    this.lastInterim = "";
  }

  pauseForSpeaking(): void {
    this.pausedForSpeech = true;
    this.vadSpeaking = false;
    this.speechCandidateSince = 0;
    this.callbacks?.onLevelChange(0);
    this.callbacks?.onVadChange?.({
      noiseFloor: this.noiseFloor,
      speechThreshold: VAD_MIN_THRESHOLD,
      speaking: false,
    });
    this.destroyRecognition(true);
  }

  resumeAfterSpeaking(): void {
    this.pausedForSpeech = false;
    if (!this.active || this.muted || this.fatalError) return;
    this.clearTimers();
    const gen = this.sessionGen;
    // Brief echo-tail guard after TTS finishes before reopening SpeechRecognition
    this.resumeTimer = window.setTimeout(() => {
      if (gen !== this.sessionGen || !this.active || this.muted || this.pausedForSpeech || this.fatalError) return;
      this.restartAttempts = 0;
      this.noSpeechCount = 0;
      const started = this.createAndStartRecognition(gen);
      if (started) {
        this.callbacks?.onStateChange("listening");
      }
    }, POST_TTS_ECHO_GUARD_MS);
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.stream) {
      this.stream.getAudioTracks().forEach((tr) => {
        tr.enabled = !muted;
      });
    }
    if (muted) {
      this.vadSpeaking = false;
      this.callbacks?.onLevelChange(0);
      this.destroyRecognition(true);
      this.callbacks?.onStateChange("muted");
    } else if (this.active && !this.pausedForSpeech) {
      this.fatalError = false;
      this.restartAttempts = 0;
      this.noSpeechCount = 0;
      const started = this.createAndStartRecognition(this.sessionGen);
      this.callbacks?.onStateChange(started ? "listening" : "ready");
    }
  }

  speak(text: string, locale: Locale, onStart?: () => void, onEnd?: () => void): void {
    this.stopSpeaking();
    const cleaned = (text || "").replace(/[*`>#_~]/g, " ").replace(/\s+/g, " ").trim();
    if (!cleaned) {
      onEnd?.();
      return;
    }
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      this.callbacks?.onError(
        "unsupported_tts",
        locale === "ta"
          ? "இந்த உலாவியில் குரல் வாசிப்பு (TTS) ஆதரவு இல்லை."
          : "Browser text-to-speech is not supported in this browser.",
      );
      onEnd?.();
      return;
    }

    this.pauseForSpeaking();

    try {
      const utter = new SpeechSynthesisUtterance(cleaned.slice(0, 1200));
      utter.lang = getRecognitionLang(locale);
      const voices = window.speechSynthesis.getVoices();
      const targetPrefix = locale === "ta" ? "ta" : "en-in";
      const fallbackPrefix = locale === "ta" ? "ta" : "en";
      const match =
        voices.find((v) => v.lang.toLowerCase() === targetPrefix) ||
        voices.find((v) => v.lang.toLowerCase().startsWith(fallbackPrefix));
      if (match) utter.voice = match;

      let phase = 0;
      utter.onstart = () => {
        this.callbacks?.onStateChange("speaking");
        onStart?.();
        this.speakingTimer = window.setInterval(() => {
          phase += 0.35;
          const level = 0.28 + Math.abs(Math.sin(phase)) * 0.42 + Math.abs(Math.sin(phase * 1.9)) * 0.2;
          this.callbacks?.onLevelChange(Math.min(0.95, level));
        }, 70);
      };

      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        if (this.speakingTimer !== null) {
          window.clearInterval(this.speakingTimer);
          this.speakingTimer = null;
        }
        this.callbacks?.onLevelChange(0);
        onEnd?.();
      };

      utter.onend = finish;
      utter.onerror = finish;
      window.speechSynthesis.speak(utter);
    } catch {
      onEnd?.();
    }
  }

  stopSpeaking(): void {
    if (this.speakingTimer !== null) {
      window.clearInterval(this.speakingTimer);
      this.speakingTimer = null;
    }
    try {
      window.speechSynthesis?.cancel();
    } catch {
      // ignore
    }
    this.callbacks?.onLevelChange(0);
  }

  stopAll(): void {
    this.sessionGen += 1;
    this.active = false;
    this.muted = false;
    this.pausedForSpeech = false;
    this.suppressRestart = true;
    this.stopSpeaking();
    this.destroyRecognition(true);
    this.stopAudioMeter();
    this.callbacks?.onLevelChange(0);
  }
}

/**
 * Placeholder contract for future Gemini Live API (bidirectional WebSocket/WebRTC) integration.
 * Intentionally inactive — never simulates a live Gemini connection.
 */
export class GeminiLiveProviderStub implements VoiceProvider {
  readonly kind = "gemini_live" as const;
  readonly label = "Gemini Live (Not configured)";

  getCapabilities(): VoiceProviderCapabilities {
    return { microphone: false, speechRecognition: false, speechSynthesis: false };
  }
  async startListening(_locale: Locale, callbacks: VoiceProviderCallbacks): Promise<boolean> {
    callbacks.onStateChange("disconnected");
    callbacks.onError(
      "generic",
      "Gemini Live API is not configured yet. Switch to Voice practice mode to use local browser voice.",
    );
    return false;
  }
  setMuted(): void {}
  syncTranscript(): void {}
  resetTranscript(): void {}
  pauseForSpeaking(): void {}
  resumeAfterSpeaking(): void {}
  speak(): void {}
  stopSpeaking(): void {}
  stopAll(): void {}
}

/**
 * Adapted from 21st.dev Sign Up component by @jahed
 * https://21st.dev/@jahed/components/sign-up
 *
 * Wired to SafeAgent's real server-managed session authentication (Argon2 + HttpOnly cookie + CSRF).
 * Calm, video-free black/crimson/warm-white surface. Unconfigured OAuth providers remain visibly disabled.
 */
import React, { useState, useRef, useEffect, forwardRef, useImperativeHandle, useMemo, useCallback, Children } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Mail, Lock, Eye, EyeOff, ArrowRight, User, ShieldCheck, AlertCircle, Loader2, Globe } from "lucide-react";
import { AnimatePresence, motion, useInView, type Variants, type Transition } from "framer-motion";
import type { GlobalOptions as ConfettiGlobalOptions, CreateTypes as ConfettiInstance, Options as ConfettiOptions } from "canvas-confetti";
import confetti from "canvas-confetti";
import { cn } from "@/lib/utils";
import { ShinyButton } from "@/components/ui/shiny-button";
import { BRAND } from "@/lib/brand";
import type { Locale, OAuthProvidersResponse } from "@/types/api";

// --- CONFETTI WRAPPER ---
type Api = { fire: (options?: ConfettiOptions) => void };
export type ConfettiRef = Api | null;

const Confetti = forwardRef<
  ConfettiRef,
  React.ComponentPropsWithRef<"canvas"> & { options?: ConfettiOptions; globalOptions?: ConfettiGlobalOptions; manualstart?: boolean }
>((props, ref) => {
  const { options, globalOptions = { resize: true, useWorker: true }, manualstart = true, ...rest } = props;
  const instanceRef = useRef<ConfettiInstance | null>(null);
  const canvasRef = useCallback(
    (node: HTMLCanvasElement | null) => {
      if (node !== null) {
        if (instanceRef.current) return;
        instanceRef.current = confetti.create(node, { ...globalOptions, resize: true });
      } else if (instanceRef.current) {
        instanceRef.current.reset();
        instanceRef.current = null;
      }
    },
    [globalOptions],
  );
  const fire = useCallback((opts = {}) => instanceRef.current?.({ ...options, ...opts }), [options]);
  const api = useMemo(() => ({ fire }), [fire]);
  useImperativeHandle(ref, () => api, [api]);
  useEffect(() => {
    if (!manualstart) fire();
  }, [manualstart, fire]);
  return <canvas ref={canvasRef} {...rest} />;
});
Confetti.displayName = "Confetti";

// --- TEXT LOOP ---
type TextLoopProps = {
  children: React.ReactNode[];
  className?: string;
  interval?: number;
  transition?: Transition;
  variants?: Variants;
};
export function TextLoop({ children, className, interval = 2, transition = { duration: 0.3 }, variants }: TextLoopProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const items = Children.toArray(children);
  useEffect(() => {
    const timer = setInterval(() => setCurrentIndex((c) => (c + 1) % items.length), interval * 1000);
    return () => clearInterval(timer);
  }, [items.length, interval]);
  const defaultVariants: Variants = {
    initial: { y: 12, opacity: 0 },
    animate: { y: 0, opacity: 1 },
    exit: { y: -12, opacity: 0 },
  };
  return (
    <div className={cn("relative inline-block whitespace-nowrap", className)}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div key={currentIndex} initial="initial" animate="animate" exit="exit" transition={transition} variants={variants || defaultVariants}>
          {items[currentIndex]}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

// --- BLUR FADE ---
interface BlurFadeProps {
  children: React.ReactNode;
  className?: string;
  duration?: number;
  delay?: number;
  yOffset?: number;
  blur?: string;
}
function BlurFade({ children, className, duration = 0.35, delay = 0, yOffset = 6, blur = "4px" }: BlurFadeProps) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true });
  return (
    <motion.div
      ref={ref}
      initial={{ y: yOffset, opacity: 0, filter: `blur(${blur})` }}
      animate={inView ? { y: 0, opacity: 1, filter: "blur(0px)" } : { opacity: 0 }}
      transition={{ delay: 0.03 + delay, duration, ease: "easeOut" }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

// --- GLASS BUTTON ---
const glassButtonVariants = cva("relative isolate cursor-pointer rounded-full transition-all", {
  variants: {
    size: {
      default: "text-sm font-medium",
      sm: "text-xs font-medium",
      icon: "h-10 w-10",
    },
  },
  defaultVariants: { size: "default" },
});
export interface GlassButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof glassButtonVariants> {
  contentClassName?: string;
}
const GlassButton = React.forwardRef<HTMLButtonElement, GlassButtonProps>(
  ({ className, children, size, contentClassName, disabled, ...props }, ref) => (
    <button
      ref={ref}
      disabled={disabled}
      className={cn(
        glassButtonVariants({ size }),
        "inline-flex items-center justify-center rounded-full border border-[#F5F3EE]/15 bg-[#161719]/85 px-4 py-2.5 text-[#F5F3EE] backdrop-blur-md transition-colors hover:border-[#E50914]/50 hover:bg-[#1E2024] disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <span className={cn("inline-flex items-center justify-center gap-2", contentClassName)}>{children}</span>
    </button>
  ),
);
GlassButton.displayName = "GlassButton";

// --- SUBTLE BLACK + CRIMSON SVG GRADIENT BACKDROP (video-free, calm) ---
const CalmCrimsonBackdrop = () => (
  <>
    <style>{`
      @keyframes sa-float1 { 0% { transform: translate(0, 0); } 50% { transform: translate(-12px, 10px); } 100% { transform: translate(0, 0); } }
      @keyframes sa-float2 { 0% { transform: translate(0, 0); } 50% { transform: translate(12px, -10px); } 100% { transform: translate(0, 0); } }
    `}</style>
    <svg
      aria-hidden="true"
      width="100%"
      height="100%"
      viewBox="0 0 800 600"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      preserveAspectRatio="xMidYMid slice"
      className="pointer-events-none absolute inset-0 h-full w-full opacity-55"
    >
      <defs>
        <radialGradient id="sa_g1" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#E50914" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#0A0B0D" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="sa_g2" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#7A0910" stopOpacity="0.26" />
          <stop offset="100%" stopColor="#0A0B0D" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g style={{ animation: "sa-float1 22s ease-in-out infinite" }}>
        <ellipse cx="220" cy="460" rx="280" ry="200" fill="url(#sa_g1)" />
      </g>
      <g style={{ animation: "sa-float2 26s ease-in-out infinite" }}>
        <ellipse cx="620" cy="150" rx="260" ry="190" fill="url(#sa_g2)" />
      </g>
    </svg>
  </>
);

const GoogleMark = () => (
  <svg aria-hidden="true" viewBox="0 0 64 64" className="h-4 w-4 shrink-0">
    <path fill="#4285F4" d="M57.8 30.2c0-2.4-.2-4.2-.6-6.1H29.5v11h16.3c-.3 2.7-2.1 6.8-6 9.5l8.7 6.8c5.6-5.1 9.3-12.7 9.3-21.2z" />
    <path fill="#34A853" d="M29.5 59c8 0 14.7-2.6 19.5-7.2l-9.3-7.2c-2.5 1.8-5.8 3-10.2 3-7.8 0-14.4-5.1-16.8-12.3l-9.4 7.1C8 52.4 18 59 29.5 59z" />
    <path fill="#FBBC05" d="M12.7 35.3c-.6-1.8-1-3.8-1-5.8s.4-4 1-5.8l-9.2-7.1C1.1 20.3 0 24.7 0 29.5s1.1 9.2 3.1 13.2l9.6-7.4z" />
    <path fill="#EB4335" d="M29.5 11.4c5.5 0 9.2 2.4 11.4 4.4l8.3-8.1C44.1 2.9 37.5 0 29.5 0 18 0 8 6.6 3.1 16.3l9.6 7.4C15.1 16.6 21.7 11.4 29.5 11.4z" />
  </svg>
);

const FacebookMark = () => (
  <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 shrink-0 fill-[#1877F2]">
    <path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073c0 6.026 4.388 11.02 10.125 11.927v-8.437H7.078v-3.49h3.047V9.413c0-3.025 1.792-4.697 4.533-4.697 1.312 0 2.686.236 2.686.236v2.97h-1.513c-1.491 0-1.956.93-1.956 1.886v2.265h3.328l-.532 3.49h-2.796v8.437C19.612 23.093 24 18.099 24 12.073z" />
  </svg>
);

export interface AuthComponentProps {
  locale: Locale;
  onToggleLocale: (locale: Locale) => void;
  providers: OAuthProvidersResponse | null;
  onLogin: (email: string, password: string) => Promise<void>;
  onRegister: (fullName: string, email: string, password: string, locale: Locale) => Promise<void>;
}

export const AuthComponent = ({
  locale,
  onToggleLocale,
  providers,
  onLogin,
  onRegister,
}: AuthComponentProps) => {
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const confettiRef = useRef<ConfettiRef>(null);

  const isTa = locale === "ta";
  const googleEnabled = Boolean(providers?.google.enabled);
  const facebookEnabled = Boolean(providers?.facebook.enabled);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError(isTa ? "மின்னஞ்சல் மற்றும் கடவுச்சொல்லை உள்ளிடவும்." : "Please enter your email and password.");
      return;
    }
    if (authMode === "register") {
      if (!fullName.trim()) {
        setError(isTa ? "உங்கள் பெயரை உள்ளிடவும்." : "Please enter your name.");
        return;
      }
      if (password.length < 6) {
        setError(isTa ? "கடவுச்சொல் குறைந்தது 6 எழுத்துகள் இருக்க வேண்டும்." : "Password must be at least 6 characters.");
        return;
      }
    }

    setSubmitting(true);
    try {
      if (authMode === "register") {
        await onRegister(fullName.trim(), email.trim(), password, locale);
        confettiRef.current?.fire({ particleCount: 40, spread: 70, origin: { y: 0.7 } });
      } else {
        await onLogin(email.trim(), password);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : isTa ? "உள்நுழைவு தோல்வியடைந்தது." : "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen w-full flex-col bg-[#0A0B0D] text-[#F5F3EE]">
      <CalmCrimsonBackdrop />
      <Confetti ref={confettiRef} manualstart className="pointer-events-none fixed inset-0 z-50 h-full w-full" />

      {/* Header bar */}
      <header className="relative z-20 flex items-center justify-between px-5 py-4 sm:px-8">
        <div className="flex items-center gap-2.5">
          <img src={BRAND.markLogoPath} alt="SafeAgent" className="h-8 w-8 object-contain" />
          <span className="text-base font-semibold tracking-tight">{BRAND.name}</span>
          <span className="rounded-full border border-[#F5F3EE]/15 bg-[#161719] px-2.5 py-0.5 text-[11px] font-medium text-[#A4A6AD]">
            {isTa ? BRAND.modeLabelTa : BRAND.modeLabelEn}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onToggleLocale(isTa ? "en" : "ta")}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[#F5F3EE]/15 bg-[#161719]/90 px-3.5 py-1.5 text-xs font-medium text-[#F5F3EE] transition hover:border-[#E50914]/50"
          aria-label="Switch language"
        >
          <Globe className="h-3.5 w-3.5 text-[#A4A6AD]" />
          <span>{isTa ? "EN / தமிழ்" : "EN / தமிழ்"}</span>
        </button>
      </header>

      {/* Main centered calm glass auth card */}
      <main className="relative z-10 flex flex-1 items-center justify-center px-4 pb-10 pt-2">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: "easeOut" }}
          className="w-full max-w-[440px] rounded-2xl border border-[#F5F3EE]/12 bg-[#121316]/90 p-6 shadow-2xl shadow-black/60 backdrop-blur-xl sm:p-8"
        >
          <BlurFade delay={0.04} className="text-center">
            <h1 className="text-2xl font-semibold tracking-tight text-[#F5F3EE] sm:text-[28px]">
              {authMode === "login"
                ? isTa
                  ? "SafeAgent-இல் உள்நுழையவும்"
                  : "Sign in to SafeAgent"
                : isTa
                  ? "உங்கள் கணக்கை உருவாக்கவும்"
                  : "Create your account"}
            </h1>
            <p className="mt-2 text-sm text-[#A4A6AD]">
              {isTa
                ? "ஒவ்வொரு கணக்கிற்கும் தனிப்பட்ட உள்ளூர் அலுவலகப் பணியிடம் கிடைக்கும்."
                : "Each account gets its own isolated local office workspace."}
            </p>
          </BlurFade>

          {/* Mode toggle */}
          <div className="mt-6 grid grid-cols-2 rounded-xl border border-[#F5F3EE]/10 bg-[#0A0B0D]/80 p-1">
            <button
              type="button"
              onClick={() => {
                setAuthMode("login");
                setError(null);
              }}
              className={cn(
                "min-h-[40px] rounded-lg text-sm font-medium transition",
                authMode === "login"
                  ? "bg-[#E50914] text-[#F5F3EE] shadow-sm"
                  : "text-[#A4A6AD] hover:text-[#F5F3EE]",
              )}
            >
              {isTa ? "உள்நுழைவு" : "Sign in"}
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode("register");
                setError(null);
              }}
              className={cn(
                "min-h-[40px] rounded-lg text-sm font-medium transition",
                authMode === "register"
                  ? "bg-[#E50914] text-[#F5F3EE] shadow-sm"
                  : "text-[#A4A6AD] hover:text-[#F5F3EE]",
              )}
            >
              {isTa ? "பதிவு செய்" : "Register"}
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
            <AnimatePresence initial={false}>
              {authMode === "register" && (
                <motion.div
                  key="name-field"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  <label htmlFor="auth-fullname" className="mb-1.5 block text-xs font-medium text-[#A4A6AD]">
                    {isTa ? "முழுப் பெயர்" : "Full name"}
                  </label>
                  <div className="relative flex items-center rounded-xl border border-[#F5F3EE]/15 bg-[#0A0B0D]/75 transition focus-within:border-[#E50914]">
                    <User className="ml-3.5 h-4 w-4 shrink-0 text-[#A4A6AD]" aria-hidden="true" />
                    <input
                      id="auth-fullname"
                      name="fullname"
                      type="text"
                      autoComplete="name"
                      enterKeyHint="next"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder={isTa ? "உங்கள் பெயர்" : "Manikandan S"}
                      className="min-h-[46px] w-full bg-transparent px-3 text-sm text-[#F5F3EE] placeholder:text-[#A4A6AD]/60 focus:outline-none"
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div>
              <label htmlFor="auth-email" className="mb-1.5 block text-xs font-medium text-[#A4A6AD]">
                {isTa ? "மின்னஞ்சல் முகவரி" : "Email address"}
              </label>
              <div className="relative flex items-center rounded-xl border border-[#F5F3EE]/15 bg-[#0A0B0D]/75 transition focus-within:border-[#E50914]">
                <Mail className="ml-3.5 h-4 w-4 shrink-0 text-[#A4A6AD]" aria-hidden="true" />
                <input
                  id="auth-email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  spellCheck={false}
                  enterKeyHint="next"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.invalid"
                  className="min-h-[46px] w-full bg-transparent px-3 text-sm text-[#F5F3EE] placeholder:text-[#A4A6AD]/60 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="auth-password" className="mb-1.5 block text-xs font-medium text-[#A4A6AD]">
                {isTa ? "கடவுச்சொல்" : "Password"}
              </label>
              <div className="relative flex items-center rounded-xl border border-[#F5F3EE]/15 bg-[#0A0B0D]/75 transition focus-within:border-[#E50914]">
                <Lock className="ml-3.5 h-4 w-4 shrink-0 text-[#A4A6AD]" aria-hidden="true" />
                <input
                  id="auth-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={authMode === "login" ? "current-password" : "new-password"}
                  enterKeyHint="done"
                  required
                  minLength={authMode === "register" ? 6 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={authMode === "register" ? (isTa ? "குறைந்தது 6 எழுத்துகள்" : "At least 6 characters") : "••••••••"}
                  className="min-h-[46px] w-full bg-transparent px-3 text-sm text-[#F5F3EE] placeholder:text-[#A4A6AD]/60 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="mr-1.5 flex h-10 w-10 items-center justify-center rounded-lg text-[#A4A6AD] transition hover:text-[#F5F3EE]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-[#E50914]/40 bg-[#E50914]/10 px-3.5 py-2.5 text-xs text-[#FFB3B6]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#E50914]" />
                <span>{error}</span>
              </div>
            )}

            <ShinyButton
              type="submit"
              disabled={submitting}
              className="w-full"
              cornerRadius={12}
              fillColor="#E50914"
              accentColor="#ff6b72"
              accentSoftColor="#ffffff"
              compact
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{isTa ? "சரிபார்க்கிறது..." : "Signing in..."}</span>
                </>
              ) : (
                <>
                  <span>
                    {authMode === "login"
                      ? isTa
                        ? "உள்நுழையவும்"
                        : "Sign in"
                      : isTa
                        ? "கணக்கை உருவாக்கவும்"
                        : "Create account"}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </ShinyButton>
          </form>

          {/* Divider */}
          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-[#F5F3EE]/10" />
            <span className="text-[11px] font-medium uppercase tracking-wider text-[#A4A6AD]">
              {isTa ? "அல்லது" : "OR"}
            </span>
            <div className="h-px flex-1 bg-[#F5F3EE]/10" />
          </div>

          {/* OAuth buttons — visibly disabled when not configured server-side */}
          <div className="grid grid-cols-2 gap-3">
            <GlassButton
              type="button"
              disabled={!googleEnabled}
              title={
                googleEnabled
                  ? "Continue with Google (does not grant Gmail access)"
                  : isTa
                    ? "சேவையகத்தில் Google OAuth கட்டமைக்கப்படவில்லை."
                    : "Disabled: Google OAuth is not configured on this server. Does not grant Gmail access."
              }
              className="w-full min-h-[44px]"
            >
              <GoogleMark />
              <span>Google</span>
            </GlassButton>
            <GlassButton
              type="button"
              disabled={!facebookEnabled}
              title={
                facebookEnabled
                  ? "Continue with Facebook"
                  : isTa
                    ? "சேவையகத்தில் Facebook OAuth கட்டமைக்கப்படவில்லை."
                    : "Disabled: Facebook OAuth is not configured on this server."
              }
              className="w-full min-h-[44px]"
            >
              <FacebookMark />
              <span>Facebook</span>
            </GlassButton>
          </div>
          {(!googleEnabled || !facebookEnabled) && (
            <p className="mt-2.5 text-center text-[11px] leading-relaxed text-[#A4A6AD]">
              {isTa
                ? "Google மற்றும் Facebook உள்நுழைவுகள் சேவையகத்தில் கட்டமைக்கப்படாததால் முடக்கப்பட்டுள்ளன. மின்னஞ்சல்/கடவுச்சொல் உள்நுழைவு முழுமையாக இயங்குகிறது."
                : "Google and Facebook sign-in are disabled until server OAuth credentials are configured (Google sign-in never grants Gmail access). Email sign-in works independently."}
            </p>
          )}

          <div className="mt-5 flex items-center justify-center gap-2 border-t border-[#F5F3EE]/10 pt-4 text-xs text-[#A4A6AD]">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#E50914]" />
            <span>
              {isTa
                ? "உள்ளூர் அமர்வு குக்கீ • CSRF பாதுகாப்பு • Argon2"
                : "Server HttpOnly session • CSRF protection • Argon2 hashing"}
            </span>
          </div>
        </motion.div>
      </main>
    </div>
  );
};

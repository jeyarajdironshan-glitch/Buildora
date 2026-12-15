import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from "lucide-react";
import { LANGS, useT, type Lang } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import {
  WALKTHROUGH_STEPS,
  buildWalkthroughAudioUrl,
  clampStepIndex,
  computeOverallProgressPct,
  formatStepDurationSec,
  nextStepIndex,
  pickBestVoiceForLang,
  prevStepIndex,
  walkthroughSpeechLocale,
} from "@/lib/walkthrough";

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

export interface AppWalkthroughVideoProps {
  stepIndex?: number;
  onStepChange?: (nextIndex: number) => void;
  className?: string;
}

export function AppWalkthroughVideo({
  stepIndex: controlledStepIndex,
  onStepChange,
  className,
}: AppWalkthroughVideoProps) {
  const { t, lang, setLang } = useT();
  const [internalIndex, setInternalIndex] = useState(0);
  const stepIndex = controlledStepIndex !== undefined ? clampStepIndex(controlledStepIndex) : internalIndex;

  const [isPlaying, setIsPlaying] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [stepProgress, setStepProgress] = useState(0);
  const [speechActive, setSpeechActive] = useState(false);
  const [hasSpeechVoice, setHasSpeechVoice] = useState(true);

  const speechDoneRef = useRef(true);
  const timerDoneRef = useRef(false);
  const utteranceTokenRef = useRef(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const wavCacheRef = useRef<Map<string, string>>(new Map());
  const abortRef = useRef<AbortController | null>(null);

  const currentStep = WALKTHROUGH_STEPS[stepIndex] ?? WALKTHROUGH_STEPS[0];
  const captionText = t(currentStep.voiceKey);
  const overallProgressPct = useMemo(
    () => computeOverallProgressPct(stepIndex, isPlaying ? stepProgress : 0, WALKTHROUGH_STEPS.length),
    [isPlaying, stepIndex, stepProgress],
  );

  const setStep = useCallback(
    (idx: number) => {
      const clamped = clampStepIndex(idx);
      setStepProgress(0);
      if (controlledStepIndex === undefined) {
        setInternalIndex(clamped);
      }
      onStepChange?.(clamped);
    },
    [controlledStepIndex, onStepChange],
  );

  const cancelSpeech = useCallback(() => {
    utteranceTokenRef.current += 1;
    setSpeechActive(false);
    speechDoneRef.current = true;
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    if (audioRef.current) {
      try {
        audioRef.current.onplay = null;
        audioRef.current.onended = null;
        audioRef.current.onerror = null;
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      } catch {
        // ignore audio reset issues
      }
      audioRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore environments where speechSynthesis throws
      }
    }
  }, []);

  // Revoke cached audio object URLs cleanly on unmount
  useEffect(() => {
    const cache = wavCacheRef.current;
    return () => {
      cancelSpeech();
      for (const url of cache.values()) {
        try {
          URL.revokeObjectURL(url);
        } catch {
          // ignore
        }
      }
      cache.clear();
    };
  }, [cancelSpeech]);

  const finishSpokenStep = useCallback(
    (token: number) => {
      if (utteranceTokenRef.current !== token) return;
      speechDoneRef.current = true;
      setSpeechActive(false);
      if (timerDoneRef.current) {
        if (stepIndex < WALKTHROUGH_STEPS.length - 1) {
          setStep(nextStepIndex(stepIndex, WALKTHROUGH_STEPS.length, false));
        } else {
          setIsPlaying(false);
          setStepProgress(1);
        }
      }
    },
    [setStep, stepIndex],
  );

  const speakBrowserFallback = useCallback(
    (token: number) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        speechDoneRef.current = true;
        setSpeechActive(false);
        setHasSpeechVoice(false);
        return;
      }
      try {
        const synth = window.speechSynthesis;
        const voices = synth.getVoices();
        const matchedVoice = pickBestVoiceForLang(voices, lang);
        // Avoid speaking Sinhala or Tamil strings using an English OS voice
        if (!matchedVoice && lang !== "en") {
          speechDoneRef.current = true;
          setSpeechActive(false);
          setHasSpeechVoice(false);
          return;
        }
        const utterance = new SpeechSynthesisUtterance(captionText);
        utterance.lang = walkthroughSpeechLocale(lang);
        if (matchedVoice) utterance.voice = matchedVoice;
        utterance.rate = 0.96;
        utterance.pitch = 1;
        utterance.onstart = () => {
          if (utteranceTokenRef.current === token) {
            setSpeechActive(true);
            setHasSpeechVoice(true);
          }
        };
        utterance.onend = () => finishSpokenStep(token);
        utterance.onerror = () => {
          if (utteranceTokenRef.current !== token) return;
          speechDoneRef.current = true;
          setSpeechActive(false);
        };
        synth.speak(utterance);
      } catch {
        speechDoneRef.current = true;
        setSpeechActive(false);
      }
    },
    [captionText, finishSpokenStep, lang],
  );

  // Trigger Gemini TTS audio narration (with Web Speech fallback only when language voice matches)
  useEffect(() => {
    if (!isPlaying || !voiceEnabled) {
      cancelSpeech();
      return;
    }

    cancelSpeech();
    const token = utteranceTokenRef.current;
    speechDoneRef.current = false;
    setHasSpeechVoice(true);

    const cacheKey = `${lang}:${currentStep.id}`;
    const controller = new AbortController();
    abortRef.current = controller;

    const playWavObjectUrl = async (objectUrl: string) => {
      if (utteranceTokenRef.current !== token) return;
      const audio = new Audio(objectUrl);
      audioRef.current = audio;
      audio.onplay = () => {
        if (utteranceTokenRef.current === token) {
          setSpeechActive(true);
          setHasSpeechVoice(true);
        }
      };
      audio.onended = () => finishSpokenStep(token);
      audio.onerror = () => {
        if (utteranceTokenRef.current !== token) return;
        audioRef.current = null;
        speakBrowserFallback(token);
      };
      try {
        await audio.play();
      } catch {
        if (utteranceTokenRef.current !== token) return;
        audioRef.current = null;
        speakBrowserFallback(token);
      }
    };

    const existingUrl = wavCacheRef.current.get(cacheKey);
    if (existingUrl) {
      void playWavObjectUrl(existingUrl);
    } else {
      void fetch(buildWalkthroughAudioUrl(currentStep.id, lang), { signal: controller.signal })
        .then(async (res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const blob = await res.blob();
          if (blob.size <= 44) throw new Error("Empty audio");
          const url = URL.createObjectURL(blob);
          wavCacheRef.current.set(cacheKey, url);
          await playWavObjectUrl(url);
        })
        .catch((err) => {
          if (utteranceTokenRef.current !== token) return;
          if (err instanceof DOMException && err.name === "AbortError") return;
          speakBrowserFallback(token);
        });
    }

    return () => {
      cancelSpeech();
    };
  }, [cancelSpeech, currentStep.id, finishSpokenStep, isPlaying, lang, speakBrowserFallback, stepIndex, voiceEnabled]);

  // Smooth playback timer clock (guarantees steps advance reliably even without audio hardware)
  useEffect(() => {
    if (!isPlaying) {
      timerDoneRef.current = false;
      return;
    }
    timerDoneRef.current = false;
    setStepProgress(0);
    const startAt = performance.now();
    const duration = currentStep.durationMs;

    const id = window.setInterval(() => {
      const elapsed = performance.now() - startAt;
      const pct = Math.min(1, elapsed / duration);
      setStepProgress(pct);

      if (pct >= 1) {
        timerDoneRef.current = true;
        const canAdvance = speechDoneRef.current || !voiceEnabled || elapsed >= duration + 4000;
        if (canAdvance) {
          window.clearInterval(id);
          if (stepIndex < WALKTHROUGH_STEPS.length - 1) {
            setStep(nextStepIndex(stepIndex, WALKTHROUGH_STEPS.length, false));
          } else {
            setIsPlaying(false);
            setStepProgress(1);
          }
        }
      }
    }, 60);

    return () => window.clearInterval(id);
  }, [currentStep.durationMs, isPlaying, setStep, stepIndex, voiceEnabled]);

  const togglePlay = () => {
    if (!isPlaying && stepIndex === WALKTHROUGH_STEPS.length - 1 && stepProgress >= 0.99) {
      setStep(0);
    }
    setIsPlaying((prev) => !prev);
  };

  const handleRestart = () => {
    setStep(0);
    setStepProgress(0);
    setIsPlaying(true);
  };

  const handleLangSelect = (nextLang: Lang) => {
    setLang(nextLang);
  };

  return (
    <div
      className={cn(
        "overflow-hidden rounded-2xl border border-navy-foreground/15 bg-navy text-navy-foreground shadow-lift",
        className,
      )}
      data-testid="walkthrough-player"
      data-step={currentStep.code}
      data-playing={isPlaying ? "true" : "false"}
      data-lang={lang}
    >
      {/* Top Player Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-navy-foreground/12 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <span className="shrink-0 whitespace-nowrap font-mono text-xs font-semibold tabular-nums text-gold">
            {currentStep.code} / 0{WALKTHROUGH_STEPS.length}
          </span>
          <span aria-hidden="true" className="text-navy-foreground/30">
            ·
          </span>
          <p className="truncate text-sm font-semibold text-navy-foreground">{t("wt_title")}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* In-player language toggle synced with app i18n */}
          <div
            className="inline-flex items-center rounded-lg border border-navy-foreground/15 bg-navy-foreground/5 p-0.5"
            role="group"
            aria-label={t("language")}
          >
            {LANGS.map((item) => (
              <button
                key={item.code}
                type="button"
                onClick={() => handleLangSelect(item.code)}
                aria-pressed={lang === item.code}
                className={cn(
                  "rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0",
                  lang === item.code
                    ? "bg-gold text-navy shadow-sm"
                    : "text-navy-foreground/75 hover:text-navy-foreground",
                )}
              >
                {item.short}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setVoiceEnabled((v) => !v)}
            aria-pressed={voiceEnabled}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0",
              voiceEnabled
                ? "border-gold/40 bg-gold/15 text-gold hover:bg-gold/25"
                : "border-navy-foreground/15 bg-navy-foreground/5 text-navy-foreground/70 hover:text-navy-foreground",
            )}
          >
            {voiceEnabled ? <Volume2 className="size-3.5" /> : <VolumeX className="size-3.5" />}
            <span>
              {!voiceEnabled
                ? t("wt_voice_muted")
                : hasSpeechVoice
                  ? t("wt_voice_on")
                  : t("wt_voice_unavailable")}
            </span>
          </button>
        </div>
      </div>

      {/* Architectural Video Stage */}
      <div className="relative min-h-[250px] w-full overflow-hidden bg-gradient-to-br from-[#071422] via-[#0b1f33] to-[#071625] sm:min-h-[320px] lg:min-h-[330px]">
        {/* Subtle blueprint coordinate grid */}
        <svg className="pointer-events-none absolute inset-0 size-full opacity-20" aria-hidden="true">
          <defs>
            <pattern id="wt-blueprint-grid" width="32" height="32" patternUnits="userSpaceOnUse">
              <path d="M 32 0 L 0 0 0 32" fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#wt-blueprint-grid)" />
        </svg>

        {/* Animated step visual */}
        <div className="relative z-10 flex h-full flex-col justify-between gap-4 p-4 sm:gap-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-navy-foreground/75">
            <span className="font-mono uppercase tracking-[0.18em] text-gold">
              {t(currentStep.badgeKey)}
            </span>
            <span className="font-mono tabular-nums text-navy-foreground/60">
              {t("wt_step_counter", { n: currentStep.id, total: WALKTHROUGH_STEPS.length })} ·{" "}
              {formatStepDurationSec(currentStep.durationMs)}
            </span>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`${currentStep.id}-${lang}`}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.35, ease: EASE_OUT }}
              className="my-auto grid items-center gap-6 md:grid-cols-12"
            >
              <div className="min-w-0 md:col-span-5">
                <h3 className="text-xl font-extrabold leading-tight text-navy-foreground text-balance sm:text-2xl md:text-3xl">
                  {t(currentStep.titleKey)}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-navy-foreground/75">
                  {t(currentStep.descKey)}
                </p>
              </div>

              <div className="min-w-0 md:col-span-7">
                <WalkthroughScene stepId={currentStep.id} isPlaying={isPlaying} t={t} />
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {/* Dedicated Broadcast Subtitle Dock with Live Localized Captions & Equalizer */}
      <div className="border-t border-navy-foreground/10 bg-[#050f1a] px-4 py-3.5 sm:px-7">
        <div className="flex items-start gap-3">
          {/* Voice activity wave indicator */}
          <div
            aria-hidden="true"
            className="mt-1 flex h-4 shrink-0 items-end gap-0.5"
          >
            {[0.55, 0.95, 0.7, 1, 0.6].map((h, i) => (
              <motion.span
                key={i}
                animate={
                  isPlaying && voiceEnabled
                    ? { scaleY: [0.35, h, 0.45, h * 0.85, 0.35] }
                    : { scaleY: 0.35 }
                }
                transition={
                  isPlaying && voiceEnabled
                    ? {
                        duration: 0.75 + i * 0.1,
                        repeat: Infinity,
                        ease: "easeInOut",
                        delay: i * 0.08,
                      }
                    : { duration: 0.2 }
                }
                className={cn(
                  "h-3.5 w-0.5 origin-bottom rounded-full transition-colors",
                  speechActive || (isPlaying && voiceEnabled) ? "bg-gold" : "bg-navy-foreground/35",
                )}
              />
            ))}
          </div>
          <p
            className="text-sm font-medium leading-snug text-white sm:text-[15px]"
            data-testid="walkthrough-caption"
          >
            {captionText}
          </p>
        </div>
      </div>

      {/* Continuous Overall Timeline Bar */}
      <div className="h-1.5 w-full overflow-hidden bg-navy-foreground/10" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(overallProgressPct)}>
        <motion.div
          className="h-full w-full origin-left bg-gold"
          initial={false}
          animate={{ scaleX: Math.max(0, Math.min(1, overallProgressPct / 100)) }}
          transition={{ duration: 0.1, ease: "linear" }}
        />
      </div>

      {/* Single-Row Transport & 5-Step Chapter Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-navy-foreground/10 px-4 py-3 sm:gap-3 sm:px-6">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={togglePlay}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-gold px-3.5 text-xs font-bold text-navy transition-transform hover:brightness-105 active:scale-[0.98] whitespace-nowrap shrink-0 sm:px-4"
          >
            {isPlaying ? <Pause className="size-3.5 fill-current" /> : <Play className="size-3.5 fill-current" />}
            <span>{isPlaying ? t("wt_pause") : t("wt_play")}</span>
          </button>

          <button
            type="button"
            onClick={() => setStep(prevStepIndex(stepIndex, WALKTHROUGH_STEPS.length))}
            disabled={stepIndex === 0}
            aria-label={t("wt_prev_step")}
            title={t("wt_prev_step")}
            className="inline-flex h-9 items-center gap-1 rounded-lg border border-navy-foreground/15 px-2.5 text-xs font-medium text-navy-foreground/85 transition-colors hover:bg-navy-foreground/10 disabled:opacity-40 whitespace-nowrap shrink-0 sm:px-3"
          >
            <ChevronLeft className="size-3.5" />
            <span className="hidden md:inline">{t("wt_prev_step")}</span>
          </button>

          <button
            type="button"
            onClick={() => setStep(nextStepIndex(stepIndex, WALKTHROUGH_STEPS.length, false))}
            disabled={stepIndex === WALKTHROUGH_STEPS.length - 1}
            aria-label={t("wt_next_step")}
            title={t("wt_next_step")}
            className="inline-flex h-9 items-center gap-1 rounded-lg border border-navy-foreground/15 px-2.5 text-xs font-medium text-navy-foreground/85 transition-colors hover:bg-navy-foreground/10 disabled:opacity-40 whitespace-nowrap shrink-0 sm:px-3"
          >
            <span className="hidden md:inline">{t("wt_next_step")}</span>
            <ChevronRight className="size-3.5" />
          </button>

          <button
            type="button"
            onClick={handleRestart}
            aria-label={t("wt_replay")}
            title={t("wt_replay")}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-navy-foreground/15 px-2.5 text-xs font-medium text-navy-foreground/80 transition-colors hover:bg-navy-foreground/10 whitespace-nowrap shrink-0 sm:px-3"
          >
            <RotateCcw className="size-3.5" />
            <span className="hidden sm:inline">{t("wt_replay")}</span>
          </button>
        </div>

        {/* 5 Chapter Selector Buttons */}
        <div className="flex w-full items-center justify-between gap-1.5 sm:w-auto sm:justify-start" role="group" aria-label={t("wt_step_controls_label")}>
          {WALKTHROUGH_STEPS.map((step, idx) => {
            const active = idx === stepIndex;
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => setStep(idx)}
                aria-current={active ? "step" : undefined}
                aria-label={`${step.code} ${t(step.titleKey)}`}
                title={`${step.code} · ${t(step.titleKey)}`}
                className={cn(
                  "inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border px-2 text-xs font-semibold transition-colors whitespace-nowrap sm:flex-none sm:min-w-9 sm:px-2.5",
                  active
                    ? "border-gold bg-gold/15 text-gold"
                    : "border-navy-foreground/12 bg-navy-foreground/5 text-navy-foreground/70 hover:border-navy-foreground/25 hover:text-navy-foreground",
                )}
              >
                <span className="font-mono tabular-nums">{step.code}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function WalkthroughScene({
  stepId,
  isPlaying,
  t,
}: {
  stepId: number;
  isPlaying: boolean;
  t: ReturnType<typeof useT>["t"];
}) {
  if (stepId === 1) {
    return (
      <div className="rounded-xl border border-navy-foreground/15 bg-navy-foreground/[0.04] p-4 backdrop-blur-sm">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-navy-foreground/70">
          <span className="inline-flex items-center gap-1.5">
            <Compass className="size-3.5 shrink-0 text-gold" />
            <span>{t("wt_s1_dims")}</span>
          </span>
          <span>{t("wt_s1_loc")}</span>
        </div>
        <svg viewBox="0 0 320 132" className="max-h-[168px] w-full" role="img" aria-label={t("wt_s1_diagram_aria")}>
          <rect x="24" y="10" width="272" height="100" rx="4" fill="rgba(22,163,74,0.08)" stroke="rgba(212,168,83,0.7)" strokeWidth="1.5" />
          <motion.rect
            x="44"
            y="24"
            width="232"
            height="72"
            rx="3"
            fill="rgba(56,189,248,0.08)"
            stroke="#d4a853"
            strokeWidth="1.5"
            strokeDasharray="5 4"
            initial={{ pathLength: 0.4, opacity: 0.5 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: isPlaying ? 1.2 : 0.6, ease: EASE_OUT }}
          />
          <text x="160" y="57" textAnchor="middle" fill="#f8fafc" fontSize="10.5" fontWeight="700">
            {t("wt_s1_footprint")}
          </text>
          <text x="160" y="74" textAnchor="middle" fill="rgba(248,250,252,0.75)" fontSize="8.5" fontFamily="sans-serif">
            {t("wt_s1_setbacks")}
          </text>
          <rect x="24" y="116" width="272" height="12" rx="2" fill="rgba(255,255,255,0.12)" />
          <text x="160" y="125" textAnchor="middle" fill="#d4a853" fontSize="7.5" fontFamily="sans-serif">
            {t("wt_s1_road")}
          </text>
        </svg>
      </div>
    );
  }

  if (stepId === 2) {
    return (
      <div className="rounded-xl border border-navy-foreground/15 bg-navy-foreground/[0.04] p-4 backdrop-blur-sm">
        <div className="rounded-lg border border-navy-foreground/10 bg-black/25 p-3 text-xs leading-relaxed text-navy-foreground/85">
          {t("wt_s2_prompt")}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            [t("wt_s2_k1"), t("wt_s2_v1")],
            [t("wt_s2_k2"), t("wt_s2_v2")],
            [t("wt_s2_k3"), t("wt_s2_v3")],
            [t("wt_s2_k4"), t("wt_s2_v4")],
          ].map(([k, v], i) => (
            <motion.div
              key={k}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.08, duration: 0.35, ease: EASE_OUT }}
              className="rounded-lg border border-navy-foreground/10 bg-navy-foreground/[0.06] px-3 py-2"
            >
              <div className="text-[10px] tracking-wide text-navy-foreground/65">{k}</div>
              <div className="mt-0.5 text-xs font-bold tabular-nums text-gold">{v}</div>
            </motion.div>
          ))}
        </div>
      </div>
    );
  }

  if (stepId === 3) {
    const plans = [t("wt_s3_p1"), t("wt_s3_p2"), t("wt_s3_p3"), t("wt_s3_p4")];
    return (
      <div className="grid grid-cols-2 gap-2.5">
        {plans.map((name, i) => {
          const highlighted = i === 2;
          return (
            <motion.div
              key={i}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: i * 0.08, duration: 0.35, ease: EASE_OUT }}
              className={cn(
                "rounded-xl border p-3",
                highlighted
                  ? "border-gold bg-gold/10"
                  : "border-navy-foreground/12 bg-navy-foreground/[0.04]",
              )}
            >
              <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                <span className={cn("truncate", highlighted ? "text-gold" : "text-navy-foreground/90")}>{name}</span>
                <span className="shrink-0 font-mono text-navy-foreground/60">#{i + 1}</span>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-1">
                <div className="h-5 rounded-sm bg-emerald-400/25" />
                <div className="h-5 rounded-sm bg-amber-300/35" />
                <div className="h-5 rounded-sm bg-sky-400/25" />
              </div>
            </motion.div>
          );
        })}
      </div>
    );
  }

  if (stepId === 4) {
    return (
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-navy-foreground/15 bg-navy-foreground/[0.04] p-3">
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-medium text-gold">
            <Layers className="size-3.5 shrink-0" />
            <span>{t("wt_s4_sync")}</span>
          </div>
          <svg viewBox="0 0 180 96" className="w-full" role="img" aria-label={t("wt_s4_diagram_aria")}>
            <rect x="8" y="10" width="70" height="72" fill="rgba(255,255,255,0.06)" stroke="#94a3b8" strokeWidth="1.2" />
            <rect x="14" y="16" width="32" height="28" fill="rgba(212,168,83,0.28)" stroke="#d4a853" strokeWidth="1.2" />
            <rect x="48" y="16" width="24" height="58" fill="rgba(56,189,248,0.2)" stroke="#38bdf8" strokeWidth="1" />
            {/* Isometric 3D stack */}
            <motion.g
              animate={isPlaying ? { y: [0, -3, 0] } : { y: 0 }}
              transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
            >
              <polygon points="104,54 138,38 172,54 138,70" fill="rgba(212,168,83,0.35)" stroke="#d4a853" strokeWidth="1.3" />
              <polygon points="104,54 138,70 138,88 104,72" fill="rgba(255,255,255,0.1)" stroke="#e2e8f0" strokeWidth="1" />
              <polygon points="172,54 138,70 138,88 172,72" fill="rgba(255,255,255,0.16)" stroke="#e2e8f0" strokeWidth="1" />
              <polygon points="104,36 138,20 172,36 138,52" fill="rgba(22,163,74,0.25)" stroke="#4ade80" strokeWidth="1.2" />
            </motion.g>
          </svg>
        </div>

        <div className="rounded-xl border border-navy-foreground/15 bg-navy-foreground/[0.04] p-3">
          <div className="text-[11px] font-medium text-navy-foreground/75">{t("wt_s4_boq")}</div>
          <div className="mt-1 text-base font-extrabold tabular-nums text-gold">{t("wt_s4_total")}</div>
          <div className="mt-2.5 space-y-2 text-[11px]">
            {[
              [t("wt_s4_c1"), "w-3/4"],
              [t("wt_s4_c2"), "w-7/12"],
              [t("wt_s4_c3"), "w-2/5"],
            ].map(([label, widthClass], idx) => (
              <div key={idx}>
                <div className="flex justify-between text-navy-foreground/75">
                  <span>{label}</span>
                </div>
                <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-navy-foreground/10">
                  <div className={cn("h-full rounded-full bg-gold", widthClass)} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Step 5: Verified Quotations
  return (
    <div className="space-y-2">
      {[
        { name: t("wt_s5_b1"), quote: t("wt_s5_q1"), best: true },
        { name: t("wt_s5_b2"), quote: t("wt_s5_q2"), best: false },
        { name: t("wt_s5_b3"), quote: t("wt_s5_q3"), best: false },
      ].map((offer, i) => (
        <motion.div
          key={i}
          initial={{ opacity: 0, x: 10 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: i * 0.09, duration: 0.35, ease: EASE_OUT }}
          className={cn(
            "flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs",
            offer.best
              ? "border-gold/70 bg-gold/12 text-navy-foreground"
              : "border-navy-foreground/12 bg-navy-foreground/[0.04] text-navy-foreground/85",
          )}
        >
          <div className="flex min-w-0 items-center gap-2">
            <Building2 className={cn("size-4 shrink-0", offer.best ? "text-gold" : "text-navy-foreground/60")} />
            <span className="truncate font-semibold">{offer.name}</span>
          </div>
          <div className="flex shrink-0 items-center gap-2 tabular-nums">
            <span className={offer.best ? "font-bold text-gold" : ""}>{offer.quote}</span>
            <CheckCircle2 className={cn("size-3.5 shrink-0", offer.best ? "text-gold" : "text-emerald-400/80")} />
          </div>
        </motion.div>
      ))}
    </div>
  );
}

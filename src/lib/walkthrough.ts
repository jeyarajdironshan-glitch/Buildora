import type { Lang, MsgKey } from "@/lib/i18n";

export interface WalkthroughStepDef {
  id: number;
  code: string;
  durationMs: number;
  titleKey: MsgKey;
  descKey: MsgKey;
  voiceKey: MsgKey;
  badgeKey: MsgKey;
}

export interface SpeechVoiceCandidate {
  name?: string;
  lang?: string;
  localService?: boolean;
}

export const WALKTHROUGH_STEPS: readonly WalkthroughStepDef[] = [
  {
    id: 1,
    code: "01",
    durationMs: 7000,
    titleKey: "step1_t",
    descKey: "step1_d",
    voiceKey: "wt_step1_voice",
    badgeKey: "wt_step1_badge",
  },
  {
    id: 2,
    code: "02",
    durationMs: 7200,
    titleKey: "step2_t",
    descKey: "step2_d",
    voiceKey: "wt_step2_voice",
    badgeKey: "wt_step2_badge",
  },
  {
    id: 3,
    code: "03",
    durationMs: 7200,
    titleKey: "step3_t",
    descKey: "step3_d",
    voiceKey: "wt_step3_voice",
    badgeKey: "wt_step3_badge",
  },
  {
    id: 4,
    code: "04",
    durationMs: 7600,
    titleKey: "step4_t",
    descKey: "step4_d",
    voiceKey: "wt_step4_voice",
    badgeKey: "wt_step4_badge",
  },
  {
    id: 5,
    code: "05",
    durationMs: 7000,
    titleKey: "step5_t",
    descKey: "step5_d",
    voiceKey: "wt_step5_voice",
    badgeKey: "wt_step5_badge",
  },
];

const SPEECH_LOCALE_BY_LANG: Record<Lang, string> = {
  en: "en-US",
  si: "si-LK",
  ta: "ta-IN",
};

const PREFERRED_PREFIXES_BY_LANG: Record<Lang, readonly string[]> = {
  en: ["en-lk", "en-gb", "en-us", "en"],
  si: ["si-lk", "si"],
  ta: ["ta-lk", "ta-in", "ta"],
};

export function walkthroughSpeechLocale(lang: Lang): string {
  return SPEECH_LOCALE_BY_LANG[lang] ?? "en-US";
}

export function isValidWalkthroughStep(step: number): boolean {
  return Number.isInteger(step) && step >= 1 && step <= WALKTHROUGH_STEPS.length;
}

export function buildWalkthroughAudioUrl(step: number, lang: Lang): string {
  const safeStep = isValidWalkthroughStep(step) ? step : 1;
  return `/api/walkthrough-voice?step=${safeStep}&lang=${encodeURIComponent(lang)}`;
}

export function pickBestVoiceForLang<T extends SpeechVoiceCandidate>(
  voices: readonly T[],
  lang: Lang,
): T | null {
  if (!voices.length) return null;
  const preferences = PREFERRED_PREFIXES_BY_LANG[lang] ?? PREFERRED_PREFIXES_BY_LANG.en;
  for (const pref of preferences) {
    const exactOrPrefix = voices.find((v) => {
      const voiceLang = (v.lang ?? "").toLowerCase().replace(/_/g, "-");
      return voiceLang === pref || voiceLang.startsWith(`${pref}-`);
    });
    if (exactOrPrefix) return exactOrPrefix;
  }
  return null;
}

export function clampStepIndex(index: number, total: number = WALKTHROUGH_STEPS.length): number {
  if (total <= 0) return 0;
  if (!Number.isFinite(index)) return 0;
  return Math.max(0, Math.min(total - 1, Math.trunc(index)));
}

export function nextStepIndex(
  current: number,
  total: number = WALKTHROUGH_STEPS.length,
  loop = false,
): number {
  if (total <= 0) return 0;
  const clamped = clampStepIndex(current, total);
  if (clamped + 1 < total) return clamped + 1;
  return loop ? 0 : total - 1;
}

export function prevStepIndex(current: number, total: number = WALKTHROUGH_STEPS.length): number {
  if (total <= 0) return 0;
  const clamped = clampStepIndex(current, total);
  return Math.max(0, clamped - 1);
}

export function computeOverallProgressPct(
  stepIndex: number,
  stepProgress01: number,
  total: number = WALKTHROUGH_STEPS.length,
): number {
  if (total <= 0) return 0;
  const clampedIdx = clampStepIndex(stepIndex, total);
  const clampedFraction = Number.isFinite(stepProgress01)
    ? Math.max(0, Math.min(1, stepProgress01))
    : 0;
  return Math.round(((clampedIdx + clampedFraction) / total) * 1000) / 10;
}

export function formatStepDurationSec(durationMs: number): string {
  const seconds = Math.max(1, Math.round(durationMs / 1000));
  return `0:${seconds.toString().padStart(2, "0")}`;
}

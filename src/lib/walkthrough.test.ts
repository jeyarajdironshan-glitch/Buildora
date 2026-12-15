import { describe, expect, it } from "vitest";
import {
  WALKTHROUGH_STEPS,
  buildWalkthroughAudioUrl,
  clampStepIndex,
  computeOverallProgressPct,
  formatStepDurationSec,
  isValidWalkthroughStep,
  nextStepIndex,
  pickBestVoiceForLang,
  prevStepIndex,
  walkthroughSpeechLocale,
} from "./walkthrough";

describe("walkthrough step sequencing", () => {
  it("contains all 5 ordered Buildora steps with voice script keys", () => {
    expect(WALKTHROUGH_STEPS).toHaveLength(5);
    expect(WALKTHROUGH_STEPS.map((s) => s.code)).toEqual(["01", "02", "03", "04", "05"]);
    for (const s of WALKTHROUGH_STEPS) {
      expect(s.durationMs).toBeGreaterThanOrEqual(5000);
      expect(s.voiceKey).toMatch(/^wt_step\d_voice$/);
    }
  });

  it("clamps, steps forward/back, and computes cumulative progress", () => {
    expect(clampStepIndex(-2)).toBe(0);
    expect(clampStepIndex(99)).toBe(4);
    expect(clampStepIndex(NaN)).toBe(0);

    expect(nextStepIndex(0, 5, false)).toBe(1);
    expect(nextStepIndex(4, 5, false)).toBe(4);
    expect(nextStepIndex(4, 5, true)).toBe(0);
    expect(prevStepIndex(0, 5)).toBe(0);
    expect(prevStepIndex(3, 5)).toBe(2);

    expect(computeOverallProgressPct(0, 0, 5)).toBe(0);
    expect(computeOverallProgressPct(0, 0.5, 5)).toBe(10);
    expect(computeOverallProgressPct(4, 1, 5)).toBe(100);
    expect(formatStepDurationSec(7000)).toBe("0:07");
  });

  it("validates step indices and builds TTS endpoint URLs", () => {
    expect(isValidWalkthroughStep(1)).toBe(true);
    expect(isValidWalkthroughStep(5)).toBe(true);
    expect(isValidWalkthroughStep(0)).toBe(false);
    expect(isValidWalkthroughStep(6)).toBe(false);
    expect(buildWalkthroughAudioUrl(3, "ta")).toBe("/api/walkthrough-voice?step=3&lang=ta");
    expect(buildWalkthroughAudioUrl(99, "si")).toBe("/api/walkthrough-voice?step=1&lang=si");
  });
});

describe("walkthrough multilingual voice matching", () => {
  it("maps Buildora languages to BCP-47 speech locales", () => {
    expect(walkthroughSpeechLocale("en")).toBe("en-US");
    expect(walkthroughSpeechLocale("si")).toBe("si-LK");
    expect(walkthroughSpeechLocale("ta")).toBe("ta-IN");
  });

  it("picks the closest matching voice for Sinhala, Tamil, and English with safe null fallback", () => {
    const voices = [
      { name: "English US", lang: "en-US" },
      { name: "Tamil India", lang: "ta_IN" },
      { name: "Tamil Sri Lanka", lang: "ta-LK" },
      { name: "Sinhala Sri Lanka", lang: "si-LK" },
    ];
    expect(pickBestVoiceForLang(voices, "si")?.name).toBe("Sinhala Sri Lanka");
    expect(pickBestVoiceForLang(voices, "ta")?.name).toBe("Tamil Sri Lanka");
    expect(pickBestVoiceForLang(voices, "en")?.name).toBe("English US");
    expect(pickBestVoiceForLang([{ name: "French", lang: "fr-FR" }], "si")).toBeNull();
    expect(pickBestVoiceForLang([], "ta")).toBeNull();
  });
});

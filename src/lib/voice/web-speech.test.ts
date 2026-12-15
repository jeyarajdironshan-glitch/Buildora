import { describe, expect, it, vi } from "vitest";
import { isWebSpeechSupported, speechLocale, startWebSpeech, type SpeechRecognitionLike, type SpeechWin } from "./web-speech";

describe("web speech helper", () => {
  it("maps UI languages to Sri Lankan speech recognition locales", () => {
    expect(speechLocale("en")).toBe("en-LK");
    expect(speechLocale("si")).toBe("si-LK");
    expect(speechLocale("ta")).toBe("ta-LK");
    expect(speechLocale("fr")).toBe("en-LK");
  });

  it("detects Web Speech API support via standard or webkit constructor", () => {
    expect(isWebSpeechSupported(null)).toBe(false);
    expect(isWebSpeechSupported({})).toBe(false);
    const MockCtor = class {} as unknown as NonNullable<SpeechWin["SpeechRecognition"]>;
    expect(isWebSpeechSupported({ SpeechRecognition: MockCtor })).toBe(true);
    expect(isWebSpeechSupported({ webkitSpeechRecognition: MockCtor })).toBe(true);
  });

  it("accumulates final and interim transcripts and returns full text on stop", () => {
    let instance: SpeechRecognitionLike | undefined;
    class FakeRecognition implements SpeechRecognitionLike {
      continuous = false;
      interimResults = false;
      lang = "";
      onresult: SpeechRecognitionLike["onresult"] = null;
      onerror: SpeechRecognitionLike["onerror"] = null;
      onend: SpeechRecognitionLike["onend"] = null;
      start = vi.fn();
      stop = vi.fn();
      constructor() {
        instance = this;
      }
    }
    const onTranscript = vi.fn();
    const session = startWebSpeech({
      lang: "ta",
      onTranscript,
      win: { webkitSpeechRecognition: FakeRecognition },
    });

    expect(session).not.toBeNull();
    expect(instance?.continuous).toBe(true);
    expect(instance?.interimResults).toBe(true);
    expect(instance?.lang).toBe("ta-LK");
    expect(instance?.start).toHaveBeenCalledTimes(1);

    instance?.onresult?.({
      resultIndex: 0,
      results: [
        { isFinal: true, length: 1, 0: { transcript: "Two storey house" } },
        { isFinal: false, length: 1, 0: { transcript: "with 4 bedrooms" } },
      ],
    });

    expect(onTranscript).toHaveBeenCalledWith("Two storey house with 4 bedrooms", {
      isFinal: false,
      interim: "with 4 bedrooms",
    });

    expect(session?.stop()).toBe("Two storey house with 4 bedrooms");
    expect(instance?.stop).toHaveBeenCalledTimes(1);
  });
});

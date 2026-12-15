// Browser Web Speech API wrapper for live speech recognition alongside audio capture.

export interface SpeechResultAltLike {
  transcript: string;
}

export interface SpeechResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechResultAltLike;
}

export interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechResultLike>;
}

export interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

export type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

export type SpeechWin = {
  SpeechRecognition?: SpeechRecognitionCtor;
  webkitSpeechRecognition?: SpeechRecognitionCtor;
};

const LOCALE_MAP: Record<string, string> = {
  en: "en-LK",
  si: "si-LK",
  ta: "ta-LK",
};

export function speechLocale(lang: string): string {
  return LOCALE_MAP[lang] ?? "en-LK";
}

export function getSpeechRecognitionCtor(win?: SpeechWin | null): SpeechRecognitionCtor | null {
  const target = win === undefined ? (typeof window !== "undefined" ? (window as unknown as SpeechWin) : null) : win;
  if (!target) return null;
  return target.SpeechRecognition ?? target.webkitSpeechRecognition ?? null;
}

export function isWebSpeechSupported(win?: SpeechWin | null): boolean {
  return getSpeechRecognitionCtor(win) !== null;
}

export function startWebSpeech(options: {
  lang: string;
  onTranscript: (combinedText: string, meta: { isFinal: boolean; interim: string }) => void;
  onError?: (errorCode: string) => void;
  win?: SpeechWin | null;
}): { stop: () => string; abort: () => void } | null {
  const Ctor = getSpeechRecognitionCtor(options.win);
  if (!Ctor) return null;

  const recognition = new Ctor();
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.lang = speechLocale(options.lang);

  let finalText = "";
  let latestInterim = "";
  let stopped = false;

  recognition.onresult = (event) => {
    let interim = "";
    let rebuiltFinal = "";
    for (let i = 0; i < event.results.length; i++) {
      const res = event.results[i];
      const text = res?.[0]?.transcript ?? "";
      if (res?.isFinal) rebuiltFinal += (rebuiltFinal ? " " : "") + text.trim();
      else interim += (interim ? " " : "") + text.trim();
    }
    finalText = rebuiltFinal.trim();
    latestInterim = interim.trim();
    const combined = [finalText, latestInterim].filter(Boolean).join(" ").trim();
    options.onTranscript(combined, { isFinal: latestInterim.length === 0 && finalText.length > 0, interim: latestInterim });
  };

  recognition.onerror = (event) => {
    options.onError?.(event.error ?? "unknown");
  };

  recognition.onend = () => {
    stopped = true;
  };

  recognition.start();

  return {
    stop() {
      if (!stopped) {
        stopped = true;
        try {
          recognition.stop();
        } catch {
          // ignore if already stopped
        }
      }
      return [finalText, latestInterim].filter(Boolean).join(" ").trim();
    },
    abort() {
      stopped = true;
      try {
        recognition.abort?.() ?? recognition.stop();
      } catch {
        // ignore
      }
    },
  };
}

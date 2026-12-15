import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { GoogleGenAI } from "@google/genai";
import { MESSAGES, type Lang } from "@/lib/i18n";
import { WALKTHROUGH_STEPS, isValidWalkthroughStep } from "@/lib/walkthrough";

const wavCache = new Map<string, Uint8Array>();
const inFlight = new Map<string, Promise<Uint8Array>>();
const DISK_CACHE_DIR = "/tmp/buildora-tts-cache";

const STYLE_BY_LANG: Record<Lang, string> = {
  en: "Clear, warm, helpful architectural product narrator speaking natural English.",
  si: "Clear, warm, natural Sri Lankan Sinhala voice narrator guiding a homeowner step by step.",
  ta: "Clear, warm, natural Sri Lankan Tamil voice narrator speaking pure Tamil to guide a homeowner step by step.",
};

const TTS_MODELS = ["gemini-3.8-flash-lite-tts", "gemini-3.8-flash-tts"] as const;

export function getWalkthroughScript(lang: Lang, step: number): string {
  const stepDef = WALKTHROUGH_STEPS.find((s) => s.id === step) ?? WALKTHROUGH_STEPS[0];
  return MESSAGES[lang][stepDef.voiceKey] ?? MESSAGES.en[stepDef.voiceKey];
}

function diskPathFor(lang: Lang, step: number): string {
  return path.join(DISK_CACHE_DIR, `${lang}-step-${step}.wav`);
}

function ensureWavBytes(rawBytes: Buffer, mimeType?: string): Uint8Array {
  // If already a complete RIFF WAV file, return as-is
  if (rawBytes.length >= 12 && rawBytes.subarray(0, 4).toString("ascii") === "RIFF") {
    return Uint8Array.from(rawBytes);
  }
  // Wrap headerless 24kHz mono 16-bit PCM into a standard 44-byte RIFF WAV container
  const sampleRateMatch = mimeType?.match(/rate=(\d+)/);
  const sampleRate = sampleRateMatch ? Number(sampleRateMatch[1]) : 24000;
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
  const blockAlign = numChannels * (bitsPerSample / 8);
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + rawBytes.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write("data", 36);
  header.writeUInt32LE(rawBytes.length, 40);
  return Uint8Array.from(Buffer.concat([header, rawBytes]));
}

async function callGeminiTts(ai: GoogleGenAI, model: string, lang: Lang, script: string): Promise<Uint8Array> {
  const response = await ai.models.generateContent({
    model,
    contents: [
      {
        role: "user",
        parts: [
          {
            text: script,
            speechMetadata: {
              style: STYLE_BY_LANG[lang] ?? STYLE_BY_LANG.en,
            },
          },
        ],
      },
    ],
    config: {
      responseModalities: ["AUDIO"],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: "Kore" },
        },
      },
    },
  });

  const audioPart = response.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
  const base64Audio = audioPart?.inlineData?.data;
  if (!base64Audio) {
    throw new Error("TTS response did not contain audio bytes.");
  }

  const rawBytes = Buffer.from(base64Audio, "base64");
  return ensureWavBytes(rawBytes, audioPart?.inlineData?.mimeType);
}

export async function synthesizeWalkthroughVoiceWav(
  lang: Lang,
  step: number,
): Promise<Uint8Array> {
  if (!isValidWalkthroughStep(step)) {
    throw new Error("Invalid walkthrough step.");
  }
  const cacheKey = `${lang}:${step}`;
  const cached = wavCache.get(cacheKey);
  if (cached) return cached;

  const existingPromise = inFlight.get(cacheKey);
  if (existingPromise) return existingPromise;

  const task = (async () => {
    const filePath = diskPathFor(lang, step);
    try {
      const diskBytes = await readFile(filePath);
      if (diskBytes.length > 44) {
        const wav = Uint8Array.from(diskBytes);
        wavCache.set(cacheKey, wav);
        return wav;
      }
    } catch {
      // cache miss on disk
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is not configured.");
    }

    const ai = new GoogleGenAI({
      apiKey,
      apiVersion: "v1beta",
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });

    const script = getWalkthroughScript(lang, step);
    let lastError: unknown;
    for (const model of TTS_MODELS) {
      try {
        const wavBytes = await callGeminiTts(ai, model, lang, script);
        wavCache.set(cacheKey, wavBytes);
        await mkdir(DISK_CACHE_DIR, { recursive: true }).catch(() => undefined);
        await writeFile(filePath, wavBytes).catch(() => undefined);
        return wavBytes;
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);
        // Only fall back to the next TTS model on quota/rate limits
        if (!msg.includes("429") && !msg.includes("RESOURCE_EXHAUSTED")) {
          throw err;
        }
      }
    }
    throw lastError instanceof Error ? lastError : new Error("TTS synthesis unavailable.");
  })();

  inFlight.set(cacheKey, task);
  try {
    return await task;
  } finally {
    inFlight.delete(cacheKey);
  }
}

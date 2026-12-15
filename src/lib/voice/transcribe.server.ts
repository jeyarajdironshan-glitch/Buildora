import { GoogleGenAI } from "@google/genai";

// Server-only: transcribes a recorded audio clip using Gemini 3.5 Transcribe.
export const MAX_AUDIO_BYTES = 20 * 1024 * 1024;
const LANG_NAMES: Record<string, string> = {
  en: "English",
  si: "Sinhala",
  ta: "Tamil",
};

export async function transcribeAudio(file: File, lang: string): Promise<{ text: string }> {
  const geminiKey = process.env["GEMINI_API_KEY"];
  if (geminiKey) {
    const ai = new GoogleGenAI({
      apiKey: geminiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });
    const buffer = Buffer.from(await file.arrayBuffer());
    const mimeType = file.type && file.type.startsWith("audio/") ? file.type : "audio/wav";
    const hintLang = LANG_NAMES[lang] ?? "English, Sinhala, or Tamil";
    const response = await ai.models.generateContent({
      model: "gemini-3.5-transcribe",
      contents: {
        parts: [
          {
            inlineData: {
              mimeType,
              data: buffer.toString("base64"),
            },
          },
          {
            text: `Transcribe this Sri Lankan homeowner's house requirements accurately (likely spoken in ${hintLang}, or a mix of English, Sinhala, and Tamil). Return only the spoken transcript text with no extra commentary.`,
          },
        ],
      },
    });
    return { text: (response.text ?? "").trim() };
  }

  const lovableKey = process.env["LOVABLE_API_KEY"];
  if (!lovableKey) {
    throw new Error("AI is not configured.");
  }
  const form = new FormData();
  form.append("model", "openai/gpt-transcribe");
  form.append("file", file, file.name || "recording.wav");
  form.append("response_format", "json");
  form.append("prompt", "A Sri Lankan homeowner describing the house they want: floors, bedrooms, kitchen, parking, budget in lakhs or crore.");
  const res = await fetch("https://ai.gateway.lovable.dev/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: `Bearer ${lovableKey}` },
    body: form,
  });
  if (!res.ok) throw new Error(`Transcription failed (${res.status})`);
  const data = (await res.json()) as { text?: string };
  return { text: (data.text ?? "").trim() };
}

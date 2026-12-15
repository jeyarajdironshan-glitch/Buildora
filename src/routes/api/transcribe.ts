import { createFileRoute } from "@tanstack/react-router";
import { extractAuthTokenFromRequest, verifyAnyAuthToken } from "@/lib/session-token.server";

// Signed-in customers send a voice recording; returns the transcribed text JSON.
async function verifyUser(request: Request): Promise<boolean> {
  const token = extractAuthTokenFromRequest(request);
  if (!token) return false;
  const identity = await verifyAnyAuthToken(token);
  return !!identity?.userId;
}

const json = (status: number, body: Record<string, unknown>) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

export const Route = createFileRoute("/api/transcribe")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!(await verifyUser(request))) return json(401, { error: "Please sign in again." });
        const { MAX_AUDIO_BYTES, transcribeAudio } = await import("@/lib/voice/transcribe.server");
        const declared = Number(request.headers.get("content-length") ?? 0);
        if (declared > MAX_AUDIO_BYTES + 64 * 1024) return json(413, { error: "Recording is too long." });
        let form: FormData;
        try {
          form = await request.formData();
        } catch {
          return json(400, { error: "Invalid upload." });
        }
        const file = form.get("file");
        const lang = String(form.get("lang") ?? "en");
        if (!(file instanceof File) || file.size < 2048) return json(400, { error: "Recording was empty." });
        if (file.size > MAX_AUDIO_BYTES) return json(413, { error: "Recording is too long." });
        if (!file.type.startsWith("audio/")) return json(400, { error: "Unexpected file type." });
        try {
          const result = await transcribeAudio(file, lang);
          if (!result.text) return json(422, { error: "Could not hear any speech in the recording." });
          return json(200, { text: result.text });
        } catch (err) {
          console.error("transcribe failed", err);
          return json(500, { error: err instanceof Error ? err.message : "Transcription failed." });
        }
      },
    },
  },
});

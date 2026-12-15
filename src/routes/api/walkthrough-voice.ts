import { createFileRoute } from "@tanstack/react-router";
import type { Lang } from "@/lib/i18n";
import { isValidWalkthroughStep } from "@/lib/walkthrough";

function parseLangParam(raw: string | null): Lang | null {
  if (raw === "en" || raw === "si" || raw === "ta") return raw;
  return null;
}

export const Route = createFileRoute("/api/walkthrough-voice")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const lang = parseLangParam(url.searchParams.get("lang"));
        const stepNum = Number(url.searchParams.get("step"));

        if (!lang || !isValidWalkthroughStep(stepNum)) {
          return Response.json(
            { error: "Invalid lang or step parameter." },
            { status: 400, headers: { "cache-control": "no-store" } },
          );
        }

        try {
          const { synthesizeWalkthroughVoiceWav } = await import(
            "@/lib/voice/walkthrough-tts.server"
          );
          const wav = await synthesizeWalkthroughVoiceWav(lang, stepNum);
          const body = new Uint8Array(wav);
          return new Response(body.buffer, {
            status: 200,
            headers: {
              "content-type": "audio/wav",
              "content-length": String(body.byteLength),
              "cache-control": "public, max-age=86400",
            },
          });
        } catch (err) {
          const msg = err instanceof Error ? err.message : "Voice synthesis unavailable.";
          console.error("walkthrough-voice failed:", msg);
          return Response.json(
            { error: msg },
            { status: 503, headers: { "cache-control": "no-store" } },
          );
        }
      },
    },
  },
});

import type { IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";
import { GoogleGenAI, Modality, type LiveServerMessage } from "@google/genai";
import { WebSocketServer, type WebSocket } from "ws";
import { parseSessionCookie, verifyAnyAuthToken } from "@/lib/session-token.server";

let wss: WebSocketServer | null = null;

async function verifyJwt(token: string, cookieHeader?: string): Promise<boolean> {
  const candidate = token || parseSessionCookie(cookieHeader) || "";
  if (!candidate) return false;
  const identity = await verifyAnyAuthToken(candidate);
  return !!identity?.userId;
}

export function attachLiveWebSocketServer() {
  if (wss) return wss;
  wss = new WebSocketServer({ noServer: true });

  wss.on("connection", async (clientWs: WebSocket, req: IncomingMessage) => {
    const url = new URL(req.url ?? "/api/live-ws", "http://localhost");
    const token = url.searchParams.get("token") ?? "";
    const lang = url.searchParams.get("lang") ?? "en";
    const district = url.searchParams.get("district") ?? "Colombo";
    const projectName = url.searchParams.get("project") ?? "My New Home";

    if (!(await verifyJwt(token, req.headers.cookie))) {
      clientWs.send(JSON.stringify({ type: "error", message: "Please sign in to start a voice session." }));
      clientWs.close(1008, "Unauthorized");
      return;
    }

    const geminiKey = process.env["GEMINI_API_KEY"];
    if (!geminiKey) {
      clientWs.send(JSON.stringify({ type: "error", message: "Gemini API key is not configured on the server." }));
      clientWs.close(1011, "Missing API key");
      return;
    }

    const ai = new GoogleGenAI({
      apiKey: geminiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });

    const langHint = lang === "si" ? "Sinhala" : lang === "ta" ? "Tamil" : "English";
    let session: Awaited<ReturnType<typeof ai.live.connect>> | null = null;
    let closed = false;

    try {
      session = await ai.live.connect({
        model: "gemini-3.8-live",
        config: {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: "Zephyr" } },
          },
          systemInstruction: `You are Buildora's Sri Lankan residential architect voice assistant. You are speaking with a homeowner designing "${projectName}" in ${district}, Sri Lanka. Respond naturally, concisely, and warmly (preferably in ${langHint} or matching the homeowner's spoken language). Give practical advice on room layouts, tropical cross-ventilation, sunlight, municipal setbacks (3m road front, 1m sides, 1.5m rear), finishes, and budgeting in LKR (lakhs/crore).`,
        },
        callbacks: {
          onopen: () => {
            if (!closed && clientWs.readyState === clientWs.OPEN) {
              clientWs.send(JSON.stringify({ type: "ready" }));
            }
          },
          onmessage: (message: LiveServerMessage) => {
            if (closed || clientWs.readyState !== clientWs.OPEN) return;
            const content = message.serverContent;
            if (content?.inputTranscription?.text) {
              clientWs.send(JSON.stringify({ type: "inputTranscript", text: content.inputTranscription.text }));
            }
            if (content?.outputTranscription?.text) {
              clientWs.send(JSON.stringify({ type: "outputTranscript", text: content.outputTranscription.text }));
            }
            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                clientWs.send(JSON.stringify({ type: "audio", data: part.inlineData.data }));
              }
            }
            if (content?.interrupted) {
              clientWs.send(JSON.stringify({ type: "interrupted" }));
            }
            if (content?.turnComplete) {
              clientWs.send(JSON.stringify({ type: "turnComplete" }));
            }
          },
          onerror: (err) => {
            console.error("Gemini Live error:", err);
            if (!closed && clientWs.readyState === clientWs.OPEN) {
              clientWs.send(JSON.stringify({ type: "error", message: "Live voice connection encountered an error." }));
            }
          },
          onclose: () => {
            if (!closed && clientWs.readyState === clientWs.OPEN) {
              clientWs.close();
            }
          },
        },
      });
    } catch (err) {
      console.error("ai.live.connect failed:", err);
      if (clientWs.readyState === clientWs.OPEN) {
        clientWs.send(
          JSON.stringify({
            type: "error",
            message: err instanceof Error ? err.message : "Could not start live voice session.",
          }),
        );
        clientWs.close();
      }
      return;
    }

    clientWs.on("message", (raw) => {
      if (!session || closed) return;
      try {
        const msg = JSON.parse(raw.toString()) as { type?: string; audio?: string; text?: string };
        if (msg.type === "audio" && typeof msg.audio === "string" && msg.audio.length > 0) {
          session.sendRealtimeInput({
            audio: { data: msg.audio, mimeType: "audio/pcm;rate=16000" },
          });
        } else if (msg.type === "text" && typeof msg.text === "string" && msg.text.trim()) {
          session.sendRealtimeInput({ text: msg.text.trim() });
        }
      } catch {
        // Ignore malformed frame
      }
    });

    const cleanup = () => {
      if (closed) return;
      closed = true;
      try {
        session?.close();
      } catch {
        // Ignore close errors
      }
    };

    clientWs.on("close", cleanup);
    clientWs.on("error", cleanup);
  });

  return wss;
}

export function handleLiveUpgrade(req: IncomingMessage, socket: Duplex, head: Buffer): boolean {
  const rawUrl = req.url ?? "";
  if (!rawUrl.startsWith("/api/live-ws")) return false;
  const server = attachLiveWebSocketServer();
  server.handleUpgrade(req, socket, head, (ws) => {
    server.emit("connection", ws, req);
  });
  return true;
}

import { useEffect, useRef, useState } from "react";
import { AudioLines, Mic, PhoneOff, Send, Sparkles, Volume2 } from "lucide-react";
import { toast } from "sonner";
import { getAuthBearerToken } from "@/lib/client-auth";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useT } from "@/lib/i18n";

interface TranscriptTurn {
  id: string;
  role: "user" | "assistant";
  text: string;
}

function pcmFloat32ToBase64(float32: Float32Array): string {
  const int16 = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i++) {
    const clamped = Math.max(-1, Math.min(1, float32[i]));
    int16[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }
  const bytes = new Uint8Array(int16.buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64PcmToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  const int16 = new Int16Array(bytes.buffer);
  const float32 = new Float32Array(int16.length);
  for (let i = 0; i < int16.length; i++) float32[i] = int16[i] / 32768;
  return float32;
}

export function LiveArchitectDialog({
  open,
  onOpenChange,
  projectName,
  district,
  onApplyTranscript,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectName: string;
  district: string;
  onApplyTranscript?: (summaryText: string) => void;
}) {
  const { t, lang } = useT();
  const [status, setStatus] = useState<"idle" | "connecting" | "active">("idle");
  const [turns, setTurns] = useState<TranscriptTurn[]>([]);
  const [draft, setDraft] = useState("");
  const wsRef = useRef<WebSocket | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const procRef = useRef<ScriptProcessorNode | null>(null);
  const nextStartTimeRef = useRef(0);
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const statusRef = useRef(status);
  statusRef.current = status;

  const stopPlaybackQueue = () => {
    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
      } catch {
        // Ignore already stopped source
      }
    }
    activeSourcesRef.current = [];
    if (outputCtxRef.current) {
      nextStartTimeRef.current = outputCtxRef.current.currentTime;
    } else {
      nextStartTimeRef.current = 0;
    }
  };

  const cleanup = () => {
    stopPlaybackQueue();
    procRef.current?.disconnect();
    procRef.current = null;
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
    inputCtxRef.current?.close().catch(() => {});
    inputCtxRef.current = null;
    outputCtxRef.current?.close().catch(() => {});
    outputCtxRef.current = null;
    if (wsRef.current && wsRef.current.readyState <= WebSocket.OPEN) {
      wsRef.current.close();
    }
    wsRef.current = null;
    setStatus("idle");
  };

  useEffect(() => {
    if (!open) cleanup();
    return cleanup;
  }, [open]);

  const appendTurn = (role: "user" | "assistant", text: string) => {
    const clean = text.trim();
    if (!clean) return;
    setTurns((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.role === role) {
        return [...prev.slice(0, -1), { ...last, text: `${last.text} ${clean}`.trim() }];
      }
      return [...prev, { id: `${Date.now()}-${Math.random()}`, role, text: clean }];
    });
  };

  const playPcm24k = (base64Audio: string) => {
    const ctx = outputCtxRef.current;
    if (!ctx) return;
    const samples = base64PcmToFloat32(base64Audio);
    const buffer = ctx.createBuffer(1, samples.length, 24000);
    buffer.getChannelData(0).set(samples);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    const startAt = Math.max(ctx.currentTime + 0.02, nextStartTimeRef.current);
    source.start(startAt);
    nextStartTimeRef.current = startAt + buffer.duration;
    activeSourcesRef.current.push(source);
    source.onended = () => {
      activeSourcesRef.current = activeSourcesRef.current.filter((s) => s !== source);
    };
  };

  const startSession = async () => {
    if (statusRef.current !== "idle") return;
    setStatus("connecting");

    try {
      const token = await getAuthBearerToken();
      if (!token) {
        toast.error(t("voice_failed"));
        setStatus("idle");
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      const outputCtx = new AudioContext({ sampleRate: 24000 });
      inputCtxRef.current = inputCtx;
      outputCtxRef.current = outputCtx;
      nextStartTimeRef.current = outputCtx.currentTime;

      const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
      const params = new URLSearchParams({
        token,
        lang,
        district,
        project: projectName,
      });
      const ws = new WebSocket(`${proto}//${window.location.host}/api/live-ws?${params.toString()}`);
      wsRef.current = ws;

      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(String(evt.data)) as {
            type: string;
            data?: string;
            text?: string;
            message?: string;
          };
          if (msg.type === "ready") {
            setStatus("active");
            const source = inputCtx.createMediaStreamSource(stream);
            const processor = inputCtx.createScriptProcessor(4096, 1, 1);
            procRef.current = processor;
            source.connect(processor);
            processor.connect(inputCtx.destination);
            processor.onaudioprocess = (audioEvt) => {
              if (ws.readyState !== WebSocket.OPEN) return;
              const pcm = pcmFloat32ToBase64(audioEvt.inputBuffer.getChannelData(0));
              ws.send(JSON.stringify({ type: "audio", audio: pcm }));
            };
          } else if (msg.type === "audio" && msg.data) {
            playPcm24k(msg.data);
          } else if (msg.type === "inputTranscript" && msg.text) {
            appendTurn("user", msg.text);
          } else if (msg.type === "outputTranscript" && msg.text) {
            appendTurn("assistant", msg.text);
          } else if (msg.type === "interrupted") {
            stopPlaybackQueue();
          } else if (msg.type === "error") {
            toast.error(msg.message || t("voice_failed"));
            cleanup();
          }
        } catch {
          // Ignore invalid JSON message
        }
      };

      ws.onerror = () => {
        toast.error(t("voice_failed"));
        cleanup();
      };

      ws.onclose = () => {
        if (statusRef.current !== "idle") cleanup();
      };
    } catch (err) {
      const name = err instanceof DOMException ? err.name : "";
      toast.error(name === "NotAllowedError" || name === "PermissionDeniedError" ? t("voice_denied") : t("voice_unsupported"));
      cleanup();
    }
  };

  const sendTextTurn = () => {
    const clean = draft.trim();
    if (!clean || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(JSON.stringify({ type: "text", text: clean }));
    appendTurn("user", clean);
    setDraft("");
  };

  const userSummaryText = turns
    .filter((turn) => turn.role === "user")
    .map((turn) => turn.text)
    .join(" ")
    .trim();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AudioLines className="size-5 text-primary" />
            {t("live_title")}
          </DialogTitle>
          <DialogDescription>{t("live_subtitle")}</DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/40 px-3.5 py-2.5">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Volume2 className={`size-4 ${status === "active" ? "text-primary" : "text-muted-foreground"}`} />
            <span>
              {status === "active" ? t("live_active") : status === "connecting" ? t("live_connecting") : t("live_idle")}
            </span>
          </div>
          {status === "idle" ? (
            <Button size="sm" onClick={startSession}>
              <Mic className="size-4" />
              {t("live_start")}
            </Button>
          ) : (
            <Button size="sm" variant="destructive" onClick={cleanup}>
              <PhoneOff className="size-4" />
              {t("live_end")}
            </Button>
          )}
        </div>

        <div className="max-h-64 min-h-36 space-y-2.5 overflow-y-auto rounded-lg border bg-card p-3 text-sm">
          {turns.length === 0 ? (
            <p className="text-center text-xs text-muted-foreground">{t("live_subtitle")}</p>
          ) : (
            turns.map((turn) => (
              <div
                key={turn.id}
                className={`rounded-lg px-3 py-2 ${
                  turn.role === "user" ? "ml-6 bg-primary/15 text-foreground" : "mr-6 border bg-muted/50 text-foreground"
                }`}
              >
                <p className="mb-0.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                  {turn.role === "user" ? "You" : "Architect"}
                </p>
                <p className="leading-relaxed">{turn.text}</p>
              </div>
            ))
          )}
        </div>

        {status === "active" && (
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              sendTextTurn();
            }}
          >
            <Input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={t("live_type_ph")} />
            <Button type="submit" size="icon" aria-label={t("live_send_text")}>
              <Send className="size-4" />
            </Button>
          </form>
        )}

        {onApplyTranscript && userSummaryText.length >= 5 && (
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              onApplyTranscript(userSummaryText);
              onOpenChange(false);
            }}
          >
            <Sparkles className="size-4" />
            {t("live_apply_notes")}
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}

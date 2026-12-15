export type PendingGoogleKind = "customer" | "company";

export interface PendingGoogleAuth {
  kind: PendingGoogleKind;
  language?: string;
  district?: string;
  savedAt: number;
}

const STORAGE_KEY = "buildora.pending_google_auth";
const PENDING_TTL_MS = 30 * 60 * 1000;

export function buildGoogleOAuthOptions(origin: string) {
  const cleanOrigin = origin.replace(/\/+$/, "");
  return {
    redirectTo: `${cleanOrigin}/dashboard`,
    queryParams: {
      access_type: "offline",
      prompt: "select_account",
    },
    skipBrowserRedirect: true as const,
  };
}

export function isEmbeddedFrame(win?: { self?: unknown; top?: unknown }): boolean {
  const w = win ?? (typeof window !== "undefined" ? window : undefined);
  if (!w) return false;
  try {
    return w.self !== w.top;
  } catch {
    return true;
  }
}

export function savePendingGoogleAuth(
  payload: Omit<PendingGoogleAuth, "savedAt">,
  storage: Pick<Storage, "setItem"> | undefined = typeof window !== "undefined" ? window.localStorage : undefined,
  now = Date.now(),
): void {
  if (!storage) return;
  try {
    const record: PendingGoogleAuth = { ...payload, savedAt: now };
    storage.setItem(STORAGE_KEY, JSON.stringify(record));
  } catch {
    // Ignore storage quota or sandbox restrictions.
  }
}

export function readPendingGoogleAuth(
  storage: Pick<Storage, "getItem" | "removeItem"> | undefined = typeof window !== "undefined" ? window.localStorage : undefined,
  now = Date.now(),
): PendingGoogleAuth | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingGoogleAuth>;
    if (!parsed || (parsed.kind !== "customer" && parsed.kind !== "company")) return null;
    if (typeof parsed.savedAt !== "number" || now - parsed.savedAt > PENDING_TTL_MS) {
      storage.removeItem(STORAGE_KEY);
      return null;
    }
    return {
      kind: parsed.kind,
      language: typeof parsed.language === "string" ? parsed.language : undefined,
      district: typeof parsed.district === "string" && parsed.district ? parsed.district : undefined,
      savedAt: parsed.savedAt,
    };
  } catch {
    return null;
  }
}

export function clearPendingGoogleAuth(
  storage: Pick<Storage, "removeItem"> | undefined = typeof window !== "undefined" ? window.localStorage : undefined,
): void {
  if (!storage) return;
  try {
    storage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage restrictions.
  }
}

export function navigateToOAuthUrl(url: string): void {
  if (typeof window === "undefined") return;
  if (isEmbeddedFrame(window)) {
    try {
      if (window.top) {
        window.top.location.href = url;
        return;
      }
    } catch {
      // Cross-origin frame sandbox may block top navigation; fall back to current frame.
    }
  }
  window.location.assign(url);
}

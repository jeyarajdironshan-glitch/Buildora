import { onAuthStateChanged, signOut as firebaseSignOut } from "firebase/auth";
import { auth } from "@/lib/firebase";

export interface AuthUserSummary {
  uid: string;
  email: string;
  displayName: string;
  appId?: string;
  provider: "firebase" | "local";
}

export interface LocalAuthResponse {
  ok: boolean;
  isNew?: boolean;
  errorKey?: string;
  user?: {
    uid: string;
    email: string;
    displayName: string;
    appId?: string;
    roles?: string[];
  };
  token?: string;
}

let localUser: AuthUserSummary | null = null;
let localToken: string | null = null;
let hydrated = false;
let hydratePromise: Promise<void> | null = null;
let firebaseInitialized = false;
const listeners = new Set<() => void>();

function notifyListeners() {
  for (const listener of listeners) {
    try {
      listener();
    } catch {
      // Ignore subscriber error
    }
  }
}

export async function hydrateLocalSession(force = false): Promise<void> {
  if (typeof window === "undefined") {
    hydrated = true;
    return;
  }
  if (hydrated && !force) return;
  if (hydratePromise && !force) return hydratePromise;

  hydratePromise = (async () => {
    try {
      const res = await fetch("/api/auth", {
        method: "GET",
        credentials: "same-origin",
        headers: { "X-Requested-With": "fetch" },
      });
      if (res.ok) {
        const data = (await res.json()) as {
          user?: { uid: string; email: string; displayName: string; appId?: string } | null;
          token?: string | null;
        };
        if (data.user?.uid && data.token) {
          localUser = {
            uid: data.user.uid,
            email: data.user.email ?? "",
            displayName: data.user.displayName ?? "",
            appId: data.user.appId,
            provider: "local",
          };
          localToken = data.token;
        } else {
          localUser = null;
          localToken = null;
        }
      }
    } catch {
      // Ignore network hiccups during initial hydration
    } finally {
      hydrated = true;
      hydratePromise = null;
      notifyListeners();
    }
  })();

  return hydratePromise;
}

export async function ensureAuthReady(): Promise<void> {
  if (typeof window === "undefined") return;
  await Promise.all([
    auth.authStateReady().then(() => {
      firebaseInitialized = true;
    }),
    hydrateLocalSession(false),
  ]);
}

export function isAuthReady(): boolean {
  return firebaseInitialized && hydrated;
}

export function getCurrentAuthUser(): AuthUserSummary | null {
  if (auth.currentUser) {
    return {
      uid: auth.currentUser.uid,
      email: auth.currentUser.email ?? "",
      displayName: auth.currentUser.displayName ?? "",
      provider: "firebase",
    };
  }
  return localUser;
}

export function getCurrentAuthUid(): string | null {
  return auth.currentUser?.uid ?? localUser?.uid ?? null;
}

export async function getAuthBearerToken(): Promise<string | undefined> {
  if (auth.currentUser) {
    return auth.currentUser.getIdToken();
  }
  await hydrateLocalSession(false);
  return localToken ?? undefined;
}

export function setLocalAuthSession(
  user: { uid: string; email: string; displayName: string; appId?: string },
  token: string,
) {
  localUser = {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
    appId: user.appId,
    provider: "local",
  };
  localToken = token;
  hydrated = true;
  notifyListeners();
}

export async function postLocalAuth(payload: Record<string, unknown>): Promise<LocalAuthResponse> {
  const res = await fetch("/api/auth", {
    method: "POST",
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      "X-Requested-With": "fetch",
    },
    body: JSON.stringify(payload),
  });
  const body = (await res.json().catch(() => ({ ok: false, errorKey: "err_generic" }))) as LocalAuthResponse;
  if (body.ok && body.user && body.token) {
    const keepFirebaseUser =
      payload.action === "sync-firebase-oauth" && auth.currentUser?.uid === body.user.uid;
    if (auth.currentUser && !keepFirebaseUser) {
      await firebaseSignOut(auth).catch(() => {});
    }
    setLocalAuthSession(body.user, body.token);
  }
  return body;
}

export async function signOutEverywhere(): Promise<void> {
  localUser = null;
  localToken = null;
  hydrated = true;
  await Promise.allSettled([
    firebaseSignOut(auth),
    fetch("/api/auth", {
      method: "POST",
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
        "X-Requested-With": "fetch",
      },
      body: JSON.stringify({ action: "signout" }),
    }),
  ]);
  notifyListeners();
}

export function subscribeAuthState(onChange: () => void): () => void {
  listeners.add(onChange);
  const unsubFirebase = onAuthStateChanged(auth, () => {
    firebaseInitialized = true;
    onChange();
  });
  void ensureAuthReady().then(() => onChange());
  return () => {
    listeners.delete(onChange);
    unsubFirebase();
  };
}

import { createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { formatAppIdCandidate } from "./auth-credentials.ts";

const scryptAsync = promisify(scrypt);

export const SESSION_COOKIE_NAME = "buildora_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

const globalForSecret = globalThis as typeof globalThis & {
  __buildoraSessionSecret?: string;
};

function getSessionSecret(): string {
  const envSecret = process.env.AUTH_SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) return envSecret;
  if (!globalForSecret.__buildoraSessionSecret) {
    globalForSecret.__buildoraSessionSecret = randomBytes(32).toString("hex");
  }
  return globalForSecret.__buildoraSessionSecret;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const derived = (await scryptAsync(password, salt, 64)) as Buffer;
  return `scrypt:${salt}:${derived.toString("hex")}`;
}

export async function verifyPassword(password: string, storedHash: string | null | undefined): Promise<boolean> {
  if (!storedHash || !storedHash.startsWith("scrypt:")) return false;
  const parts = storedHash.split(":");
  if (parts.length !== 3) return false;
  const [, salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  try {
    const expected = Buffer.from(keyHex, "hex");
    const actual = (await scryptAsync(password, salt, expected.length)) as Buffer;
    if (expected.length !== actual.length) return false;
    return timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

export interface SessionTokenPayload {
  uid: string;
  email: string;
  name: string;
  appId: string;
  iat: number;
  exp: number;
}

function toBase64Url(input: Buffer | string): string {
  return Buffer.from(input).toString("base64url");
}

function fromBase64Url(input: string): Buffer {
  return Buffer.from(input, "base64url");
}

export function signSessionToken(claims: {
  uid: string;
  email: string;
  name: string;
  appId: string;
}): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const payload: SessionTokenPayload = {
    uid: claims.uid,
    email: claims.email,
    name: claims.name,
    appId: claims.appId,
    iat: nowSec,
    exp: nowSec + SESSION_TTL_SECONDS,
  };
  const headerPart = toBase64Url(JSON.stringify({ alg: "HS256", typ: "BLD" }));
  const payloadPart = toBase64Url(JSON.stringify(payload));
  const signingInput = `${headerPart}.${payloadPart}`;
  const sig = createHmac("sha256", getSessionSecret()).update(signingInput).digest("base64url");
  return `${signingInput}.${sig}`;
}

export function verifySessionToken(token: string): SessionTokenPayload | null {
  const parts = token.trim().split(".");
  if (parts.length !== 3) return null;
  const [headerPart, payloadPart, sigPart] = parts;
  if (!headerPart || !payloadPart || !sigPart) return null;

  const signingInput = `${headerPart}.${payloadPart}`;
  const expectedSig = createHmac("sha256", getSessionSecret()).update(signingInput).digest();
  let actualSig: Buffer;
  try {
    actualSig = fromBase64Url(sigPart);
  } catch {
    return null;
  }
  if (expectedSig.length !== actualSig.length || !timingSafeEqual(expectedSig, actualSig)) {
    return null;
  }

  try {
    const payload = JSON.parse(fromBase64Url(payloadPart).toString("utf8")) as Partial<SessionTokenPayload>;
    if (!payload.uid || typeof payload.uid !== "string" || typeof payload.exp !== "number") {
      return null;
    }
    if (Math.floor(Date.now() / 1000) >= payload.exp) {
      return null;
    }
    return {
      uid: payload.uid,
      email: typeof payload.email === "string" ? payload.email : "",
      name: typeof payload.name === "string" ? payload.name : "",
      appId: typeof payload.appId === "string" ? payload.appId : "",
      iat: typeof payload.iat === "number" ? payload.iat : 0,
      exp: payload.exp,
    };
  } catch {
    return null;
  }
}

export interface VerifiedAuthIdentity {
  userId: string;
  email: string;
  name: string;
  provider: "firebase" | "local";
  emailVerified?: boolean;
}

export async function verifyAnyAuthToken(token: string): Promise<VerifiedAuthIdentity | null> {
  const trimmed = token.trim();
  if (!trimmed) return null;

  // Fast path: verify Buildora local HS256 session tokens without calling Firebase Admin
  if (trimmed.startsWith("eyJhbGciOiJIUzI1NiIsInR5cCI6IkJMRCJ9.")) {
    const local = verifySessionToken(trimmed);
    if (!local) return null;
    return {
      userId: local.uid,
      email: local.email,
      name: local.name,
      provider: "local",
    };
  }

  try {
    const { adminAuth } = await import("./firebase-admin");
    const decoded = await adminAuth.verifyIdToken(trimmed);
    if (decoded.uid) {
      return {
        userId: decoded.uid,
        email: typeof decoded.email === "string" ? decoded.email : "",
        name: typeof decoded.name === "string" ? decoded.name : "",
        provider: "firebase",
        emailVerified: decoded.email_verified === true,
      };
    }
  } catch {
    // Fall back to local HS256 check in case header formatting varied
    const local = verifySessionToken(trimmed);
    if (local) {
      return {
        userId: local.uid,
        email: local.email,
        name: local.name,
        provider: "local",
      };
    }
  }
  return null;
}

export function generateCandidateAppId(): string {
  return formatAppIdCandidate(randomBytes(6), 6);
}

export function parseSessionCookie(cookieHeader: string | null | undefined): string | null {
  if (!cookieHeader) return null;
  const pairs = cookieHeader.split(";");
  for (const pair of pairs) {
    const eq = pair.indexOf("=");
    if (eq <= 0) continue;
    const key = pair.slice(0, eq).trim();
    if (key === SESSION_COOKIE_NAME) {
      try {
        return decodeURIComponent(pair.slice(eq + 1).trim());
      } catch {
        return pair.slice(eq + 1).trim();
      }
    }
  }
  return null;
}

export function extractAuthTokenFromRequest(request: Request): string | null {
  const authHeader = request.headers.get("authorization") ?? "";
  if (authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  const cookieToken = parseSessionCookie(request.headers.get("cookie"));
  if (cookieToken) return cookieToken;
  return null;
}

export function buildSessionSetCookieHeader(token: string): string {
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${SESSION_TTL_SECONDS}; HttpOnly; Secure; SameSite=None; Partitioned`;
}

export function buildClearSessionCookieHeader(): string {
  return `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`;
}

export function isSameOriginMutation(request: Request): boolean {
  const requestedWith = request.headers.get("x-requested-with")?.trim().toLowerCase();
  const origin = request.headers.get("origin")?.trim();
  const host = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "").split(",")[0]?.trim().toLowerCase();

  if (origin) {
    try {
      const parsed = new URL(origin);
      if (host && parsed.host.toLowerCase() === host) {
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  return requestedWith === "fetch";
}

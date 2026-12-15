const APP_ID_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const APP_ID_PREFIX = "BLD-";
const APP_ID_REGEX = /^BLD-[A-Z0-9]{4,12}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function formatAppIdCandidate(randomBytes: Uint8Array, length = 6): string {
  let code = "";
  for (let i = 0; i < length; i++) {
    const byte = randomBytes[i % randomBytes.length] ?? 0;
    code += APP_ID_ALPHABET[byte % APP_ID_ALPHABET.length];
  }
  return `${APP_ID_PREFIX}${code}`;
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function normalizeAppId(raw: string): string {
  return raw.trim().toUpperCase();
}

export function isAppIdIdentifier(raw: string): boolean {
  return APP_ID_REGEX.test(normalizeAppId(raw));
}

export function isValidEmail(raw: string): boolean {
  const clean = normalizeEmail(raw);
  return clean.length <= 254 && EMAIL_REGEX.test(clean);
}

export type LoginIdentifier =
  | { type: "appId"; value: string }
  | { type: "email"; value: string }
  | { type: "invalid"; value: string };

export function parseLoginIdentifier(raw: string): LoginIdentifier {
  const trimmed = raw.trim();
  if (!trimmed) return { type: "invalid", value: "" };
  if (isAppIdIdentifier(trimmed)) {
    return { type: "appId", value: normalizeAppId(trimmed) };
  }
  if (isValidEmail(trimmed)) {
    return { type: "email", value: normalizeEmail(trimmed) };
  }
  return { type: "invalid", value: trimmed };
}

export function isValidSriLankanOrIntlPhone(raw: string): boolean {
  const compact = raw.replace(/[\s\-().]/g, "");
  return /^\+?\d{9,15}$/.test(compact);
}

export function validatePassword(raw: string): "v_password_len" | "err_weak_password" | null {
  if (raw.length < 8 || raw.length > 128) return "v_password_len";
  const lower = raw.trim().toLowerCase();
  const weak = new Set([
    "12345678",
    "123456789",
    "1234567890",
    "password",
    "password1",
    "password123",
    "qwerty123",
    "buildora",
    "buildora123",
  ]);
  if (weak.has(lower)) return "err_weak_password";
  return null;
}

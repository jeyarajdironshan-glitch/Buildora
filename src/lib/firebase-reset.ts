import {
  confirmPasswordReset,
  sendPasswordResetEmail,
  verifyPasswordResetCode,
} from "firebase/auth";
import { auth } from "@/lib/firebase";
import { isValidEmail, normalizeEmail } from "@/lib/auth-credentials";
import type { MsgKey } from "@/lib/i18n";

export interface ResetLinkParams {
  mode: "resetPassword" | "request";
  oobCode: string;
  email: string;
}

export function extractFirebaseResetParams(search: Record<string, unknown>): ResetLinkParams {
  const rawCode = typeof search.oobCode === "string" ? search.oobCode.trim() : "";
  const rawMode = typeof search.mode === "string" ? search.mode.trim() : "";
  const rawEmail = typeof search.email === "string" ? normalizeEmail(search.email) : "";
  const isActionMode = !rawMode || rawMode === "resetPassword";
  return {
    mode: rawCode && isActionMode ? "resetPassword" : "request",
    oobCode: rawCode && isActionMode ? rawCode : "",
    email: isValidEmail(rawEmail) ? rawEmail : "",
  };
}

export function mapFirebaseAuthErrorKey(code: string): MsgKey {
  switch (code) {
    case "auth/invalid-email":
      return "err_invalid_email";
    case "auth/user-not-found":
      return "err_user_not_found";
    case "auth/too-many-requests":
      return "err_too_many_requests";
    case "auth/operation-not-allowed":
      return "err_reset_provider_disabled";
    case "auth/expired-action-code":
    case "auth/invalid-action-code":
      return "reset_invalid_link";
    case "auth/weak-password":
      return "v_password_len";
    default:
      return "err_generic";
  }
}

export function extractFirebaseErrorCode(err: unknown): string {
  if (typeof err === "object" && err !== null && "code" in err) {
    return String((err as { code: unknown }).code);
  }
  return "";
}

export async function sendFirebasePasswordReset(rawEmail: string): Promise<string> {
  const email = normalizeEmail(rawEmail);
  if (!isValidEmail(email)) {
    throw new Error("err_invalid_email");
  }

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  if (origin) {
    try {
      await sendPasswordResetEmail(auth, email, {
        url: `${origin}/reset-password`,
        handleCodeInApp: true,
      });
      return email;
    } catch (err) {
      const code = extractFirebaseErrorCode(err);
      if (code !== "auth/unauthorized-continue-uri" && code !== "auth/invalid-continue-uri") {
        throw err;
      }
    }
  }

  await sendPasswordResetEmail(auth, email);
  return email;
}

export async function verifyFirebaseResetCode(oobCode: string): Promise<string> {
  return verifyPasswordResetCode(auth, oobCode.trim());
}

export async function completeFirebasePasswordReset(oobCode: string, newPassword: string): Promise<void> {
  await confirmPasswordReset(auth, oobCode.trim(), newPassword);
}

import type { AccountKind } from "@/lib/account";
import type { MsgKey } from "@/lib/i18n";
import { extractFirebaseErrorCode } from "@/lib/firebase-reset";

export type OAuthProviderKind = "google" | "apple";
export type PlaceholderSocialKind = "facebook" | "microsoft";
export type SocialOptionId = OAuthProviderKind | PlaceholderSocialKind;

export interface SocialLoginOption {
  id: SocialOptionId;
  mode: "oauth" | "placeholder";
  labelKey: MsgKey;
  busyKey?: MsgKey;
  placeholderToastKey?: MsgKey;
}

export const SOCIAL_LOGIN_OPTIONS: readonly SocialLoginOption[] = [
  {
    id: "google",
    mode: "oauth",
    labelKey: "continue_with_google",
    busyKey: "google_connecting",
  },
  {
    id: "apple",
    mode: "oauth",
    labelKey: "continue_with_apple",
    busyKey: "apple_connecting",
  },
  {
    id: "facebook",
    mode: "placeholder",
    labelKey: "continue_with_facebook",
    placeholderToastKey: "social_placeholder_notice",
  },
  {
    id: "microsoft",
    mode: "placeholder",
    labelKey: "continue_with_microsoft",
    placeholderToastKey: "social_placeholder_notice",
  },
];

export function isLiveOAuthProvider(id: SocialOptionId): id is OAuthProviderKind {
  return id === "google" || id === "apple";
}

export function allowsSocialLogin(kind: AccountKind): boolean {
  return kind === "customer";
}

export function mapOAuthPopupError(provider: OAuthProviderKind, err: unknown): MsgKey | null {
  const code = extractFirebaseErrorCode(err);
  if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
    return null;
  }
  if (code === "auth/operation-not-allowed") {
    return provider === "apple" ? "err_apple_provider_disabled" : "err_google_provider_disabled";
  }
  if (code === "auth/account-exists-with-different-credential") {
    return "err_account_exists_different_provider";
  }
  if (code === "auth/unauthorized-domain") {
    return "err_oauth_unauthorized_domain";
  }
  if (code === "auth/popup-blocked" || code === "auth/web-storage-unsupported") {
    return "err_oauth_popup_blocked";
  }
  if (code === "auth/network-request-failed") {
    return "err_oauth_network";
  }
  return provider === "apple" ? "apple_auth_failed" : "google_auth_failed";
}

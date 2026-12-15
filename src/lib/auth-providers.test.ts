import { describe, expect, it } from "vitest";
import {
  SOCIAL_LOGIN_OPTIONS,
  allowsSocialLogin,
  isLiveOAuthProvider,
  mapOAuthPopupError,
} from "./auth-providers";

describe("OAuth provider error mapping", () => {
  it("ignores user-cancelled popup actions", () => {
    expect(mapOAuthPopupError("apple", { code: "auth/popup-closed-by-user" })).toBeNull();
    expect(mapOAuthPopupError("google", { code: "auth/cancelled-popup-request" })).toBeNull();
  });

  it("maps disabled providers cleanly for Apple and Google", () => {
    expect(mapOAuthPopupError("apple", { code: "auth/operation-not-allowed" })).toBe("err_apple_provider_disabled");
    expect(mapOAuthPopupError("google", { code: "auth/operation-not-allowed" })).toBe("err_google_provider_disabled");
  });

  it("maps credential collision, domain/popup restrictions, and generic failures", () => {
    expect(mapOAuthPopupError("apple", { code: "auth/account-exists-with-different-credential" })).toBe(
      "err_account_exists_different_provider",
    );
    expect(mapOAuthPopupError("google", { code: "auth/unauthorized-domain" })).toBe(
      "err_oauth_unauthorized_domain",
    );
    expect(mapOAuthPopupError("google", { code: "auth/popup-blocked" })).toBe("err_oauth_popup_blocked");
    expect(mapOAuthPopupError("google", { code: "auth/network-request-failed" })).toBe("err_oauth_network");
    expect(mapOAuthPopupError("apple", new Error("network"))).toBe("apple_auth_failed");
    expect(mapOAuthPopupError("google", new Error("network"))).toBe("google_auth_failed");
  });
});

describe("Social login options registry", () => {
  it("exposes live Google and Apple OAuth alongside consistent placeholder options", () => {
    expect(SOCIAL_LOGIN_OPTIONS.map((o) => o.id)).toEqual(["google", "apple", "facebook", "microsoft"]);
    expect(isLiveOAuthProvider("google")).toBe(true);
    expect(isLiveOAuthProvider("apple")).toBe(true);
    expect(isLiveOAuthProvider("facebook")).toBe(false);
    expect(isLiveOAuthProvider("microsoft")).toBe(false);

    const placeholders = SOCIAL_LOGIN_OPTIONS.filter((o) => o.mode === "placeholder");
    expect(placeholders).toHaveLength(2);
    for (const p of placeholders) {
      expect(p.placeholderToastKey).toBe("social_placeholder_notice");
    }
  });

  it("enables social login only for homeowners and requires detail registration for companies", () => {
    expect(allowsSocialLogin("customer")).toBe(true);
    expect(allowsSocialLogin("company")).toBe(false);
  });
});

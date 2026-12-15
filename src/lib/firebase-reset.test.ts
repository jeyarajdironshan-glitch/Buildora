import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase", () => ({
  auth: {},
}));

import { extractFirebaseResetParams, mapFirebaseAuthErrorKey } from "./firebase-reset";

describe("Firebase password reset helpers", () => {
  it("extracts oobCode and email when a reset link opens /reset-password", () => {
    expect(
      extractFirebaseResetParams({
        mode: "resetPassword",
        oobCode: "  abc-code-123  ",
        email: "User@Example.COM",
      }),
    ).toEqual({
      mode: "resetPassword",
      oobCode: "abc-code-123",
      email: "user@example.com",
    });
  });

  it("falls back to request mode when oobCode is missing or mode is unrelated", () => {
    expect(extractFirebaseResetParams({ email: "owner@buildora.lk" })).toEqual({
      mode: "request",
      oobCode: "",
      email: "owner@buildora.lk",
    });

    expect(extractFirebaseResetParams({ mode: "verifyEmail", oobCode: "xyz" })).toEqual({
      mode: "request",
      oobCode: "",
      email: "",
    });
  });

  it("maps Firebase Auth error codes to localized message keys", () => {
    expect(mapFirebaseAuthErrorKey("auth/invalid-email")).toBe("err_invalid_email");
    expect(mapFirebaseAuthErrorKey("auth/user-not-found")).toBe("err_user_not_found");
    expect(mapFirebaseAuthErrorKey("auth/too-many-requests")).toBe("err_too_many_requests");
    expect(mapFirebaseAuthErrorKey("auth/operation-not-allowed")).toBe("err_reset_provider_disabled");
    expect(mapFirebaseAuthErrorKey("auth/expired-action-code")).toBe("reset_invalid_link");
    expect(mapFirebaseAuthErrorKey("auth/invalid-action-code")).toBe("reset_invalid_link");
    expect(mapFirebaseAuthErrorKey("auth/unknown-error")).toBe("err_generic");
  });
});

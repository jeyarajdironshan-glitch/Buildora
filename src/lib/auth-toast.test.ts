import { describe, expect, it } from "vitest";
import { buildAuthSuccessToast } from "./auth-toast";
import { en } from "./i18n-messages";
import type { MsgKey, Vars } from "./i18n";

const t = (key: MsgKey, vars?: Vars): string => {
  let msg: string = en[key];
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      msg = msg.replace(`{${k}}`, String(v));
    }
  }
  return msg;
};

describe("auth toast helpers", () => {
  it("formats registration success with App ID when assigned", () => {
    const payload = buildAuthSuccessToast(
      { kind: "register", appId: "BLD-4821", identifier: "amara@example.com" },
      t,
    );
    expect(payload.title).toContain("BLD-4821");
    expect(payload.description).toBe("amara@example.com");
  });

  it("falls back to generic signup toast when App ID is absent", () => {
    const payload = buildAuthSuccessToast({ kind: "register", identifier: "amara@example.com" }, t);
    expect(payload.title).toBe(en.signup_success_toast);
    expect(payload.description).toBe("amara@example.com");
  });

  it("formats sign-in success with user identifier", () => {
    const payload = buildAuthSuccessToast({ kind: "signin", identifier: "BLD-4821" }, t);
    expect(payload.title).toBe(en.signin_success_toast);
    expect(payload.description).toBe("BLD-4821");
  });

  it("formats password reset request and completion messages", () => {
    const req = buildAuthSuccessToast({ kind: "reset_request", email: "user@example.com" }, t);
    expect(req.title).toBe(en.reset_sent);
    expect(req.description).toBe("user@example.com");

    const done = buildAuthSuccessToast({ kind: "reset_complete", email: "user@example.com" }, t);
    expect(done.title).toBe(en.reset_success);
    expect(done.description).toBe("user@example.com");
  });
});

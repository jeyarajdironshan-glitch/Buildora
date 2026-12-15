import { describe, expect, it } from "vitest";
import {
  buildGoogleOAuthOptions,
  clearPendingGoogleAuth,
  isEmbeddedFrame,
  readPendingGoogleAuth,
  savePendingGoogleAuth,
} from "./google-auth";

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
}

describe("google OAuth helpers", () => {
  it("builds normalized redirectTo and account-picker queryParams", () => {
    const opts = buildGoogleOAuthOptions("https://buildora.example///");
    expect(opts.redirectTo).toBe("https://buildora.example/dashboard");
    expect(opts.queryParams.prompt).toBe("select_account");
    expect(opts.skipBrowserRedirect).toBe(true);
  });

  it("saves, reads, expires, and clears pending Google signup metadata", () => {
    const storage = memoryStorage();
    savePendingGoogleAuth({ kind: "customer", language: "Tamil", district: "Colombo" }, storage, 1000);
    expect(readPendingGoogleAuth(storage, 2000)).toEqual({
      kind: "customer",
      language: "Tamil",
      district: "Colombo",
      savedAt: 1000,
    });
    // Expired after 30 minutes
    expect(readPendingGoogleAuth(storage, 1000 + 31 * 60 * 1000)).toBeNull();

    savePendingGoogleAuth({ kind: "company", language: "English" }, storage, 5000);
    clearPendingGoogleAuth(storage);
    expect(readPendingGoogleAuth(storage, 5100)).toBeNull();
  });

  it("detects embedded frame safely", () => {
    const same = {};
    expect(isEmbeddedFrame({ self: same, top: same })).toBe(false);
    expect(isEmbeddedFrame({ self: {}, top: {} })).toBe(true);
  });
});

import { describe, expect, it } from "vitest";
import {
  formatAppIdCandidate,
  isAppIdIdentifier,
  isValidEmail,
  isValidSriLankanOrIntlPhone,
  normalizeAppId,
  normalizeEmail,
  parseLoginIdentifier,
  validatePassword,
} from "./auth-credentials";

describe("auth credentials & App ID helpers", () => {
  it("formats uppercase BLD-XXXXXX App IDs from random bytes", () => {
    const appId = formatAppIdCandidate(new Uint8Array([0, 1, 2, 3, 4, 5]));
    expect(appId).toMatch(/^BLD-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$/);
    expect(isAppIdIdentifier(appId)).toBe(true);
    expect(isAppIdIdentifier(appId.toLowerCase())).toBe(true);
  });

  it("normalizes email and App ID consistently", () => {
    expect(normalizeEmail("  User.Name@Example.COM ")).toBe("user.name@example.com");
    expect(normalizeAppId("  bld-4k9m2p ")).toBe("BLD-4K9M2P");
    expect(isValidEmail("user@example.com")).toBe(true);
    expect(isValidEmail("not-an-email")).toBe(false);
  });

  it("distinguishes App ID vs Email login identifiers", () => {
    expect(parseLoginIdentifier(" bld-7x9k2m ")).toEqual({ type: "appId", value: "BLD-7X9K2M" });
    expect(parseLoginIdentifier(" Builder@Test.LK ")).toEqual({ type: "email", value: "builder@test.lk" });
    expect(parseLoginIdentifier("")).toEqual({ type: "invalid", value: "" });
    expect(parseLoginIdentifier("randomuser")).toEqual({ type: "invalid", value: "randomuser" });
  });

  it("validates phone numbers and password rules", () => {
    expect(isValidSriLankanOrIntlPhone("0771234567")).toBe(true);
    expect(isValidSriLankanOrIntlPhone("+94 77 123 4567")).toBe(true);
    expect(isValidSriLankanOrIntlPhone("12345")).toBe(false);
    expect(validatePassword("short")).toBe("v_password_len");
    expect(validatePassword("password123")).toBe("err_weak_password");
    expect(validatePassword("Build0ra!2026#Safe")).toBeNull();
  });
});

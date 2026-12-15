import { describe, expect, it } from "vitest";
import {
  buildClearSessionCookieHeader,
  buildSessionSetCookieHeader,
  hashPassword,
  parseSessionCookie,
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from "./session-token.server";

describe("server password hashing & signed session tokens", () => {
  it("hashes and verifies passwords using salted scrypt", async () => {
    const hash1 = await hashPassword("MyStrong!Pass99");
    const hash2 = await hashPassword("MyStrong!Pass99");
    expect(hash1).toMatch(/^scrypt:[0-9a-f]+:[0-9a-f]+$/);
    expect(hash1).not.toBe(hash2);
    expect(await verifyPassword("MyStrong!Pass99", hash1)).toBe(true);
    expect(await verifyPassword("WrongPassword!99", hash1)).toBe(false);
    expect(await verifyPassword("anything", null)).toBe(false);
  });

  it("signs and verifies session tokens and rejects tampered tokens", () => {
    const token = signSessionToken({
      uid: "user-123",
      email: "owner@example.lk",
      name: "Nimal Perera",
      appId: "BLD-7X9K2M",
    });

    const verified = verifySessionToken(token);
    expect(verified).not.toBeNull();
    expect(verified?.uid).toBe("user-123");
    expect(verified?.email).toBe("owner@example.lk");
    expect(verified?.appId).toBe("BLD-7X9K2M");

    const parts = token.split(".");
    const tampered = `${parts[0]}.${parts[1]}.${parts[2]?.slice(0, -2)}AA`;
    expect(verifySessionToken(tampered)).toBeNull();
  });

  it("builds secure HttpOnly SameSite=None Partitioned cookies and parses them", () => {
    const header = buildSessionSetCookieHeader("abc.def.ghi");
    expect(header).toContain(`${SESSION_COOKIE_NAME}=abc.def.ghi`);
    expect(header).toContain("HttpOnly");
    expect(header).toContain("Secure");
    expect(header).toContain("SameSite=None");
    expect(header).toContain("Partitioned");
    expect(parseSessionCookie(`foo=bar; ${SESSION_COOKIE_NAME}=abc.def.ghi; baz=1`)).toBe("abc.def.ghi");
    expect(buildClearSessionCookieHeader()).toContain("Max-Age=0");
  });
});

import { describe, expect, it } from "vitest";
import { isSupabaseConfigured } from "./supabase-config";

describe("isSupabaseConfigured", () => {
  it("returns true when VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY are set", () => {
    expect(
      isSupabaseConfigured({
        VITE_SUPABASE_URL: "https://example.supabase.co",
        VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_123",
      }),
    ).toBe(true);
  });

  it("returns true when server SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY are set", () => {
    expect(
      isSupabaseConfigured({
        SUPABASE_URL: "https://example.supabase.co",
        SUPABASE_PUBLISHABLE_KEY: "sb_publishable_123",
      }),
    ).toBe(true);
  });

  it("returns false when either URL or publishable key is missing or whitespace", () => {
    expect(isSupabaseConfigured({})).toBe(false);
    expect(isSupabaseConfigured({ VITE_SUPABASE_URL: "https://example.supabase.co", VITE_SUPABASE_PUBLISHABLE_KEY: "  " })).toBe(false);
    expect(isSupabaseConfigured({ SUPABASE_URL: "", SUPABASE_PUBLISHABLE_KEY: "sb_publishable_123" })).toBe(false);
  });
});

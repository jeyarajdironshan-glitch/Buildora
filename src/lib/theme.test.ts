import { describe, expect, it } from "vitest";
import {
  applyThemeToRoot,
  DEFAULT_THEME,
  normalizeStoredTheme,
  PALETTES,
  readStoredTheme,
  saveStoredTheme,
  shouldShowThemeSwitcher,
} from "./theme";

describe("theme mode and color palettes", () => {
  it("defaults to light mode with verdigris architectural palette", () => {
    expect(DEFAULT_THEME).toEqual({ mode: "light", palette: "verdigris" });
    expect(normalizeStoredTheme(null)).toEqual(DEFAULT_THEME);
    expect(normalizeStoredTheme("{bad json")).toEqual(DEFAULT_THEME);
  });

  it("normalizes valid stored mode and palette values and rejects unknown palettes", () => {
    expect(normalizeStoredTheme(JSON.stringify({ mode: "light", palette: "terracotta" }))).toEqual({
      mode: "light",
      palette: "terracotta",
    });
    expect(normalizeStoredTheme(JSON.stringify({ mode: "dark", palette: "unknown" }))).toEqual({
      mode: "dark",
      palette: "verdigris",
    });
  });

  it("applies dark class and data-palette attribute to document root", () => {
    let isDark = false;
    const attrs = new Map<string, string>();
    const fakeRoot = {
      classList: {
        toggle: (_tok: string, force?: boolean) => {
          isDark = Boolean(force);
        },
      },
      setAttribute: (k: string, v: string) => void attrs.set(k, v),
    };

    applyThemeToRoot(fakeRoot, "dark", "cobalt");
    expect(isDark).toBe(true);
    expect(attrs.get("data-palette")).toBe("cobalt");

    applyThemeToRoot(fakeRoot, "light", "copper");
    expect(isDark).toBe(false);
    expect(attrs.get("data-palette")).toBe("copper");
  });

  it("persists theme selection to storage and provides 4 unique palettes", () => {
    const map = new Map<string, string>();
    const storage = {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => void map.set(k, v),
    };
    saveStoredTheme({ mode: "light", palette: "terracotta" }, storage);
    expect(readStoredTheme(storage)).toEqual({ mode: "light", palette: "terracotta" });
    expect(PALETTES.map((p) => p.id)).toEqual(["verdigris", "terracotta", "cobalt", "copper"]);
  });

  it("shows theme switcher only after login and never on the home page", () => {
    expect(shouldShowThemeSwitcher({ isAuthenticated: false, pathname: "/" })).toBe(false);
    expect(shouldShowThemeSwitcher({ isAuthenticated: false, pathname: "/auth" })).toBe(false);
    expect(shouldShowThemeSwitcher({ isAuthenticated: false, pathname: "/directory" })).toBe(false);
    expect(shouldShowThemeSwitcher({ isAuthenticated: true, pathname: "/", overlay: true })).toBe(false);
    expect(shouldShowThemeSwitcher({ isAuthenticated: true, pathname: "/" })).toBe(false);
    expect(shouldShowThemeSwitcher({ isAuthenticated: true, pathname: "/dashboard" })).toBe(true);
    expect(shouldShowThemeSwitcher({ isAuthenticated: true, pathname: "/projects/123" })).toBe(true);
    expect(shouldShowThemeSwitcher({ isAuthenticated: true, pathname: "/directory" })).toBe(true);
  });
});

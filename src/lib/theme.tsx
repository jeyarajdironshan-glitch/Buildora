import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { MsgKey } from "./i18n-messages";

export type ThemeMode = "dark" | "light";
export type ThemePalette = "verdigris" | "terracotta" | "cobalt" | "copper";

export interface PaletteOption {
  id: ThemePalette;
  labelKey: MsgKey;
  primaryHex: string;
  accentHex: string;
}

export const PALETTES: readonly PaletteOption[] = [
  { id: "verdigris", labelKey: "palette_verdigris", primaryHex: "#2ca89b", accentHex: "#d4b475" },
  { id: "terracotta", labelKey: "palette_terracotta", primaryHex: "#df6e46", accentHex: "#deb972" },
  { id: "cobalt", labelKey: "palette_cobalt", primaryHex: "#5b89e6", accentHex: "#dfb564" },
  { id: "copper", labelKey: "palette_copper", primaryHex: "#d88950", accentHex: "#5ead8b" },
] as const;

const THEME_STORAGE_KEY = "buildora.theme";
const VALID_PALETTES = new Set<ThemePalette>(["verdigris", "terracotta", "cobalt", "copper"]);

export interface StoredTheme {
  mode: ThemeMode;
  palette: ThemePalette;
}

export const DEFAULT_THEME: StoredTheme = {
  mode: "dark",
  palette: "verdigris",
};

export function normalizeStoredTheme(raw: string | null): StoredTheme {
  if (!raw) return DEFAULT_THEME;
  try {
    const parsed = JSON.parse(raw) as Partial<StoredTheme>;
    const mode: ThemeMode = parsed.mode === "light" ? "light" : "dark";
    const palette: ThemePalette =
      parsed.palette && VALID_PALETTES.has(parsed.palette) ? parsed.palette : "verdigris";
    return { mode, palette };
  } catch {
    return DEFAULT_THEME;
  }
}

export function applyThemeToRoot(
  root: { classList: { toggle: (token: string, force?: boolean) => void }; setAttribute: (k: string, v: string) => void },
  mode: ThemeMode,
  palette: ThemePalette,
): void {
  root.classList.toggle("dark", mode === "dark");
  root.setAttribute("data-palette", palette);
}

export function readStoredTheme(
  storage: Pick<Storage, "getItem"> | undefined = typeof window !== "undefined" ? window.localStorage : undefined,
): StoredTheme {
  if (!storage) return DEFAULT_THEME;
  try {
    return normalizeStoredTheme(storage.getItem(THEME_STORAGE_KEY));
  } catch {
    return DEFAULT_THEME;
  }
}

export function saveStoredTheme(
  theme: StoredTheme,
  storage: Pick<Storage, "setItem"> | undefined = typeof window !== "undefined" ? window.localStorage : undefined,
): void {
  if (!storage) return;
  try {
    storage.setItem(THEME_STORAGE_KEY, JSON.stringify(theme));
  } catch {
    // Ignore storage restrictions.
  }
}

interface ThemeContextValue {
  mode: ThemeMode;
  palette: ThemePalette;
  setMode: (mode: ThemeMode) => void;
  toggleMode: () => void;
  setPalette: (palette: ThemePalette) => void;
}

const ThemeCtx = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<StoredTheme>(DEFAULT_THEME);

  useEffect(() => {
    const initial = readStoredTheme();
    setTheme(initial);
    applyThemeToRoot(document.documentElement, initial.mode, initial.palette);
  }, []);

  const update = (next: StoredTheme) => {
    setTheme(next);
    saveStoredTheme(next);
    if (typeof document !== "undefined") {
      applyThemeToRoot(document.documentElement, next.mode, next.palette);
    }
  };

  return (
    <ThemeCtx.Provider
      value={{
        mode: theme.mode,
        palette: theme.palette,
        setMode: (mode) => update({ ...theme, mode }),
        toggleMode: () => update({ ...theme, mode: theme.mode === "dark" ? "light" : "dark" }),
        setPalette: (palette) => update({ ...theme, palette }),
      }}
    >
      {children}
    </ThemeCtx.Provider>
  );
}

export function shouldShowThemeSwitcher({
  isAuthenticated,
  pathname,
  overlay,
}: {
  isAuthenticated: boolean;
  pathname: string;
  overlay?: boolean;
}): boolean {
  if (!isAuthenticated) return false;
  if (overlay) return false;
  return pathname !== "/";
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeCtx);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}

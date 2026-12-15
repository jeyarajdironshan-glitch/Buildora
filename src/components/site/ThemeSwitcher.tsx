import { Check, Moon, Palette, Sun } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { PALETTES, useTheme } from "@/lib/theme";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export function ThemeSwitcher({ overlay, className }: { overlay?: boolean; className?: string }) {
  const { mode, palette, setMode, setPalette } = useTheme();
  const { t } = useT();
  const current = PALETTES.find((p) => p.id === palette) ?? PALETTES[0];

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={t("theme_label")}
          title={t("theme_label")}
          className={cn(
            "inline-flex h-8 items-center gap-1 rounded-full border px-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer sm:gap-1.5 sm:px-2.5",
            overlay
              ? "border-navy-foreground/25 bg-navy-foreground/10 text-navy-foreground backdrop-blur hover:bg-navy-foreground/20"
              : "bg-card text-foreground hover:bg-accent",
            className,
          )}
        >
          {mode === "dark" ? <Moon className="size-3.5" aria-hidden="true" /> : <Sun className="size-3.5" aria-hidden="true" />}
          <span
            className="size-2.5 rounded-full border border-white/25"
            style={{ backgroundColor: current.primaryHex }}
            aria-hidden="true"
          />
          <Palette className="hidden size-3 opacity-70 sm:inline" aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" collisionPadding={12} className="w-[min(16rem,calc(100vw-1.5rem))] p-3">
        <div className="space-y-3">
          <div>
            <p className="mb-1.5 text-xs font-medium text-muted-foreground">{t("theme_appearance")}</p>
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
              <button
                type="button"
                aria-pressed={mode === "dark"}
                onClick={() => setMode("dark")}
                className={cn(
                  "flex items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  mode === "dark" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Moon className="size-3.5" />
                <span>{t("theme_dark")}</span>
              </button>
              <button
                type="button"
                aria-pressed={mode === "light"}
                onClick={() => setMode("light")}
                className={cn(
                  "flex items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  mode === "light" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Sun className="size-3.5" />
                <span>{t("theme_light")}</span>
              </button>
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-xs font-medium text-muted-foreground">{t("color_theme")}</p>
            <div className="grid gap-1.5">
              {PALETTES.map((p) => {
                const active = p.id === palette;
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setPalette(p.id)}
                    className={cn(
                      "flex items-center justify-between rounded-lg border px-2.5 py-2 text-left text-xs font-medium transition-colors cursor-pointer",
                      active ? "border-primary bg-primary/10 text-foreground" : "border-border bg-card/60 text-muted-foreground hover:bg-accent hover:text-foreground",
                    )}
                  >
                    <span className="flex items-center gap-2">
                      <span className="flex -space-x-1" aria-hidden="true">
                        <span className="size-3.5 rounded-full border border-background" style={{ backgroundColor: p.primaryHex }} />
                        <span className="size-3.5 rounded-full border border-background" style={{ backgroundColor: p.accentHex }} />
                      </span>
                      <span>{t(p.labelKey)}</span>
                    </span>
                    {active && <Check className="size-3.5 text-primary" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

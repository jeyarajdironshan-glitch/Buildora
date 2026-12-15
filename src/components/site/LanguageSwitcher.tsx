import { Languages } from "lucide-react";
import { LANGS, useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export function LanguageSwitcher({
  overlay,
  className,
  compactOnMobile = false,
}: {
  overlay?: boolean;
  className?: string;
  compactOnMobile?: boolean;
}) {
  const { lang, setLang, t } = useT();
  return (
    <div
      role="group"
      aria-label={t("language")}
      className={cn(
        "inline-flex shrink-0 items-center gap-0.5 rounded-full border p-0.5 text-xs whitespace-nowrap",
        overlay ? "border-navy-foreground/25 bg-navy-foreground/10 text-navy-foreground backdrop-blur" : "bg-card",
        className,
      )}
    >
      <Languages
        className={cn("mx-1 size-3.5 shrink-0 opacity-70", compactOnMobile && "hidden sm:block")}
        aria-hidden
      />
      {LANGS.map((l) => (
        <button
          key={l.code}
          type="button"
          title={l.label}
          aria-pressed={lang === l.code}
          onClick={() => setLang(l.code)}
          className={cn(
            "rounded-full font-semibold transition-colors whitespace-nowrap",
            compactOnMobile ? "px-1.5 py-1 text-[11px] sm:px-2 sm:text-xs" : "px-2 py-1",
            lang === l.code
              ? "bg-primary text-primary-foreground"
              : overlay
                ? "hover:bg-navy-foreground/15"
                : "hover:bg-accent",
          )}
        >
          {l.short}
        </button>
      ))}
    </div>
  );
}

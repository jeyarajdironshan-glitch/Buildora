import { Check } from "lucide-react";
import { resolveDesignStyle, stylesForCategory, type DesignStyleId } from "@/lib/buildora/design-styles";
import type { ProjectCategory } from "@/lib/buildora/types";
import { useT, type MsgKey } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export function DesignStyleSelector({
  value,
  onChange,
  category = "house",
  compact = false,
}: {
  value?: DesignStyleId | string | null;
  onChange: (styleId: DesignStyleId) => void;
  category?: ProjectCategory;
  compact?: boolean;
}) {
  const { t } = useT();
  const styles = stylesForCategory(category);
  const active = resolveDesignStyle(value, category).id;
  const isApartment = category === "apartment";

  return (
    <div className="grid gap-2.5">
      {!compact && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold">{t("ds_section_title")}</h3>
            <p className="text-xs text-muted-foreground">{t("ds_section_sub")}</p>
          </div>
        </div>
      )}
      <div
        className={cn(
          "grid gap-2.5",
          compact ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-2 lg:grid-cols-4",
        )}
      >
        {styles.map((style) => {
          const isSelected = active === style.id;
          return (
            <button
              key={style.id}
              type="button"
              onClick={() => onChange(style.id)}
              aria-pressed={isSelected}
              data-design-option={style.id}
              className={cn(
                "group relative flex flex-col overflow-hidden rounded-xl border bg-card text-left transition-all",
                isSelected
                  ? "border-primary ring-2 ring-primary/30 shadow-soft"
                  : "border-border hover:border-primary/50 hover:shadow-sm",
              )}
            >
              <div className={cn("relative w-full overflow-hidden bg-muted", compact ? "h-20" : isApartment ? "h-32" : "h-28")}>
                <img
                  src={style.image}
                  alt={t(style.nameKey as MsgKey)}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                {isSelected && (
                  <span className="absolute right-1.5 top-1.5 flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground shadow">
                    <Check className="size-3" />
                  </span>
                )}
              </div>
              <div className={cn("grid gap-0.5", compact ? "p-2" : "p-2.5")}>
                <div className="flex items-center justify-between gap-1">
                  <span className={cn("font-semibold leading-tight text-foreground", compact ? "text-[11px]" : "text-xs")}>
                    {t(style.nameKey as MsgKey)}
                  </span>
                </div>
                {!compact && (
                  <p className="line-clamp-2 text-[11px] leading-snug text-muted-foreground">
                    {t(style.descKey as MsgKey)}
                  </p>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

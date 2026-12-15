import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Check, Layers, Paintbrush, Sofa } from "lucide-react";
import { FINISH_TIERS } from "@/lib/buildora/cost";
import { MAX_FLOORS, MIN_FLOORS, normalizeFinishLevel, type Finishes } from "@/lib/buildora/types";
import { fmt } from "@/lib/buildora/units";
import { useT, type MsgKey } from "@/lib/i18n";

const COLOURS: [MsgKey, string, string][] = [
  ["c_ivory", "#f3efe6", "--paint-ivory"],
  ["c_white", "#ffffff", "--paint-white"],
  ["c_sage", "#aebfad", "--paint-sage"],
  ["c_mist", "#c4d5df", "--paint-mist"],
  ["c_clay", "#d9b4a3", "--paint-clay"],
  ["c_graphite", "#4c545b", "--paint-graphite"],
];

export function HouseFinishes({
  finishes: f,
  onChange,
  floors,
  onFloors,
  minFloors = MIN_FLOORS,
  maxFloors = MAX_FLOORS,
}: {
  finishes: Finishes;
  onChange: (patch: Partial<Finishes>) => void;
  floors: number;
  onFloors: (count: number) => void;
  minFloors?: number;
  maxFloors?: number;
}) {
  const { t } = useT();
  const fieldLabels = {
    wall: t("ext_paint"),
    interiorWall: t("int_paint"),
    roof: t("roof_colour"),
    floor: t("floor_colour"),
  };
  const level = normalizeFinishLevel(f.level);
  const tier = FINISH_TIERS[level];
  const floorOptions = Array.from({ length: Math.max(1, maxFloors - minFloors + 1) }, (_, i) => minFloors + i);

  return (
    <aside className="rounded-xl border bg-card p-4 shadow-soft">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-bold">
          <Paintbrush className="size-4 text-primary" /> {t("colours_materials")}
        </h3>
        <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-[11px] font-medium text-muted-foreground">
          {floors === 1 ? t("n_floor", { n: floors }) : t("n_floors", { n: floors })}
        </span>
      </div>

      <Tabs defaultValue="palette" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="palette" className="gap-1.5 text-xs">
            <Paintbrush className="size-3.5" />
            {t("fin_tab_palette")}
          </TabsTrigger>
          <TabsTrigger value="interior" className="gap-1.5 text-xs">
            <Sofa className="size-3.5" />
            {t("fin_tab_interior")}
          </TabsTrigger>
          <TabsTrigger value="structure" className="gap-1.5 text-xs">
            <Layers className="size-3.5" />
            {t("fin_tab_structure")}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="palette" className="mt-4 grid gap-3.5">
          {(["wall", "interiorWall", "roof", "floor"] as const).map((key) => {
            const value = f[key] ?? f.wall;
            const label = fieldLabels[key];
            return (
              <div key={key} className="grid gap-1.5 rounded-lg border bg-background/60 p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <Label className="text-xs font-semibold">{label}</Label>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[10px] uppercase text-muted-foreground">{value}</span>
                    <Input
                      type="color"
                      aria-label={`${t("custom_colour")}: ${label}`}
                      value={value}
                      onChange={(e) => onChange({ [key]: e.target.value })}
                      className="h-6 w-9 cursor-pointer p-0.5"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-6 gap-1.5">
                  {COLOURS.map(([nameKey, colour, token]) => {
                    const name = t(nameKey);
                    return (
                      <Button
                        key={nameKey}
                        variant="outline"
                        size="icon"
                        aria-label={`${label}: ${name}`}
                        title={`${label}: ${name}`}
                        aria-pressed={value === colour}
                        className={`h-8 w-full ${value === colour ? "ring-2 ring-primary ring-offset-1" : ""}`}
                        style={{ backgroundColor: `var(${token})` }}
                        onClick={() => onChange({ [key]: colour })}
                      >
                        {value === colour && (
                          <Check className={`size-3.5 ${nameKey === "c_graphite" ? "text-primary-foreground" : "text-foreground"}`} />
                        )}
                      </Button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          <div className="grid gap-1.5 pt-0.5">
            <Label className="text-xs font-semibold">{t("floor_material")}</Label>
            <div className="grid grid-cols-2 gap-2">
              {(["wood", "tile"] as const).map((v) => (
                <Button
                  key={v}
                  size="sm"
                  variant={(f.floorMaterial ?? "wood") === v ? "default" : "outline"}
                  onClick={() => onChange({ floorMaterial: v })}
                >
                  {v === "wood" ? t("timber") : t("tile")}
                </Button>
              ))}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="interior" className="mt-4 grid gap-3">
          <div className="grid gap-1.5">
            <Label className="text-xs font-semibold">{t("fin_ceiling")}</Label>
            <Select value={f.ceilingDesign ?? "recessed_cove"} onValueChange={(v) => onChange({ ceilingDesign: v as Finishes["ceilingDesign"] })}>
              <SelectTrigger aria-label={t("fin_ceiling")}><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="flat_gypsum">{t("ceil_flat_gypsum")}</SelectItem>
                <SelectItem value="recessed_cove">{t("ceil_recessed_cove")}</SelectItem>
                <SelectItem value="timber_slats">{t("ceil_timber_slats")}</SelectItem>
                <SelectItem value="exposed_concrete">{t("ceil_exposed_concrete")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label className="text-xs font-semibold">{t("fin_kitchen")}</Label>
            <Select value={f.kitchenCabinet ?? "modern_matte"} onValueChange={(v) => onChange({ kitchenCabinet: v as Finishes["kitchenCabinet"] })}>
              <SelectTrigger aria-label={t("fin_kitchen")}><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="modern_matte">{t("kit_modern_matte")}</SelectItem>
                <SelectItem value="teak_shaker">{t("kit_teak_shaker")}</SelectItem>
                <SelectItem value="two_tone_gloss">{t("kit_two_tone_gloss")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label className="text-xs font-semibold">{t("fin_furniture")}</Label>
            <Select value={f.furnitureStyle ?? "modern_minimalist"} onValueChange={(v) => onChange({ furnitureStyle: v as Finishes["furnitureStyle"] })}>
              <SelectTrigger aria-label={t("fin_furniture")}><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="modern_minimalist">{t("furn_modern_minimalist")}</SelectItem>
                <SelectItem value="tropical_teak">{t("furn_tropical_teak")}</SelectItem>
                <SelectItem value="contemporary_soft">{t("furn_contemporary_soft")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label className="text-xs font-semibold">{t("fin_lighting")}</Label>
            <Select value={f.lightingDesign ?? "warm_cove"} onValueChange={(v) => onChange({ lightingDesign: v as Finishes["lightingDesign"] })}>
              <SelectTrigger aria-label={t("fin_lighting")}><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="warm_cove">{t("light_warm_cove")}</SelectItem>
                <SelectItem value="daylight_led">{t("light_daylight_led")}</SelectItem>
                <SelectItem value="pendant_accent">{t("light_pendant_accent")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label className="text-xs font-semibold">{t("fin_doors_win")}</Label>
            <Select value={f.doorWindowDesign ?? "anodized_aluminum"} onValueChange={(v) => onChange({ doorWindowDesign: v as Finishes["doorWindowDesign"] })}>
              <SelectTrigger aria-label={t("fin_doors_win")}><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="anodized_aluminum">{t("dw_anodized_aluminum")}</SelectItem>
                <SelectItem value="timber_louvre">{t("dw_timber_louvre")}</SelectItem>
                <SelectItem value="upvc_double_glazed">{t("dw_upvc_double_glazed")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <label className="flex items-center justify-between rounded-lg border bg-background/60 px-3 py-2 text-sm font-medium">
            {t("furniture")}
            <Switch checked={f.furniture !== false} onCheckedChange={(v) => onChange({ furniture: v })} />
          </label>
        </TabsContent>

        <TabsContent value="structure" className="mt-4 grid gap-3.5">
          <div className="grid gap-1.5">
            <Label className="text-xs font-semibold">{t("total_floors")}</Label>
            <Select value={String(floors)} onValueChange={(v) => onFloors(Number(v))}>
              <SelectTrigger aria-label={t("total_floors")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {floorOptions.map((n) => (
                  <SelectItem key={n} value={String(n)}>
                    {n === 1 ? t("n_floor", { n }) : t("n_floors", { n })}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label className="text-xs font-semibold">{t("roof_style")}</Label>
            <Select value={f.roofType} onValueChange={(v) => onChange({ roofType: v as Finishes["roofType"] })}>
              <SelectTrigger aria-label={t("roof_style")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="pitched">{t("roof_pitched")}</SelectItem>
                <SelectItem value="flat">{t("roof_flat")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label className="text-xs font-semibold">{t("finish_level")}</Label>
            <Select value={level} onValueChange={(v) => onChange({ level: v as Finishes["level"] })}>
              <SelectTrigger aria-label={t("finish_level")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(["basic", "standard", "luxury"] as const).map((v) => (
                  <SelectItem key={v} value={v}>
                    {t(`level_${v}` as MsgKey)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="rounded-lg border bg-background/60 p-2.5 text-xs">
              <p className="font-mono font-semibold text-foreground">
                {t("tier_avg_rate", { avg: fmt(tier.avgPerSqft, 0) })}
              </p>
              <p className="mt-1 text-muted-foreground">{t(`level_${level}_desc` as MsgKey)}</p>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </aside>
  );
}
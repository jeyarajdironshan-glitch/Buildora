import { useMemo, useRef, useState } from "react";
import { Download, FileImage, Grid3x3, Layers, Printer, Sparkles, Wind } from "lucide-react";
import { toast } from "sonner";
import { FloorPlanDiagram } from "@/components/app/FloorPlanDiagram";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { generateFloorPlanDiagram } from "@/lib/ai.functions";
import {
  sanitizeAiProposedRooms,
  serializeSvgElement,
  type DiagramPreset,
  type FloorPlanDiagramAiOverlay,
} from "@/lib/buildora/diagram";
import {
  effectiveParkingFloors,
  type Finishes,
  type Land,
  type Plan,
  type ProjectCategory,
  type Requirements,
  type Room,
} from "@/lib/buildora/types";
import { useT } from "@/lib/i18n";
import { floorLabel } from "@/lib/i18n-domain";

interface FloorPlanDiagramStudioProps {
  projectName: string;
  plan: Plan;
  land: Land;
  req: Requirements;
  finishes: Finishes;
  unit?: "m" | "ft";
  onUnitChange?: (unit: "m" | "ft") => void;
  onApplyRooms?: (rooms: Room[], activeFloor: number) => void;
}

export function FloorPlanDiagramStudio({
  projectName,
  plan,
  land,
  req,
  finishes,
  unit: controlledUnit,
  onUnitChange,
  onApplyRooms,
}: FloorPlanDiagramStudioProps) {
  const { t, lang } = useT();
  const svgRef = useRef<SVGSVGElement>(null);

  const category: ProjectCategory = req.category === "apartment" ? "apartment" : "house";
  const isApartment = category === "apartment";
  const unitsPerFloor = Math.max(1, plan.unitsPerFloor ?? req.apartmentsPerFloor ?? 1);

  const [preset, setPreset] = useState<DiagramPreset>("watercolor");
  const [floor, setFloor] = useState(0);
  const [unitFilter, setUnitFilter] = useState<number | null>(null);
  const [localUnit, setLocalUnit] = useState<"m" | "ft">(controlledUnit ?? "m");
  const unit = controlledUnit ?? localUnit;
  const setUnit = (u: "m" | "ft") => {
    setLocalUnit(u);
    onUnitChange?.(u);
  };

  const [showColumnGrid, setShowColumnGrid] = useState(true);
  const [showSetbacks, setShowSetbacks] = useState(true);
  const [showDimensions, setShowDimensions] = useState(true);
  const [showFlows, setShowFlows] = useState(true);

  const [customPrompt, setCustomPrompt] = useState("");
  const [generating, setGenerating] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiOverlay, setAiOverlay] = useState<FloorPlanDiagramAiOverlay | null>(null);
  const [previewAiRooms, setPreviewAiRooms] = useState(true);

  const activeFloor = Math.min(floor, Math.max(0, plan.floors - 1));
  const parkingFloors = isApartment
    ? effectiveParkingFloors(plan.floors, plan.parkingFloors ?? req.parkingFloors)
    : 0;
  const isResidentialAptFloor = isApartment && activeFloor >= parkingFloors;
  const activeUnitFilter = isResidentialAptFloor ? unitFilter : null;

  const activeFloorRooms = useMemo(
    () =>
      plan.rooms.filter(
        (r) =>
          r.floor === activeFloor &&
          (!isResidentialAptFloor || activeUnitFilter == null || r.unit === activeUnitFilter),
      ),
    [plan.rooms, activeFloor, isResidentialAptFloor, activeUnitFilter],
  );

  const sanitizedAiRooms = useMemo(
    () =>
      aiOverlay?.proposedRooms?.length
        ? sanitizeAiProposedRooms(
            aiOverlay.proposedRooms,
            activeFloor,
            plan.footprint,
            req,
            activeUnitFilter,
          )
        : [],
    [aiOverlay, activeFloor, plan.footprint, req, activeUnitFilter],
  );

  const handleGenerateAiDiagram = async () => {
    setGenerating(true);
    setAiError(null);
    try {
      const res = await generateFloorPlanDiagram({
        data: {
          projectName,
          category,
          diagramPreset: preset,
          activeFloor,
          totalFloors: plan.floors,
          parkingFloors: isApartment ? parkingFloors : 1,
          apartmentsPerFloor: unitsPerFloor,
          unitFilter: activeUnitFilter,
          land: {
            width: land.width,
            length: land.length,
            shape: land.shape,
            orientation: land.orientation,
            roadSide: land.roadSide,
            roadWidth: land.roadWidth,
            district: land.district,
            location: land.location,
          },
          finishes: {
            level: finishes.level,
            roofType: finishes.roofType,
            style: req.style,
          },
          footprint: plan.footprint,
          rooms: activeFloorRooms.map((r) => ({
            name: r.name,
            type: r.type,
            x: r.x,
            y: r.y,
            w: r.w,
            h: r.h,
            ...(r.unit ? { unit: r.unit } : {}),
          })),
          customPrompt: customPrompt.trim() || undefined,
          lang,
        },
      });
      if (!res.ok) {
        setAiError(res.error);
        toast.error(res.error);
        return;
      }
      setAiOverlay(res.diagram);
      setPreviewAiRooms(true);
      toast.success(t("diag_ai_ready"));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t("diag_ai_error");
      setAiError(msg);
      toast.error(msg);
    } finally {
      setGenerating(false);
    }
  };

  const handleApplyAiLayout = () => {
    if (!onApplyRooms || sanitizedAiRooms.length === 0) return;
    // Keep other units intact if filtered to a single apartment unit
    let updatedFloorRooms = sanitizedAiRooms;
    if (isResidentialAptFloor && activeUnitFilter != null) {
      const otherUnits = plan.rooms.filter(
        (r) => r.floor === activeFloor && r.unit !== activeUnitFilter,
      );
      updatedFloorRooms = [...otherUnits, ...sanitizedAiRooms];
    }
    const otherFloors = plan.rooms.filter((r) => r.floor !== activeFloor);
    onApplyRooms([...otherFloors, ...updatedFloorRooms], activeFloor);
    setPreviewAiRooms(false);
    toast.success(t("diag_applied_toast"));
  };

  const fileSlug = `${projectName.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "floor-plan"}-f${activeFloor + 1}-${preset}`;

  const handleDownloadSvg = () => {
    if (!svgRef.current) return;
    const svgText = serializeSvgElement(svgRef.current);
    const blob = new Blob([svgText], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${fileSlug}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPng = async () => {
    if (!svgRef.current) return;
    const svgText = serializeSvgElement(svgRef.current);
    const svgBlob = new Blob([svgText], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(svgBlob);
    try {
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("Failed to rasterize SVG"));
        img.src = url;
      });
      const canvas = document.createElement("canvas");
      canvas.width = 2880;
      canvas.height = 1840;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const pngUrl = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = pngUrl;
      a.download = `${fileSlug}.png`;
      a.click();
    } catch {
      toast.error(t("diag_export_err"));
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  const presets: Array<{ id: DiagramPreset; label: string }> = [
    { id: "watercolor", label: t("diag_preset_watercolor") },
    { id: "blueprint", label: t("diag_preset_blueprint") },
    { id: "zones", label: t("diag_preset_zones") },
    { id: "mep", label: t("diag_preset_mep") },
  ];

  return (
    <div className="grid gap-4">
      <Card className="grid gap-4 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Layers className="size-4 text-primary" />
              <h3 className="font-bold">{t("diag_studio_title")}</h3>
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">{t("diag_studio_desc")}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => setUnit(unit === "m" ? "ft" : "m")}>
              {t("units_u", { u: unit === "ft" ? t("unit_ft") : t("unit_m") })}
            </Button>
            <Button size="sm" variant="outline" onClick={handleDownloadSvg} data-testid="diag-export-svg">
              <Download className="size-3.5" /> {t("diag_download_svg")}
            </Button>
            <Button size="sm" variant="outline" onClick={handleDownloadPng} data-testid="diag-export-png">
              <FileImage className="size-3.5" /> {t("diag_download_png")}
            </Button>
            <Button size="sm" variant="outline" className="no-print" onClick={() => window.print()}>
              <Printer className="size-3.5" /> {t("diag_print")}
            </Button>
          </div>
        </div>

        {/* Diagram Style Presets + Floor / Unit Selector */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3">
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label={t("diag_style_label")}>
            {presets.map((item) => (
              <Button
                key={item.id}
                size="sm"
                variant={preset === item.id ? "default" : "outline"}
                onClick={() => setPreset(item.id)}
                data-testid={`diag-preset-${item.id}`}
              >
                {item.label}
              </Button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {plan.floors > 6 ? (
              <select
                aria-label={t("floors")}
                value={String(activeFloor)}
                onChange={(e) => {
                  setFloor(Number(e.target.value));
                  setAiOverlay(null);
                }}
                className="h-8 rounded-md border bg-background px-2 text-xs font-medium"
              >
                {Array.from({ length: plan.floors }, (_, f) => (
                  <option key={f} value={String(f)}>
                    {floorLabel(t, f, category, parkingFloors || 1)}
                  </option>
                ))}
              </select>
            ) : (
              <div className="flex flex-wrap gap-1">
                {Array.from({ length: plan.floors }).map((_, f) => (
                  <Button
                    key={f}
                    size="sm"
                    variant={activeFloor === f ? "default" : "outline"}
                    onClick={() => {
                      setFloor(f);
                      setAiOverlay(null);
                    }}
                  >
                    {floorLabel(t, f, category, parkingFloors || 1)}
                  </Button>
                ))}
              </div>
            )}

            {isResidentialAptFloor && unitsPerFloor > 1 && (
              <div className="flex flex-wrap gap-1">
                <Button
                  size="sm"
                  variant={activeUnitFilter === null ? "default" : "outline"}
                  onClick={() => {
                    setUnitFilter(null);
                    setAiOverlay(null);
                  }}
                >
                  {t("view_full_floor")}
                </Button>
                {Array.from({ length: unitsPerFloor }, (_, ui) => (
                  <Button
                    key={ui + 1}
                    size="sm"
                    variant={activeUnitFilter === ui + 1 ? "default" : "outline"}
                    onClick={() => {
                      setUnitFilter(ui + 1);
                      setAiOverlay(null);
                    }}
                  >
                    {t("view_unit_n", { n: ui + 1 })}
                  </Button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Layer Toggles & Gemini AI Architectural Diagram Synthesizer */}
        <div className="grid gap-3 border-t pt-3 md:grid-cols-[auto_1fr]">
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <label className="flex items-center gap-1.5 font-medium">
              <Grid3x3 className="size-3.5 text-muted-foreground" />
              <span>{t("diag_layer_grid")}</span>
              <Switch checked={showColumnGrid} onCheckedChange={setShowColumnGrid} />
            </label>
            <label className="flex items-center gap-1.5 font-medium">
              <span>{t("diag_layer_setbacks")}</span>
              <Switch checked={showSetbacks} onCheckedChange={setShowSetbacks} />
            </label>
            <label className="flex items-center gap-1.5 font-medium">
              <span>{t("diag_layer_dims")}</span>
              <Switch checked={showDimensions} onCheckedChange={setShowDimensions} />
            </label>
            <label className="flex items-center gap-1.5 font-medium">
              <Wind className="size-3.5 text-muted-foreground" />
              <span>{t("diag_layer_flows")}</span>
              <Switch checked={showFlows} onCheckedChange={setShowFlows} />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2 md:justify-end">
            <Input
              value={customPrompt}
              onChange={(e) => setCustomPrompt(e.target.value)}
              placeholder={t("diag_ai_prompt_ph")}
              className="h-8 max-w-sm text-xs"
            />
            <Button
              size="sm"
              onClick={handleGenerateAiDiagram}
              disabled={generating}
              data-testid="diag-generate-ai-btn"
            >
              <Sparkles className="size-3.5" />
              {generating ? t("diag_ai_generating") : t("diag_ai_btn")}
            </Button>
          </div>
        </div>

        {aiError && (
          <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {aiError}
          </div>
        )}

        {aiOverlay && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-xs">
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-foreground">{aiOverlay.diagramTitle}</p>
              <p className="mt-0.5 text-muted-foreground">{aiOverlay.conceptSummary}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {sanitizedAiRooms.length > 0 && (
                <>
                  <label className="flex items-center gap-1.5 font-medium">
                    <span>{t("diag_preview_ai_layout")}</span>
                    <Switch checked={previewAiRooms} onCheckedChange={setPreviewAiRooms} />
                  </label>
                  {onApplyRooms && (
                    <Button size="sm" variant="default" onClick={handleApplyAiLayout}>
                      {t("diag_apply_layout")}
                    </Button>
                  )}
                </>
              )}
              <Button size="sm" variant="ghost" onClick={() => setAiOverlay(null)}>
                {t("diag_reset_ai")}
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Scaled Vector 2D Floor Plan Diagram Sheet */}
      <FloorPlanDiagram
        ref={svgRef}
        projectName={projectName}
        plan={plan}
        land={land}
        req={req}
        finishes={finishes}
        floor={activeFloor}
        unit={unit}
        unitFilter={activeUnitFilter}
        preset={preset}
        showColumnGrid={showColumnGrid}
        showSetbacks={showSetbacks}
        showDimensions={showDimensions}
        showFlows={showFlows}
        aiOverlay={aiOverlay}
        previewAiRooms={previewAiRooms}
        aiRooms={sanitizedAiRooms}
      />
    </div>
  );
}

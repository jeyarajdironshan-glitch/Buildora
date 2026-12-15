import { forwardRef, useId } from "react";
import {
  architecturalFill,
  DoorSwingArc,
  ExteriorWindows,
  landPolygon,
  MepOverlay,
  RoomArchitecturalSymbols,
} from "@/components/app/PlanEditor";
import {
  columnGridFromFootprint,
  computeDiagramMetadata,
  roomZone,
  type DiagramFlowVector,
  type DiagramPreset,
  type DiagramZone,
  type FloorPlanDiagramAiOverlay,
} from "@/lib/buildora/diagram";
import { overlaps } from "@/lib/buildora/planner";
import { effectiveParkingFloors, type Finishes, type Land, type Plan, type Requirements, type Room } from "@/lib/buildora/types";
import { fmt, mToFt, sqmToSqft } from "@/lib/buildora/units";
import { useT } from "@/lib/i18n";
import { floorLabel, roomName } from "@/lib/i18n-domain";

interface FloorPlanDiagramProps {
  projectName: string;
  plan: Plan;
  land: Land;
  req: Requirements;
  finishes: Finishes;
  floor: number;
  unit?: "m" | "ft";
  unitFilter?: number | null;
  preset: DiagramPreset;
  showColumnGrid?: boolean;
  showSetbacks?: boolean;
  showDimensions?: boolean;
  showFlows?: boolean;
  aiOverlay?: FloorPlanDiagramAiOverlay | null;
  previewAiRooms?: boolean;
  aiRooms?: Room[];
}

interface SheetPalette {
  sheetBg: string;
  panelBg: string;
  panelBorder: string;
  gridMajor: string;
  gridMinor: string;
  landFill: string;
  landStroke: string;
  setbackStroke: string;
  ink: string;
  muted: string;
  wallStroke: string;
  wallDouble: string;
  dimColor: string;
  colFill: string;
  colStroke: string;
  accent: string;
}

const PALETTES: Record<DiagramPreset, SheetPalette> = {
  watercolor: {
    sheetBg: "#f6ecd4",
    panelBg: "#fbf5e6",
    panelBorder: "#b8ab92",
    gridMajor: "#dfd2b4",
    gridMinor: "#ebe2ca",
    landFill: "#fbf6e8",
    landStroke: "#4d4b44",
    setbackStroke: "#8e8268",
    ink: "#262928",
    muted: "#5a5c56",
    wallStroke: "#262928",
    wallDouble: "#f7eed7",
    dimColor: "#333634",
    colFill: "#262928",
    colStroke: "#f6ecd4",
    accent: "#166534",
  },
  blueprint: {
    sheetBg: "#091b33",
    panelBg: "#0d2444",
    panelBorder: "#255a8a",
    gridMajor: "#163b66",
    gridMinor: "#102c4d",
    landFill: "#0b203d",
    landStroke: "#38bdf8",
    setbackStroke: "#7dd3fc",
    ink: "#f0f9ff",
    muted: "#93c5fd",
    wallStroke: "#e0f2fe",
    wallDouble: "#0b203d",
    dimColor: "#7dd3fc",
    colFill: "#38bdf8",
    colStroke: "#091b33",
    accent: "#38bdf8",
  },
  zones: {
    sheetBg: "#f8fafc",
    panelBg: "#ffffff",
    panelBorder: "#cbd5e1",
    gridMajor: "#e2e8f0",
    gridMinor: "#f1f5f9",
    landFill: "#ffffff",
    landStroke: "#475569",
    setbackStroke: "#94a3b8",
    ink: "#0f172a",
    muted: "#475569",
    wallStroke: "#1e293b",
    wallDouble: "#f8fafc",
    dimColor: "#334155",
    colFill: "#0f172a",
    colStroke: "#ffffff",
    accent: "#0d9488",
  },
  mep: {
    sheetBg: "#f9faf8",
    panelBg: "#ffffff",
    panelBorder: "#cbd5e1",
    gridMajor: "#e5e7eb",
    gridMinor: "#f3f4f6",
    landFill: "#fcfcfb",
    landStroke: "#4b5563",
    setbackStroke: "#9ca3af",
    ink: "#111827",
    muted: "#4b5563",
    wallStroke: "#374151",
    wallDouble: "#ffffff",
    dimColor: "#374151",
    colFill: "#111827",
    colStroke: "#ffffff",
    accent: "#d97706",
  },
};

function zoneFillColor(zone: DiagramZone, preset: DiagramPreset): string {
  if (preset === "blueprint") {
    switch (zone) {
      case "public":
        return "#12345c";
      case "private":
        return "#102b4c";
      case "service":
        return "#0e2644";
      case "core":
        return "#184273";
      case "outdoor":
        return "#0f334f";
    }
  }
  if (preset === "zones") {
    switch (zone) {
      case "public":
        return "#fef3c7";
      case "private":
        return "#d1fae5";
      case "service":
        return "#dbeafe";
      case "core":
        return "#fde68a";
      case "outdoor":
        return "#ecfccb";
    }
  }
  if (preset === "mep") {
    switch (zone) {
      case "service":
        return "#eef6fb";
      case "core":
        return "#fef9e7";
      default:
        return "#f9fafb";
    }
  }
  return "#f4e7cb";
}

function flowColor(kind: DiagramFlowVector["kind"], preset: DiagramPreset): string {
  if (kind === "breeze") return preset === "blueprint" ? "#34d399" : "#0284c7";
  if (kind === "egress") return preset === "blueprint" ? "#fb7185" : "#dc2626";
  return preset === "blueprint" ? "#fbbf24" : "#b45309";
}

export const FloorPlanDiagram = forwardRef<SVGSVGElement, FloorPlanDiagramProps>(function FloorPlanDiagram(
  {
    projectName,
    plan,
    land,
    req,
    finishes,
    floor,
    unit = "m",
    unitFilter = null,
    preset,
    showColumnGrid = true,
    showSetbacks = true,
    showDimensions = true,
    showFlows = true,
    aiOverlay = null,
    previewAiRooms = false,
    aiRooms = [],
  },
  ref,
) {
  const { t } = useT();
  const uid = useId().replace(/:/g, "");
  const pal = PALETTES[preset];
  const category = req.category === "apartment" ? "apartment" : "house";
  const isApartment = category === "apartment";
  const activeFloor = Math.min(floor, Math.max(0, plan.floors - 1));
  const parkingFloors = isApartment
    ? effectiveParkingFloors(plan.floors, plan.parkingFloors ?? req.parkingFloors)
    : 0;
  const isResidentialAptFloor = isApartment && activeFloor >= parkingFloors;

  // Choose base or AI-proposed rooms
  const baseFloorRooms = plan.rooms.filter(
    (r) => r.floor === activeFloor && (!isResidentialAptFloor || unitFilter == null || r.unit === unitFilter),
  );
  const effectiveRooms = previewAiRooms && aiRooms.length > 0 ? aiRooms : baseFloorRooms;

  const meta = computeDiagramMetadata({
    land,
    req,
    plan: previewAiRooms && aiRooms.length > 0 ? { ...plan, rooms: effectiveRooms } : plan,
    activeFloor,
    unitFilter: isResidentialAptFloor ? unitFilter : null,
  });

  const colGrid = columnGridFromFootprint(
    plan.footprint,
    effectiveRooms,
    aiOverlay?.columnGrid ?? null,
  );
  const flows = aiOverlay?.flowVectors?.length ? aiOverlay.flowVectors : meta.defaultFlows;
  const doorWindowSchedule = aiOverlay?.doorWindowSchedule?.length
    ? aiOverlay.doorWindowSchedule
    : meta.defaultSchedule;
  const callouts = aiOverlay?.callouts ?? [];

  const d = (m: number) => (unit === "ft" ? `${fmt(mToFt(m), 1)}'` : `${fmt(m, 1)}${t("unit_m")}`);
  const fp = plan.footprint;

  // Sheet layout in metres mapped smoothly to high-res SVG pixels (e.g. 1400 x 880)
  const SVG_W = 1440;
  const SVG_H = 920;
  const MARGIN = 26;
  const PANEL_W = 390;
  const DRAW_W = SVG_W - MARGIN * 3 - PANEL_W; // ~972px canvas area
  const DRAW_H = SVG_H - MARGIN * 2; // ~868px canvas area

  const worldPad = 3.2;
  const worldW = Math.max(6, land.width) + worldPad * 2;
  const worldH = Math.max(6, land.length) + worldPad * 2;
  const pxPerM = Math.min((DRAW_W - 36) / worldW, (DRAW_H - 72) / worldH);

  const worldOriginX = MARGIN + (DRAW_W - land.width * pxPerM) / 2;
  const worldOriginY = MARGIN + 48 + (DRAW_H - 64 - land.length * pxPerM) / 2;

  const floorTitle = floorLabel(t, activeFloor, category, parkingFloors || 1);
  const unitBadge =
    isResidentialAptFloor && unitFilter != null
      ? ` · ${t("view_unit_n", { n: unitFilter })}`
      : isResidentialAptFloor
        ? ` · ${meta.unitsPerFloor} Units/Floor`
        : "";

  const headerTitle = aiOverlay?.diagramTitle
    ? aiOverlay.diagramTitle
    : `${projectName} — ${floorTitle}${unitBadge}`;

  // Group apartment unit badges if viewing full typical residential floor
  const unitGroups =
    isResidentialAptFloor && unitFilter == null && meta.unitsPerFloor > 1
      ? Array.from({ length: meta.unitsPerFloor }, (_, ui) => {
          const unitIdx = ui + 1;
          const uRooms = effectiveRooms.filter((r) => r.unit === unitIdx);
          if (!uRooms.length) return null;
          return {
            unit: unitIdx,
            x: Math.min(...uRooms.map((r) => r.x)),
            y: Math.min(...uRooms.map((r) => r.y)),
          };
        }).filter((g): g is { unit: number; x: number; y: number } => g !== null)
      : [];

  // Scale bar length in metres (nice round value that fits neatly)
  const scaleMeters = land.width >= 16 ? 5 : 4;
  const scalePx = scaleMeters * pxPerM;

  // Panel top coordinates
  const panelX = SVG_W - MARGIN - PANEL_W;
  const panelY = MARGIN;
  const panelH = SVG_H - MARGIN * 2;

  // Road strip geometry relative to plot
  const roadStrokeW = Math.min(2.2, Math.max(1.1, land.roadWidth * 0.25));

  return (
    <svg
      ref={ref}
      data-testid="floor-plan-diagram-svg"
      viewBox={`0 0 ${SVG_W} ${SVG_H}`}
      className="h-auto w-full rounded-xl border shadow-soft select-none"
      style={{ backgroundColor: pal.sheetBg }}
      role="img"
      aria-label={headerTitle}
    >
      <defs>
        <pattern id={`diag-grid-${uid}`} width={pxPerM} height={pxPerM} patternUnits="userSpaceOnUse">
          <path d={`M ${pxPerM} 0 L 0 0 0 ${pxPerM}`} fill="none" stroke={pal.gridMinor} strokeWidth={0.7} />
          <path d={`M ${pxPerM * 5} 0 L 0 0 0 ${pxPerM * 5}`} fill="none" stroke={pal.gridMajor} strokeWidth={1.1} />
        </pattern>
        <marker id={`arrow-circ-${uid}`} markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
          <path d="M0,1 L7,4 L0,7 Z" fill={flowColor("circulation", preset)} />
        </marker>
        <marker id={`arrow-breeze-${uid}`} markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
          <path d="M0,1 L7,4 L0,7 Z" fill={flowColor("breeze", preset)} />
        </marker>
        <marker id={`arrow-egress-${uid}`} markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
          <path d="M0,1 L7,4 L0,7 Z" fill={flowColor("egress", preset)} />
        </marker>
        {effectiveRooms.map((r) => (
          <clipPath key={`clip-${r.id}`} id={`clip-diag-${uid}-${r.id}`}>
            <rect x={r.x + 0.08} y={r.y + 0.08} width={Math.max(0.05, r.w - 0.16)} height={Math.max(0.05, r.h - 0.16)} />
          </clipPath>
        ))}
      </defs>

      {/* Drafting Sheet Frame */}
      <rect x={8} y={8} width={SVG_W - 16} height={SVG_H - 16} fill="none" stroke={pal.panelBorder} strokeWidth={1.5} />
      <rect x={MARGIN} y={MARGIN} width={DRAW_W} height={DRAW_H} fill={`url(#diag-grid-${uid})`} stroke={pal.panelBorder} strokeWidth={1.2} />

      {/* Top Drawing Sheet Banner inside Drawing Viewport */}
      <g transform={`translate(${MARGIN}, ${MARGIN})`}>
        <rect x={0} y={0} width={DRAW_W} height={42} fill={pal.panelBg} fillOpacity={0.92} stroke={pal.panelBorder} strokeWidth={1} />
        <text x={16} y={20} fontSize={14} fontWeight={800} fill={pal.ink} fontFamily="Manrope, sans-serif">
          {headerTitle}
        </text>
        <text x={16} y={34} fontSize={10.5} fontWeight={600} fill={pal.muted} fontFamily="Roboto Mono, monospace">
          {isApartment
            ? `APARTMENT · ${meta.floors}F (${meta.parkingFloors}F PKG) · ${meta.unitsPerFloor} UNITS/FL · ${land.district.toUpperCase()}`
            : `HOUSE PLAN · ${meta.floors}F · ${req.style.toUpperCase()} · ${land.district.toUpperCase()}`}
          {` · PLOT ${fmt(land.width)}×${fmt(land.length)}m (${fmt(meta.plotPerches, 1)}p)`}
        </text>

        {/* Scale Bar + North Compass on Top-Right of viewport */}
        <g transform={`translate(${DRAW_W - 196}, 8)`}>
          <text x={0} y={9} fontSize={9.5} fontWeight={700} fill={pal.muted} fontFamily="Roboto Mono, monospace">
            SCALE {preset.toUpperCase()}
          </text>
          <rect x={0} y={14} width={90} height={6} fill={pal.panelBg} stroke={pal.ink} strokeWidth={0.9} />
          <rect x={0} y={14} width={45} height={6} fill={pal.ink} />
          <text x={0} y={30} fontSize={8.5} fill={pal.muted} fontFamily="Roboto Mono, monospace">0</text>
          <text x={45} y={30} textAnchor="middle" fontSize={8.5} fill={pal.muted} fontFamily="Roboto Mono, monospace">
            {d(scaleMeters / 2)}
          </text>
          <text x={90} y={30} textAnchor="end" fontSize={8.5} fill={pal.muted} fontFamily="Roboto Mono, monospace">
            {d(scaleMeters)}
          </text>
        </g>

        {/* True North Arrow */}
        <g transform={`translate(${DRAW_W - 36}, 21)`}>
          <circle cx={0} cy={0} r={14} fill={pal.sheetBg} stroke={pal.ink} strokeWidth={1.1} />
          <g transform={`rotate(${meta.northRotationDeg})`}>
            <polygon points="0,-11 4.5,6 0,3 -4.5,6" fill={pal.accent} />
            <text x={0} y={-2} textAnchor="middle" fontSize={7} fontWeight={800} fill="#ffffff" fontFamily="Roboto Mono, monospace">
              N
            </text>
          </g>
        </g>
      </g>

      {/* Scaled World Plan Layer (coordinates in metres) */}
      <g transform={`translate(${worldOriginX}, ${worldOriginY}) scale(${pxPerM})`}>
        {/* Road indicator strip */}
        {land.roadSide === "front" && (
          <g>
            <rect x={-1.2} y={-roadStrokeW - 0.55} width={land.width + 2.4} height={roadStrokeW} fill={preset === "blueprint" ? "#113054" : "#d9d4c7"} opacity={0.85} />
            <line x1={-1.2} y1={-0.55 - roadStrokeW / 2} x2={land.width + 1.2} y2={-0.55 - roadStrokeW / 2} stroke={pal.muted} strokeWidth={0.06} strokeDasharray="0.45 0.35" />
            <text x={land.width / 2} y={-0.55 - roadStrokeW / 2 + 0.14} textAnchor="middle" fontSize={0.42} fontWeight={700} fill={pal.ink} fontFamily="Roboto Mono">
              ACCESS ROAD ({d(land.roadWidth)})
            </text>
          </g>
        )}
        {land.roadSide === "rear" && (
          <g>
            <rect x={-1.2} y={land.length + 0.55} width={land.width + 2.4} height={roadStrokeW} fill={preset === "blueprint" ? "#113054" : "#d9d4c7"} opacity={0.85} />
            <text x={land.width / 2} y={land.length + 0.55 + roadStrokeW / 2 + 0.14} textAnchor="middle" fontSize={0.42} fontWeight={700} fill={pal.ink} fontFamily="Roboto Mono">
              ACCESS ROAD ({d(land.roadWidth)})
            </text>
          </g>
        )}
        {land.roadSide === "left" && (
          <g>
            <rect x={-roadStrokeW - 0.55} y={-0.8} width={roadStrokeW} height={land.length + 1.6} fill={preset === "blueprint" ? "#113054" : "#d9d4c7"} opacity={0.85} />
            <text
              x={-0.55 - roadStrokeW / 2}
              y={land.length / 2}
              textAnchor="middle"
              fontSize={0.42}
              fontWeight={700}
              fill={pal.ink}
              fontFamily="Roboto Mono"
              transform={`rotate(-90 ${-0.55 - roadStrokeW / 2} ${land.length / 2})`}
            >
              ROAD ({d(land.roadWidth)})
            </text>
          </g>
        )}
        {land.roadSide === "right" && (
          <g>
            <rect x={land.width + 0.55} y={-0.8} width={roadStrokeW} height={land.length + 1.6} fill={preset === "blueprint" ? "#113054" : "#d9d4c7"} opacity={0.85} />
            <text
              x={land.width + 0.55 + roadStrokeW / 2}
              y={land.length / 2}
              textAnchor="middle"
              fontSize={0.42}
              fontWeight={700}
              fill={pal.ink}
              fontFamily="Roboto Mono"
              transform={`rotate(90 ${land.width + 0.55 + roadStrokeW / 2} ${land.length / 2})`}
            >
              ROAD ({d(land.roadWidth)})
            </text>
          </g>
        )}

        {/* Plot Polygon Boundary */}
        <polygon points={landPolygon(land)} fill={pal.landFill} stroke={pal.landStroke} strokeWidth={0.11} />

        {/* UDA Buildable Setback Envelope */}
        {showSetbacks && (
          <g>
            <rect
              x={meta.buildable.x}
              y={meta.buildable.y}
              width={meta.buildable.w}
              height={meta.buildable.h}
              fill="none"
              stroke={pal.setbackStroke}
              strokeWidth={0.06}
              strokeDasharray="0.28 0.2"
            />
            <text
              x={meta.buildable.x + meta.buildable.w - 0.15}
              y={meta.buildable.y - 0.14}
              textAnchor="end"
              fontSize={0.3}
              fontWeight={600}
              fill={pal.muted}
              fontFamily="Roboto Mono"
            >
              UDA BUILDABLE ENVELOPE
            </text>
          </g>
        )}

        {/* Structural Column Grid Axes */}
        {showColumnGrid && (
          <g pointerEvents="none">
            {colGrid.xLinesM.map((gx, idx) => (
              <g key={`gx-${idx}`}>
                <line
                  x1={gx}
                  y1={-0.45}
                  x2={gx}
                  y2={land.length + 0.45}
                  stroke={pal.accent}
                  strokeWidth={0.035}
                  strokeDasharray="0.3 0.18"
                  opacity={0.48}
                />
                <circle cx={gx} cy={-0.65} r={0.32} fill={pal.panelBg} stroke={pal.accent} strokeWidth={0.05} />
                <text x={gx} y={-0.54} textAnchor="middle" fontSize={0.32} fontWeight={800} fill={pal.ink} fontFamily="Roboto Mono">
                  {colGrid.xLabels[idx]}
                </text>
              </g>
            ))}
            {colGrid.yLinesM.map((gy, idx) => (
              <g key={`gy-${idx}`}>
                <line
                  x1={-0.45}
                  y1={gy}
                  x2={land.width + 0.45}
                  y2={gy}
                  stroke={pal.accent}
                  strokeWidth={0.035}
                  strokeDasharray="0.3 0.18"
                  opacity={0.48}
                />
                <circle cx={-0.65} cy={gy} r={0.32} fill={pal.panelBg} stroke={pal.accent} strokeWidth={0.05} />
                <text x={-0.65} y={gy + 0.11} textAnchor="middle" fontSize={0.32} fontWeight={800} fill={pal.ink} fontFamily="Roboto Mono">
                  {colGrid.yLabels[idx]}
                </text>
              </g>
            ))}
          </g>
        )}

        {/* Rooms: Fill, Symbols, Walls, Glazing, Door Swings, Labels */}
        {effectiveRooms.map((r) => {
          const bad = effectiveRooms.some((o) => o.id !== r.id && overlaps(o, r));
          const zone = roomZone(r.type);
          const roomFill = preset === "watercolor" ? architecturalFill(r.type) : zoneFillColor(zone, preset);
          const label = roomName(t, r.name).toUpperCase();
          const words = label.split(/\s+/).filter(Boolean);
          let lines = [label];
          if (words.length >= 2 && (r.w < 4.4 || label.length > 10)) {
            const mid = Math.ceil(words.length / 2);
            lines = [words.slice(0, mid).join(" "), words.slice(mid).join(" ")];
          }
          const maxChars = Math.max(4, ...lines.map((l) => l.length));
          const dimText = `${d(r.w)}×${d(r.h)} (${fmt(r.w * r.h, 1)}m²)`;
          const showDims = r.w >= 1.25 && r.h >= 1.15;
          const innerW = Math.max(0.5, r.w - 0.28);
          const innerH = Math.max(0.5, r.h - 0.26);
          const fs = Math.max(
            0.16,
            Math.min(0.42, innerW / (maxChars * 0.62), innerH / (lines.length * 1.2 + (showDims ? 1.05 : 0.3))),
          );
          const dimFs = Math.min(fs * 0.72, innerW / (Math.max(4, dimText.length) * 0.56));
          const lineStep = fs * 1.16;
          const blockH = lines.length * lineStep + (showDims ? dimFs * 1.15 : 0);
          const startY = r.y + r.h / 2 - blockH / 2 + fs * 0.78;

          return (
            <g key={`diag-room-${r.id}`}>
              <rect
                x={r.x}
                y={r.y}
                width={r.w}
                height={r.h}
                fill={roomFill}
                stroke={bad ? "#dc2626" : pal.wallStroke}
                strokeWidth={bad ? 0.18 : 0.16}
              />
              {/* Crisp inner architectural double wall hairline */}
              <rect
                x={r.x + 0.08}
                y={r.y + 0.08}
                width={Math.max(0.05, r.w - 0.16)}
                height={Math.max(0.05, r.h - 0.16)}
                fill="none"
                stroke={pal.wallDouble}
                strokeWidth={0.04}
                opacity={preset === "blueprint" ? 0.5 : 0.75}
              />
              {preset !== "zones" && (
                <g clipPath={`url(#clip-diag-${uid}-${r.id})`} opacity={preset === "blueprint" ? 0.45 : preset === "mep" ? 0.5 : 0.95}>
                  <RoomArchitecturalSymbols r={r} totalFloors={meta.floors} />
                </g>
              )}
              <ExteriorWindows r={r} rooms={effectiveRooms} />
              <DoorSwingArc r={r} rooms={effectiveRooms} />
              {lines.map((lineText, idx) => (
                <text
                  key={idx}
                  x={r.x + r.w / 2}
                  y={startY + idx * lineStep}
                  textAnchor="middle"
                  fontSize={fs}
                  fontWeight={800}
                  fill={pal.ink}
                  stroke={roomFill}
                  strokeWidth={fs * 0.42}
                  paintOrder="stroke"
                  strokeLinejoin="round"
                  fontFamily="Manrope, sans-serif"
                >
                  {lineText}
                </text>
              ))}
              {showDims && (
                <text
                  x={r.x + r.w / 2}
                  y={startY + (lines.length - 1) * lineStep + fs * 1.05}
                  textAnchor="middle"
                  fontSize={dimFs}
                  fontWeight={600}
                  fill={pal.muted}
                  stroke={roomFill}
                  strokeWidth={dimFs * 0.4}
                  paintOrder="stroke"
                  strokeLinejoin="round"
                  fontFamily="Roboto Mono, monospace"
                >
                  {dimText}
                </text>
              )}
            </g>
          );
        })}

        {/* Structural RCC Column Pads at Grid Intersections Inside Footprint */}
        {showColumnGrid &&
          colGrid.xLinesM.map((gx, xi) =>
            colGrid.yLinesM.map((gy, yi) => {
              if (gx < fp.x - 0.2 || gx > fp.x + fp.w + 0.2 || gy < fp.y - 0.2 || gy > fp.y + fp.h + 0.2) return null;
              return (
                <rect
                  key={`col-${xi}-${yi}`}
                  x={gx - 0.14}
                  y={gy - 0.14}
                  width={0.28}
                  height={0.28}
                  fill={pal.colFill}
                  stroke={pal.colStroke}
                  strokeWidth={0.03}
                />
              );
            }),
          )}

        {/* MEP Electrical / Plumbing / Fire / AC Schematic */}
        {preset === "mep" && <MepOverlay rooms={effectiveRooms} />}

        {/* Apartment Unit Badges on Typical Repeated Floors */}
        {unitGroups.map((ug) => (
          <g key={`diag-unit-${ug.unit}`} transform={`translate(${ug.x + 0.16}, ${ug.y + 0.16})`}>
            <rect x={0} y={0} width={1.2} height={0.36} rx={0.06} fill={pal.ink} opacity={0.86} />
            <text x={0.6} y={0.24} textAnchor="middle" fontSize={0.21} fontWeight={800} fill={pal.sheetBg} fontFamily="Roboto Mono">
              UNIT {ug.unit}
            </text>
          </g>
        ))}

        {/* Flow Vectors (Circulation, Cross-Breeze, Fire Egress) */}
        {showFlows &&
          (preset === "zones" || preset === "blueprint" || aiOverlay !== null) &&
          flows.map((fv) => {
            const x1 = fp.x + fv.fromXNorm * fp.w;
            const y1 = fp.y + fv.fromYNorm * fp.h;
            const x2 = fp.x + fv.toXNorm * fp.w;
            const y2 = fp.y + fv.toYNorm * fp.h;
            const stroke = flowColor(fv.kind, preset);
            const markerId =
              fv.kind === "breeze" ? `arrow-breeze-${uid}` : fv.kind === "egress" ? `arrow-egress-${uid}` : `arrow-circ-${uid}`;
            const mx = (x1 + x2) / 2;
            const my = (y1 + y2) / 2;
            return (
              <g key={fv.id} pointerEvents="none">
                <line
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={stroke}
                  strokeWidth={0.08}
                  strokeDasharray={fv.kind === "breeze" ? "0.24 0.14" : undefined}
                  markerEnd={`url(#${markerId})`}
                />
                <rect x={mx - 1.35} y={my - 0.2} width={2.7} height={0.38} rx={0.08} fill={pal.panelBg} fillOpacity={0.92} stroke={stroke} strokeWidth={0.03} />
                <text x={mx} y={my + 0.06} textAnchor="middle" fontSize={0.22} fontWeight={700} fill={stroke} fontFamily="Roboto Mono">
                  {fv.label.slice(0, 22)}
                </text>
              </g>
            );
          })}

        {/* AI Architectural Pin Callouts */}
        {callouts.map((c) => {
          const cx = fp.x + c.xNorm * fp.w;
          const cy = fp.y + c.yNorm * fp.h;
          return (
            <g key={c.id} transform={`translate(${cx}, ${cy})`}>
              <circle cx={0} cy={0} r={0.34} fill={pal.accent} stroke="#ffffff" strokeWidth={0.06} />
              <text x={0} y={0.11} textAnchor="middle" fontSize={0.25} fontWeight={800} fill="#ffffff" fontFamily="Roboto Mono">
                {c.badge.slice(0, 3)}
              </text>
            </g>
          );
        })}

        {/* External Architectural Dimension Chains */}
        {showDimensions && (
          <g stroke={pal.dimColor} strokeWidth={0.04} fill="none">
            {/* Overall Plot Width at bottom */}
            <line x1={0} y1={land.length + 0.15} x2={0} y2={land.length + 1.05} />
            <line x1={land.width} y1={land.length + 0.15} x2={land.width} y2={land.length + 1.05} />
            <line x1={-0.15} y1={land.length + 0.85} x2={land.width + 0.15} y2={land.length + 0.85} />
            <text
              x={land.width / 2}
              y={land.length + 1.36}
              textAnchor="middle"
              fontSize={0.44}
              fontWeight={700}
              fill={pal.dimColor}
              stroke="none"
              fontFamily="Roboto Mono"
            >
              PLOT {d(land.width)} (BLDG {d(fp.w)})
            </text>

            {/* Building Depth on Right */}
            <line x1={land.width + 0.15} y1={fp.y} x2={land.width + 1.0} y2={fp.y} />
            <line x1={land.width + 0.15} y1={fp.y + fp.h} x2={land.width + 1.0} y2={fp.y + fp.h} />
            <line x1={land.width + 0.8} y1={fp.y - 0.12} x2={land.width + 0.8} y2={fp.y + fp.h + 0.12} />
            <text
              x={land.width + 1.18}
              y={fp.y + fp.h / 2}
              textAnchor="middle"
              fontSize={0.42}
              fontWeight={700}
              fill={pal.dimColor}
              stroke="none"
              fontFamily="Roboto Mono"
              transform={`rotate(90 ${land.width + 1.18} ${fp.y + fp.h / 2})`}
            >
              {d(fp.h)}
            </text>
          </g>
        )}

        {/* Scale Bar Check inside world coordinate space */}
        <text x={0} y={-0.08} fontSize={0.28} fontWeight={600} fill={pal.muted} fontFamily="Roboto Mono">
          {`COVERAGE ${fmt(meta.plotCoveragePct, 0)}% · SETBACKS F${fmt(meta.setbacks.front)}m / R${fmt(meta.setbacks.rear)}m / S${fmt(meta.setbacks.side)}m`}
        </text>
        <line x1={0} y1={0} x2={0} y2={0} />
      </g>

      {/* Right-Hand Architectural Title Block & Schedules Panel */}
      <g transform={`translate(${panelX}, ${panelY})`}>
        <rect x={0} y={0} width={PANEL_W} height={panelH} fill={pal.panelBg} stroke={pal.panelBorder} strokeWidth={1.3} />

        {/* Title Header Block */}
        <rect x={0} y={0} width={PANEL_W} height={74} fill={pal.accent} fillOpacity={0.1} stroke={pal.panelBorder} strokeWidth={1} />
        <text x={14} y={24} fontSize={13.5} fontWeight={800} fill={pal.ink} fontFamily="Manrope, sans-serif">
          ARCHITECTURAL 2D DIAGRAM
        </text>
        <text x={14} y={42} fontSize={11} fontWeight={700} fill={pal.accent} fontFamily="Manrope, sans-serif">
          {projectName.slice(0, 34)}
        </text>
        <text x={14} y={60} fontSize={9.5} fontWeight={600} fill={pal.muted} fontFamily="Roboto Mono, monospace">
          {`${floorTitle.toUpperCase()} · ${fmt(meta.floorRoomAreaSqm, 1)} m² (${fmt(sqmToSqft(meta.floorRoomAreaSqm), 0)} sqft)`}
        </text>

        {/* Key Project Parameters */}
        <g transform="translate(14, 92)">
          <text x={0} y={0} fontSize={10} fontWeight={800} fill={pal.muted} fontFamily="Roboto Mono, monospace">
            DESIGN PARAMETERS
          </text>
          {[
            ["Category", isApartment ? `Apartment (${meta.floors}F, ${meta.parkingFloors}F pkg, ${meta.unitsPerFloor}/fl)` : `House (${meta.floors}F)`],
            ["Plot / District", `${fmt(land.width)}×${fmt(land.length)}m · ${land.district}`],
            ["Roof & Finish", `${finishes.roofType.toUpperCase()} · ${finishes.level.toUpperCase()}`],
            ["UDA Setbacks", `F ${fmt(meta.setbacks.front)}m · R ${fmt(meta.setbacks.rear)}m · S ${fmt(meta.setbacks.side)}m`],
            ["Plot Coverage", `${fmt(meta.plotCoveragePct, 1)}% (Max 65%)`],
          ].map(([k, v], idx) => (
            <g key={k} transform={`translate(0, ${18 + idx * 19})`}>
              <text x={0} y={0} fontSize={10} fill={pal.muted} fontFamily="Manrope, sans-serif">{k}</text>
              <text x={PANEL_W - 28} y={0} textAnchor="end" fontSize={10} fontWeight={700} fill={pal.ink} fontFamily="Roboto Mono, monospace">
                {v}
              </text>
              <line x1={0} y1={5} x2={PANEL_W - 28} y2={5} stroke={pal.gridMajor} strokeWidth={0.7} />
            </g>
          ))}
        </g>

        {/* Room Schedule */}
        <g transform="translate(14, 218)">
          <text x={0} y={0} fontSize={10} fontWeight={800} fill={pal.muted} fontFamily="Roboto Mono, monospace">
            ROOM AREA SCHEDULE ({effectiveRooms.length})
          </text>
          {effectiveRooms.slice(0, 12).map((r, idx) => (
            <g key={`sched-${r.id}`} transform={`translate(0, ${18 + idx * 18})`}>
              <text x={0} y={0} fontSize={10} fontWeight={600} fill={pal.ink} fontFamily="Manrope, sans-serif">
                {`${roomName(t, r.name)}${r.unit ? ` (U${r.unit})` : ""}`.slice(0, 26)}
              </text>
              <text x={PANEL_W - 28} y={0} textAnchor="end" fontSize={9.5} fontWeight={600} fill={pal.muted} fontFamily="Roboto Mono, monospace">
                {`${d(r.w)}×${d(r.h)} · ${fmt(r.w * r.h, 1)}m²`}
              </text>
            </g>
          ))}
          {effectiveRooms.length > 12 && (
            <text x={0} y={18 + 12 * 18} fontSize={9.5} fill={pal.muted} fontFamily="Roboto Mono, monospace">
              +{effectiveRooms.length - 12} more rooms...
            </text>
          )}
        </g>

        {/* Door & Window Schedule */}
        <g transform="translate(14, 478)">
          <text x={0} y={0} fontSize={10} fontWeight={800} fill={pal.muted} fontFamily="Roboto Mono, monospace">
            DOOR &amp; WINDOW SCHEDULE
          </text>
          {doorWindowSchedule.slice(0, 6).map((item, idx) => (
            <g key={`${item.tag}-${idx}`} transform={`translate(0, ${18 + idx * 18})`}>
              <rect x={0} y={-10} width={34} height={14} rx={3} fill={pal.accent} fillOpacity={0.14} stroke={pal.accent} strokeWidth={0.6} />
              <text x={17} y={0} textAnchor="middle" fontSize={9} fontWeight={800} fill={pal.ink} fontFamily="Roboto Mono, monospace">
                {item.tag}
              </text>
              <text x={42} y={0} fontSize={9.5} fontWeight={600} fill={pal.ink} fontFamily="Roboto Mono, monospace">
                {item.size}
              </text>
              <text x={PANEL_W - 28} y={0} textAnchor="end" fontSize={9.5} fill={pal.muted} fontFamily="Roboto Mono, monospace">
                ×{item.count}
              </text>
            </g>
          ))}
        </g>

        {/* Zoning / Legend + AI Architect Callout Notes */}
        <g transform={`translate(14, ${panelH - 250})`}>
          <text x={0} y={0} fontSize={10} fontWeight={800} fill={pal.muted} fontFamily="Roboto Mono, monospace">
            {callouts.length > 0 ? "AI ARCHITECT CALLOUTS" : "DIAGRAM LEGEND & COMPLIANCE"}
          </text>
          {callouts.length > 0 ? (
            callouts.slice(0, 4).map((c, idx) => (
              <g key={c.id} transform={`translate(0, ${18 + idx * 32})`}>
                <circle cx={9} cy={-3} r={9} fill={pal.accent} />
                <text x={9} y={0} textAnchor="middle" fontSize={8.5} fontWeight={800} fill="#ffffff" fontFamily="Roboto Mono, monospace">
                  {c.badge.slice(0, 3)}
                </text>
                <text x={24} y={0} fontSize={9.5} fontWeight={700} fill={pal.ink} fontFamily="Manrope, sans-serif">
                  {c.detail.slice(0, 46)}
                </text>
                {c.detail.length > 46 && (
                  <text x={24} y={13} fontSize={9} fill={pal.muted} fontFamily="Manrope, sans-serif">
                    {c.detail.slice(46, 94)}
                  </text>
                )}
              </g>
            ))
          ) : (
            <g transform="translate(0, 18)">
              {[
                { label: "Public / Living / Parking", color: zoneFillColor("public", preset) },
                { label: "Private / Bedrooms / Study", color: zoneFillColor("private", preset) },
                { label: "Service / Kitchen / Baths / Utility", color: zoneFillColor("service", preset) },
                { label: "Circulation Core / Stairs / Lobby", color: zoneFillColor("core", preset) },
              ].map((row, idx) => (
                <g key={row.label} transform={`translate(0, ${idx * 20})`}>
                  <rect x={0} y={-9} width={14} height={11} rx={2} fill={row.color} stroke={pal.wallStroke} strokeWidth={0.8} />
                  <text x={22} y={0} fontSize={9.5} fontWeight={600} fill={pal.ink} fontFamily="Manrope, sans-serif">
                    {row.label}
                  </text>
                </g>
              ))}
            </g>
          )}
        </g>

        {/* Footer Signature Stamp */}
        <g transform={`translate(14, ${panelH - 64})`}>
          <line x1={0} y1={0} x2={PANEL_W - 28} y2={0} stroke={pal.panelBorder} strokeWidth={1} />
          <text x={0} y={18} fontSize={9.5} fontWeight={800} fill={pal.ink} fontFamily="Roboto Mono, monospace">
            SHEET {`A-10${activeFloor + 1}`} · ORIENTATION {land.orientation} · SCALE TO FIT
          </text>
          <text x={0} y={34} fontSize={8.5} fill={pal.muted} fontFamily="Manrope, sans-serif">
            Conceptual UDA Sri Lanka diagram — verify structural/MEP drawings with chartered engineers.
          </text>
          <text x={0} y={48} fontSize={8.5} fill={pal.muted} fontFamily="Roboto Mono, monospace">
            {scalePx > 0 ? `GRID: ${colGrid.xLabels.join("-")} × ${colGrid.yLabels.join("-")}` : ""}
          </text>
        </g>
      </g>
    </svg>
  );
});

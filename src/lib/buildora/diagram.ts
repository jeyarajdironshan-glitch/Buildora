import { buildableRect, ROOM_CATALOG } from "./planner";
import { effectiveParkingFloors, type Land, type Plan, type ProjectCategory, type Requirements, type Room } from "./types";
import { udaSetbacksForHeight, type UdaSetbacks } from "./uda-regulations";
import { sqmToPerch, sqmToSqft } from "./units";

export type DiagramPreset = "watercolor" | "blueprint" | "zones" | "mep";

export type DiagramZone = "public" | "private" | "service" | "core" | "outdoor";

export interface DiagramFlowVector {
  id: string;
  fromXNorm: number;
  fromYNorm: number;
  toXNorm: number;
  toYNorm: number;
  kind: "circulation" | "breeze" | "egress";
  label: string;
}

export interface DiagramCallout {
  id: string;
  xNorm: number;
  yNorm: number;
  badge: string;
  detail: string;
}

export interface DoorWindowScheduleItem {
  tag: string;
  kind: "door" | "window";
  size: string;
  rooms: string;
  count: number;
}

export interface ProposedDiagramRoom {
  name: string;
  type: string;
  x: number;
  y: number;
  w: number;
  h: number;
  unit?: number;
}

export interface FloorPlanDiagramAiOverlay {
  diagramTitle: string;
  conceptSummary: string;
  flowVectors: DiagramFlowVector[];
  callouts: DiagramCallout[];
  columnGrid: { xLinesNorm: number[]; yLinesNorm: number[] };
  doorWindowSchedule: DoorWindowScheduleItem[];
  proposedRooms: ProposedDiagramRoom[];
}

export interface StructuralColumnGrid {
  xLinesM: number[];
  yLinesM: number[];
  xLabels: string[];
  yLabels: string[];
}

export interface DiagramMetadata {
  category: ProjectCategory;
  floors: number;
  parkingFloors: number;
  activeFloor: number;
  unitsPerFloor: number;
  plotAreaSqm: number;
  plotPerches: number;
  footprintAreaSqm: number;
  floorRoomAreaSqm: number;
  floorAreaSqft: number;
  plotCoveragePct: number;
  northRotationDeg: number;
  breezeAngleDeg: number;
  setbacks: UdaSetbacks;
  buildable: { x: number; y: number; w: number; h: number };
  columnGrid: StructuralColumnGrid;
  defaultFlows: DiagramFlowVector[];
  defaultSchedule: DoorWindowScheduleItem[];
}

export function roomZone(type: string): DiagramZone {
  if (type === "staircase" || type === "lobby") return "core";
  if (type === "balcony") return "outdoor";
  const cat = ROOM_CATALOG[type];
  if (!cat) return "public";
  return cat.zone;
}

export function orientationNorthDeg(orientation: Land["orientation"]): number {
  switch (orientation) {
    case "E":
      return 90;
    case "S":
      return 180;
    case "W":
      return 270;
    case "N":
    default:
      return 0;
  }
}

/** Sri Lankan southwest monsoon (May–Sep) / cross-breeze prevailing angle in sheet coordinates. */
export function prevailingBreezeDeg(orientation: Land["orientation"]): number {
  // SW is 225° clockwise from North; vector points toward NE (45° from North)
  const north = orientationNorthDeg(orientation);
  return (north + 45) % 360;
}

const r1 = (n: number) => Math.round(n * 10) / 10;

export function columnGridFromFootprint(
  fp: { x: number; y: number; w: number; h: number },
  rooms: Room[],
  overrideNorm?: { xLinesNorm: number[]; yLinesNorm: number[] } | null,
): StructuralColumnGrid {
  let xLinesM: number[];
  let yLinesM: number[];

  if (
    overrideNorm &&
    overrideNorm.xLinesNorm.length >= 2 &&
    overrideNorm.yLinesNorm.length >= 2
  ) {
    xLinesM = Array.from(
      new Set(
        overrideNorm.xLinesNorm
          .map((n) => r1(fp.x + Math.max(0, Math.min(1, n)) * fp.w))
          .sort((a, b) => a - b),
      ),
    );
    yLinesM = Array.from(
      new Set(
        overrideNorm.yLinesNorm
          .map((n) => r1(fp.y + Math.max(0, Math.min(1, n)) * fp.h))
          .sort((a, b) => a - b),
      ),
    );
  } else {
    const xs = new Set<number>([r1(fp.x), r1(fp.x + fp.w)]);
    const ys = new Set<number>([r1(fp.y), r1(fp.y + fp.h)]);

    for (const r of rooms) {
      xs.add(r1(r.x));
      xs.add(r1(r.x + r.w));
      ys.add(r1(r.y));
      ys.add(r1(r.y + r.h));
    }

    const dedupeClose = (vals: number[], minGap = 1.6) => {
      const sorted = vals.sort((a, b) => a - b);
      const out: number[] = [];
      for (const v of sorted) {
        if (out.length === 0 || Math.abs(v - out[out.length - 1]) >= minGap) {
          out.push(v);
        }
      }
      // Always keep exact end wall if collapsed
      const last = sorted[sorted.length - 1];
      if (out.length && Math.abs(last - out[out.length - 1]) > 0.2) {
        out[out.length - 1] = last;
      }
      return out.slice(0, 6);
    };

    xLinesM = dedupeClose(Array.from(xs));
    yLinesM = dedupeClose(Array.from(ys));
  }

  return {
    xLinesM,
    yLinesM,
    xLabels: xLinesM.map((_, i) => String.fromCharCode(65 + i)),
    yLabels: yLinesM.map((_, i) => String(i + 1)),
  };
}

export function buildDoorWindowSchedule(rooms: Room[], isApartment: boolean): DoorWindowScheduleItem[] {
  const byTag = new Map<string, DoorWindowScheduleItem>();

  const bump = (tag: string, kind: "door" | "window", size: string, roomLabel: string) => {
    const cur = byTag.get(tag);
    if (cur) {
      cur.count += 1;
      if (!cur.rooms.includes(roomLabel)) cur.rooms = `${cur.rooms}, ${roomLabel}`;
    } else {
      byTag.set(tag, { tag, kind, size, rooms: roomLabel, count: 1 });
    }
  };

  for (const r of rooms) {
    if (r.type === "parking") continue;
    if (r.type === "lobby" || r.type === "living") {
      bump("D1", "door", isApartment ? "1.20 × 2.15 m" : "1.05 × 2.15 m", r.name);
      bump("W1", "window", "2.10 × 1.50 m", r.name);
    } else if (r.type === "master" || r.type === "bedroom" || r.type === "guest" || r.type === "study") {
      bump("D2", "door", "0.90 × 2.10 m", r.name);
      bump("W2", "window", "1.50 × 1.35 m", r.name);
    } else if (r.type === "bathroom" || r.type === "attached_bath" || r.type === "laundry" || r.type === "waste") {
      bump("D3", "door", "0.75 × 2.05 m", r.name);
      bump("V1", "window", "0.60 × 0.60 m", r.name);
    } else if (r.type === "balcony") {
      bump("SD1", "door", "1.80 × 2.10 m", r.name);
    } else {
      bump("D2", "door", "0.90 × 2.10 m", r.name);
      bump("W3", "window", "1.20 × 1.20 m", r.name);
    }
  }

  return Array.from(byTag.values());
}

export function buildDefaultFlows(
  land: Land,
  rooms: Room[],
  isApartment: boolean,
  activeFloor: number,
  parkingFloors = 1,
): DiagramFlowVector[] {
  const flows: DiagramFlowVector[] = [];

  // Entry vector from road side toward lobby/living/parking
  const entryMap: Record<Land["roadSide"], { x: number; y: number; tx: number; ty: number }> = {
    front: { x: 0.5, y: 0.04, tx: 0.5, ty: 0.34 },
    rear: { x: 0.5, y: 0.96, tx: 0.5, ty: 0.66 },
    left: { x: 0.04, y: 0.5, tx: 0.34, ty: 0.5 },
    right: { x: 0.96, y: 0.5, tx: 0.66, ty: 0.5 },
  };
  const e = entryMap[land.roadSide] ?? entryMap.front;
  flows.push({
    id: "flow-entry",
    fromXNorm: e.x,
    fromYNorm: e.y,
    toXNorm: e.tx,
    toYNorm: e.ty,
    kind: "circulation",
    label:
      isApartment && activeFloor === 0
        ? "VEHICULAR & LOBBY ENTRY"
        : isApartment && activeFloor < parkingFloors
          ? "PARKING RAMP & CORE"
          : "PRIMARY ACCESS",
  });

  // Cross-ventilation flow oriented from SW -> NE relative to orientation
  const rad = ((prevailingBreezeDeg(land.orientation) - 90) * Math.PI) / 180;
  const dx = Math.cos(rad) * 0.34;
  const dy = Math.sin(rad) * 0.34;
  flows.push({
    id: "flow-breeze-1",
    fromXNorm: Number((0.5 - dx).toFixed(2)),
    fromYNorm: Number((0.5 - dy).toFixed(2)),
    toXNorm: Number((0.5 + dx).toFixed(2)),
    toYNorm: Number((0.5 + dy).toFixed(2)),
    kind: "breeze",
    label: "MONSOON CROSS-BREEZE",
  });

  // Emergency egress arrow toward staircase / lift core if present
  const stair = rooms.find((r) => r.type === "staircase" || r.type === "lobby");
  if (stair && rooms.length > 0) {
    flows.push({
      id: "flow-egress",
      fromXNorm: 0.78,
      fromYNorm: 0.25,
      toXNorm: 0.52,
      toYNorm: 0.48,
      kind: "egress",
      label: isApartment ? "FIRE EGRESS TO CORE" : "INTERNAL CIRCULATION",
    });
  }

  return flows;
}

export function computeDiagramMetadata(params: {
  land: Land;
  req: Requirements;
  plan: Plan;
  activeFloor: number;
  unitFilter?: number | null;
}): DiagramMetadata {
  const { land, req, plan, activeFloor, unitFilter } = params;
  const category: ProjectCategory = req.category === "apartment" ? "apartment" : "house";
  const isApartment = category === "apartment";
  const floors = plan.floors;
  const parkingFloors = isApartment ? effectiveParkingFloors(floors, plan.parkingFloors ?? req.parkingFloors) : 0;
  const unitsPerFloor = Math.max(1, plan.unitsPerFloor ?? req.apartmentsPerFloor ?? 1);
  const setbacks = udaSetbacksForHeight(land, floors, category);
  const buildable = buildableRect(land, floors, category);

  const floorRooms = plan.rooms.filter(
    (r) => r.floor === activeFloor && (unitFilter == null || r.unit === unitFilter),
  );
  const floorRoomAreaSqm = floorRooms.reduce((s, r) => s + r.w * r.h, 0);
  const plotAreaSqm = Math.max(1, land.width * land.length);
  const footprintAreaSqm = plan.footprint.w * plan.footprint.h;

  return {
    category,
    floors,
    parkingFloors,
    activeFloor,
    unitsPerFloor,
    plotAreaSqm,
    plotPerches: sqmToPerch(plotAreaSqm),
    footprintAreaSqm,
    floorRoomAreaSqm,
    floorAreaSqft: sqmToSqft(floorRoomAreaSqm),
    plotCoveragePct: Math.min(100, (footprintAreaSqm / plotAreaSqm) * 100),
    northRotationDeg: orientationNorthDeg(land.orientation),
    breezeAngleDeg: prevailingBreezeDeg(land.orientation),
    setbacks,
    buildable,
    columnGrid: columnGridFromFootprint(plan.footprint, floorRooms),
    defaultFlows: buildDefaultFlows(land, floorRooms, isApartment, activeFloor, parkingFloors),
    defaultSchedule: buildDoorWindowSchedule(floorRooms, isApartment),
  };
}

/** Clamps and snaps AI-proposed rooms safely inside the active footprint so they never break canvas geometry. */
export function sanitizeAiProposedRooms(
  rawRooms: ProposedDiagramRoom[],
  activeFloor: number,
  footprint: { x: number; y: number; w: number; h: number },
  req: Requirements,
  unitFilter?: number | null,
): Room[] {
  if (!Array.isArray(rawRooms) || rawRooms.length === 0) return [];
  const isApartment = req.category === "apartment";
  const parkingFloors = isApartment ? effectiveParkingFloors(req.floors, req.parkingFloors) : 0;
  const unitsPerFloor = Math.max(1, req.apartmentsPerFloor ?? 1);
  const validTypes = new Set([...Object.keys(ROOM_CATALOG), "staircase"]);

  const out: Room[] = [];
  rawRooms.forEach((raw, idx) => {
    const safeType = validTypes.has(raw.type) ? raw.type : "living";
    const x = Math.max(footprint.x, Math.min(footprint.x + footprint.w - 1.2, Number(raw.x) || footprint.x));
    const y = Math.max(footprint.y, Math.min(footprint.y + footprint.h - 1.2, Number(raw.y) || footprint.y));
    const maxW = footprint.x + footprint.w - x;
    const maxH = footprint.y + footprint.h - y;
    const w = Math.max(1.0, Math.min(maxW, Number(raw.w) || 3));
    const h = Math.max(1.0, Math.min(maxH, Number(raw.h) || 3));

    const inferredUnit =
      isApartment && activeFloor >= parkingFloors
        ? unitFilter != null
          ? unitFilter
          : raw.unit != null
            ? Math.max(1, Math.min(unitsPerFloor, Math.round(raw.unit)))
            : Math.max(1, Math.min(unitsPerFloor, Math.floor((idx * unitsPerFloor) / rawRooms.length) + 1))
        : undefined;

    out.push({
      id: `ai-f${activeFloor}-${idx}`,
      type: safeType,
      name: (raw.name || ROOM_CATALOG[safeType]?.label || safeType).trim().slice(0, 36),
      floor: activeFloor,
      ...(inferredUnit != null ? { unit: inferredUnit } : {}),
      x: r1(x),
      y: r1(y),
      w: r1(w),
      h: r1(h),
    });
  });

  return out;
}

/** Converts an SVG DOM element into a standalone downloadable SVG Blob string with XML header. */
export function serializeSvgElement(svgEl: SVGSVGElement): string {
  const clone = svgEl.cloneNode(true) as SVGSVGElement;
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("xmlns:xlink", "http://www.w3.org/1999/xlink");
  const serializer = new XMLSerializer();
  return `<?xml version="1.0" encoding="UTF-8"?>\n${serializer.serializeToString(clone)}`;
}

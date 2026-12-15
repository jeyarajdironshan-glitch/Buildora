import {
  MAX_APARTMENT_FLOORS,
  MAX_FLOORS,
  MIN_APARTMENT_FLOORS,
  MIN_FLOORS,
  effectiveParkingFloors,
  type Land,
  type Plan,
  type ProjectCategory,
  type Requirements,
  type Room,
} from "./types";
import {
  UDA_MAX_PLOT_COVERAGE_RESIDENTIAL,
  UDA_STOREY_HEIGHT_M,
  apartmentEnvelopeForHeight,
  udaSetbacksForHeight,
} from "./uda-regulations";

/** Room catalogue: target areas (m²) and zone used by the layout engine. */
export const ROOM_CATALOG: Record<string, { label: string; area: number; zone: "public" | "service" | "private" }> = {
  living: { label: "Living Room", area: 22, zone: "public" },
  dining: { label: "Dining", area: 13, zone: "public" },
  kitchen: { label: "Kitchen", area: 11, zone: "service" },
  bedroom: { label: "Bedroom", area: 13, zone: "private" },
  bathroom: { label: "Bathroom", area: 4.5, zone: "service" },
  parking: { label: "Parking", area: 16, zone: "public" },
  lobby: { label: "Entry Lobby", area: 14, zone: "public" },
  security: { label: "Security Room", area: 8, zone: "service" },
  utility: { label: "Generator & Water", area: 10, zone: "service" },
  waste: { label: "Waste Area", area: 6, zone: "service" },
  guest: { label: "Guest Room", area: 12, zone: "private" },
  study: { label: "Study", area: 9, zone: "private" },
  store: { label: "Store", area: 4, zone: "service" },
  master: { label: "Master Bedroom", area: 18, zone: "private" },
  attached_bath: { label: "Attached Bath", area: 5, zone: "service" },
  family: { label: "Family Area", area: 16, zone: "public" },
  balcony: { label: "Balcony", area: 7, zone: "public" },
  prayer: { label: "Prayer Room", area: 6, zone: "private" },
  laundry: { label: "Laundry", area: 5, zone: "service" },
};

export const SETBACK = { road: 3, side: 1, rear: 1.5 };
const CORE = 2.6; // staircase + hall strip width (m)
const APT_CORE = 2.8; // apartment stair (>= 1.0m) + lift shaft + 1.5m landing corridor

interface Rect { x: number; y: number; w: number; h: number }
interface Item { type: string; name: string; area: number; zone: string }

export function buildableRect(land: Land, floors = 2, category: ProjectCategory = "house"): Rect {
  let w = land.width;
  let l = land.length;
  if (land.shape === "l-shaped" && land.cutWidth && land.cutLength) {
    // use the larger full rectangle that avoids the cut-out
    const a1 = (land.width - land.cutWidth) * land.length;
    const a2 = land.width * (land.length - land.cutLength);
    if (a1 >= a2) w = land.width - land.cutWidth; else l = land.length - land.cutLength;
  }
  const sb = udaSetbacksForHeight(land, floors, category);
  const front = land.roadSide === "front" ? sb.front : sb.rear;
  const rear = land.roadSide === "rear" ? sb.front : sb.rear;
  const left = land.roadSide === "left" ? sb.front : sb.side;
  const right = land.roadSide === "right" ? sb.front : sb.side;
  return { x: left, y: front, w: Math.max(0, w - left - right), h: Math.max(0, l - front - rear) };
}

function items(counts: Record<string, number>, floor: number, req: Requirements): Item[] {
  const out: Item[] = [];
  for (const [type, n] of Object.entries(counts)) {
    if (type === "staircase") continue;
    const c = ROOM_CATALOG[type];
    if (!c) continue;
    for (let i = 0; i < n; i++) {
      let area = c.area;
      if (type === "kitchen" && req.openKitchen) area += 2;
      out.push({ type, name: n > 1 ? `${c.label} ${i + 1}` : c.label, area, zone: c.zone });
    }
  }
  if (floor > 0 && out.length === 0) out.push({ type: "family", name: "Family Area", area: 16, zone: "public" });
  return out;
}

/** Parking podium level items for an apartment: Level 0 has parking + lobby/security/utilities/waste; Levels 1..parkingFloors-1 are pure covered parking decks + core. */
function apartmentParkingLevelItems(req: Requirements, floorIndex: number, parkingFloors: number): Item[] {
  const out: Item[] = [];
  const totalBays = Math.max(1, Math.min(60, req.ground.parking ?? 6));
  const base = Math.floor(totalBays / parkingFloors);
  const rem = totalBays % parkingFloors;
  const levelBays = Math.max(1, base + (floorIndex < rem ? 1 : 0));

  if (floorIndex > 0) {
    // Upper parking podium floors: split covered parking cleanly across both wings around the stair/lift core
    const frontCount = Math.max(1, Math.ceil(levelBays / 2));
    const rearCount = Math.max(1, levelBays - frontCount);
    out.push({ type: "parking", name: "Parking 1", area: Math.max(22, frontCount * 14), zone: "public" });
    out.push({ type: "parking", name: "Parking 2", area: Math.max(22, rearCount * 14), zone: "public" });
    return out;
  }

  if (levelBays >= 3) {
    const frontCount = Math.ceil(levelBays / 2);
    const rearCount = levelBays - frontCount;
    out.push({ type: "parking", name: "Parking 1", area: Math.max(20, frontCount * 14), zone: "public" });
    out.push({ type: "parking", name: "Parking 2", area: Math.max(20, rearCount * 14), zone: "public" });
  } else {
    out.push({ type: "parking", name: "Parking", area: Math.max(18, levelBays * 14), zone: "public" });
  }
  const lobbies = Math.max(1, req.ground.lobby ?? 1);
  for (let i = 0; i < lobbies; i++) {
    out.push({ type: "lobby", name: lobbies > 1 ? `Entry Lobby ${i + 1}` : "Entry Lobby", area: ROOM_CATALOG.lobby.area, zone: "public" });
  }
  const fac = req.apartmentFacilities;
  if ((req.ground.security ?? (fac?.securityRoom !== false ? 1 : 0)) > 0) {
    out.push({ type: "security", name: "Security Room", area: ROOM_CATALOG.security.area, zone: "service" });
  }
  if ((req.ground.utility ?? (fac?.generatorBackup !== false || fac?.waterStorage !== false ? 1 : 0)) > 0) {
    out.push({ type: "utility", name: "Generator & Water", area: ROOM_CATALOG.utility.area, zone: "service" });
  }
  if ((req.ground.waste ?? (fac?.wasteDisposal !== false ? 1 : 0)) > 0) {
    out.push({ type: "waste", name: "Waste Area", area: ROOM_CATALOG.waste.area, zone: "service" });
  }
  const stores = Math.max(0, req.ground.store ?? 0);
  for (let i = 0; i < stores; i++) {
    out.push({ type: "store", name: stores > 1 ? `Store ${i + 1}` : "Store", area: ROOM_CATALOG.store.area, zone: "service" });
  }
  return out;
}

/** Ordered binary-split treemap: fills rect exactly, no overlaps. */
function treemap(list: Item[], r: Rect, out: Omit<Room, "id" | "floor">[], unit?: number) {
  if (list.length === 0) return;
  if (list.length === 1) {
    out.push({ type: list[0].type, name: list[0].name, ...(unit ? { unit } : {}), ...r });
    return;
  }
  const total = list.reduce((s, i) => s + i.area, 0);
  let acc = 0, k = 0;
  while (k < list.length - 1 && acc + list[k].area <= total / 2) { acc += list[k].area; k++; }
  if (k === 0) { acc = list[0].area; k = 1; }
  const f = acc / total;
  const [a, b] = [list.slice(0, k), list.slice(k)];
  if (r.w >= r.h) {
    treemap(a, { ...r, w: r.w * f }, out, unit);
    treemap(b, { ...r, x: r.x + r.w * f, w: r.w * (1 - f) }, out, unit);
  } else {
    treemap(a, { ...r, h: r.h * f }, out, unit);
    treemap(b, { ...r, y: r.y + r.h * f, h: r.h * (1 - f) }, out, unit);
  }
}

function splitWingIntoUnits(wing: Rect, unitCount: number): Rect[] {
  if (unitCount <= 1) return [wing];
  const out: Rect[] = [];
  const splitAlongX = wing.w >= wing.h;
  for (let i = 0; i < unitCount; i++) {
    if (splitAlongX) {
      const uw = wing.w / unitCount;
      out.push({ x: wing.x + i * uw, y: wing.y, w: uw, h: wing.h });
    } else {
      const uh = wing.h / unitCount;
      out.push({ x: wing.x, y: wing.y + i * uh, w: wing.w, h: uh });
    }
  }
  return out;
}

const zoneOrder = (order: string[]) => (a: Item, b: Item) => order.indexOf(a.zone) - order.indexOf(b.zone) || b.area - a.area;

interface Variant {
  name: string;
  description: string;
  coreAxis: "x" | "y"; // core strip runs across width (y position) or along length (x position)
  corePos: number; // 0..1 position of the core
  order: string[];
  compact: number; // footprint fill factor preference
}

const VARIANTS: Variant[] = [
  { name: "Linear Flow", description: "Public spaces face the road, bedrooms sit quietly at the rear. A central hall links both zones.", coreAxis: "y", corePos: 0.45, order: ["public", "service", "private"], compact: 1 },
  { name: "Side Zoning", description: "Living and bedrooms split left and right of a staircase spine for strong privacy.", coreAxis: "x", corePos: 0.5, order: ["public", "service", "private"], compact: 1 },
  { name: "Garden Court", description: "A compact footprint leaves generous garden space with cross-ventilation through every room.", coreAxis: "y", corePos: 0.55, order: ["private", "service", "public"], compact: 0.82 },
  { name: "Service Front", description: "Kitchen and utilities buffer the road side; quiet living opens to the rear garden.", coreAxis: "x", corePos: 0.35, order: ["service", "public", "private"], compact: 0.92 },
];

const r1 = (n: number) => Math.round(n * 10) / 10;

export function generatePlans(land: Land, req: Requirements): Plan[] {
  const isApartment = req.category === "apartment";
  const category: ProjectCategory = isApartment ? "apartment" : "house";
  const floors = isApartment
    ? Math.max(MIN_APARTMENT_FLOORS, Math.min(MAX_APARTMENT_FLOORS, req.floors))
    : Math.max(MIN_FLOORS, Math.min(MAX_FLOORS, req.floors));
  const unitsPerFloor = isApartment ? Math.max(1, Math.min(6, Math.round(req.apartmentsPerFloor ?? 2))) : 1;
  const parkingFloors = isApartment ? effectiveParkingFloors(floors, req.parkingFloors) : 0;
  const b = buildableRect(land, floors, category);
  const netPlotArea = Math.max(
    1,
    land.width * land.length - (land.shape === "l-shaped" ? (land.cutWidth ?? 0) * (land.cutLength ?? 0) : 0),
  );
  const coverageRatio = isApartment
    ? apartmentEnvelopeForHeight(floors * UDA_STOREY_HEIGHT_M).maxCoveragePct / 100
    : UDA_MAX_PLOT_COVERAGE_RESIDENTIAL;
  const udaCoverageCap = netPlotArea * coverageRatio;
  const groundItems = isApartment ? apartmentParkingLevelItems(req, 0, parkingFloors) : items(req.ground, 0, req);
  const upperParkingItems = isApartment && parkingFloors > 1 ? apartmentParkingLevelItems(req, 1, parkingFloors) : [];
  const upperItems = floors > 1 ? items(req.upper, 1, req) : [];
  const activeCore = isApartment ? APT_CORE : CORE;
  const need = Math.max(
    groundItems.reduce((s, i) => s + i.area, 0),
    upperParkingItems.reduce((s, i) => s + i.area, 0),
    upperItems.reduce((s, i) => s + i.area, 0) * unitsPerFloor,
  ) * 1.1 + activeCore * 8;

  return VARIANTS.map((v, vi) => {
    // size footprint to the requirement, never past the UDA buildable zone or plot coverage cap
    const maxA = Math.min(b.w * b.h, udaCoverageCap) * v.compact * (req.garden && !isApartment ? 0.85 : 1);
    const target = Math.max(12, Math.min(need, maxA));
    const scale = Math.sqrt(target / Math.max(1, b.w * b.h));
    const minFw = Math.min(b.w, 5.5);
    const fw = r1(Math.min(b.w, Math.max(minFw, b.w * scale)));
    const minFh = Math.min(b.h, 5.5);
    const fh = r1(Math.min(b.h, Math.max(minFh, target / Math.max(1, fw))));
    const fp = { x: r1(b.x + (b.w - fw) / 2), y: r1(b.y), w: fw, h: fh };

    const coreW = Math.min(activeCore, fw * 0.42, fh * 0.42);
    const core: Rect = v.coreAxis === "y"
      ? { x: fp.x, y: fp.y + (fp.h - coreW) * v.corePos, w: fp.w, h: coreW }
      : { x: fp.x + (fp.w - coreW) * v.corePos, y: fp.y, w: coreW, h: fp.h };
    const sideA: Rect = v.coreAxis === "y" ? { x: fp.x, y: fp.y, w: fp.w, h: core.y - fp.y } : { x: fp.x, y: fp.y, w: core.x - fp.x, h: fp.h };
    const sideB: Rect = v.coreAxis === "y"
      ? { x: fp.x, y: core.y + coreW, w: fp.w, h: fp.y + fp.h - core.y - coreW }
      : { x: core.x + coreW, y: fp.y, w: fp.x + fp.w - core.x - coreW, h: fp.h };

    const snapOut = (out: Omit<Room, "id" | "floor">[]) =>
      out.map((o) => {
        const x = r1(o.x), y = r1(o.y);
        return { ...o, x, y, w: r1(r1(o.x + o.w) - x), h: r1(r1(o.y + o.h) - y) };
      });

    const layoutFloor = (list: Item[], floor: number): Omit<Room, "id" | "floor">[] => {
      const sorted = [...list].sort(zoneOrder(v.order));
      const total = sorted.reduce((s, i) => s + i.area, 0);
      const aShare = (sideA.w * sideA.h) / Math.max(0.01, sideA.w * sideA.h + sideB.w * sideB.h);
      let acc = 0, k = 0;
      while (k < sorted.length && acc + sorted[k].area <= total * aShare + 0.01) { acc += sorted[k].area; k++; }
      if (k === 0 && sorted.length > 1) k = 1;
      if (k === sorted.length && sorted.length > 1) k = sorted.length - 1;
      const out: Omit<Room, "id" | "floor">[] = [];
      treemap(sorted.slice(0, k), sideA, out);
      treemap(sorted.slice(k), sideB, out);
      out.push({ type: "staircase", name: floor === 0 ? "Stairs & Hall" : "Stairs & Landing", ...core });
      return snapOut(out);
    };

    const layoutMultiUnitFloor = (unitItemsList: Item[]): Omit<Room, "id" | "floor">[] => {
      if (unitsPerFloor === 1) {
        return layoutFloor(unitItemsList, 1).map((r) => (r.type === "staircase" ? r : { ...r, unit: 1 }));
      }
      const sorted = [...unitItemsList].sort(zoneOrder(v.order));
      const out: Omit<Room, "id" | "floor">[] = [];
      const unitsA = Math.ceil(unitsPerFloor / 2);
      const unitsB = unitsPerFloor - unitsA;
      const rectsA = splitWingIntoUnits(sideA, unitsA);
      const rectsB = unitsB > 0 ? splitWingIntoUnits(sideB, unitsB) : [];
      let unitIdx = 1;
      for (const rect of rectsA) {
        treemap(sorted, rect, out, unitIdx++);
      }
      for (const rect of rectsB) {
        treemap(sorted, rect, out, unitIdx++);
      }
      out.push({ type: "staircase", name: "Stairs & Landing", ...core });
      return snapOut(out);
    };

    const rooms: Room[] = [];

    if (isApartment) {
      // Parking podium floors (0 .. parkingFloors - 1)
      for (let pf = 0; pf < parkingFloors; pf++) {
        const pkgItems = apartmentParkingLevelItems(req, pf, parkingFloors);
        layoutFloor(pkgItems, pf).forEach((o, i) => {
          rooms.push({ ...o, floor: pf, id: `f${pf}-${vi}-${i}` });
        });
      }
      // Every residential floor (parkingFloors .. floors - 1) uses the exact same apartment layout
      const upperTemplate = layoutMultiUnitFloor(upperItems);
      for (let f = parkingFloors; f < floors; f++) {
        upperTemplate.forEach((o, i) => {
          rooms.push({ ...o, floor: f, id: `f${f}-${vi}-${i}` });
        });
      }
    } else {
      layoutFloor(groundItems, 0).forEach((o, i) => {
        rooms.push({ ...o, floor: 0, id: `f0-${vi}-${i}` });
      });
      for (let f = 1; f < floors; f++) {
        layoutFloor(upperItems, f).forEach((o, i) => {
          rooms.push({ ...o, floor: f, id: `f${f}-${vi}-${i}` });
        });
      }
    }

    return {
      id: `plan-${vi + 1}`,
      name: v.name,
      description: v.description,
      floors,
      ...(isApartment ? { unitsPerFloor, parkingFloors } : {}),
      footprint: fp,
      rooms,
    };
  });
}

export function overlaps(a: Room, b: Room) {
  return a.floor === b.floor && a.x < b.x + b.w - 0.01 && b.x < a.x + a.w - 0.01 && a.y < b.y + b.h - 0.01 && b.y < a.y + a.h - 0.01;
}

export type PlanWarning = { code: "setback" | "narrow" | "overlap"; room: string; other?: string; floor: number };
export type LandWarning = "size" | "narrow" | "location" | "soil" | "slope" | "road";

/** Structured so the interface can show each warning in the customer's language. */
export function planWarnings(plan: Plan, land: Land): PlanWarning[] {
  const w: PlanWarning[] = [];
  const category: ProjectCategory = plan.unitsPerFloor ? "apartment" : "house";
  const b = buildableRect(land, plan.floors, category);
  for (const r of plan.rooms) {
    if (r.x < b.x - 0.05 || r.y < b.y - 0.05 || r.x + r.w > b.x + b.w + 0.05 || r.y + r.h > b.y + b.h + 0.05)
      w.push({ code: "setback", room: r.name, floor: r.floor });
    if (r.type !== "staircase" && (r.w < 1.8 || r.h < 1.8)) w.push({ code: "narrow", room: r.name, floor: r.floor });
  }
  for (let i = 0; i < plan.rooms.length; i++)
    for (let j = i + 1; j < plan.rooms.length; j++)
      if (overlaps(plan.rooms[i], plan.rooms[j])) w.push({ code: "overlap", room: plan.rooms[i].name, other: plan.rooms[j].name, floor: plan.rooms[i].floor });
  return w;
}

export function landWarnings(land: Land): LandWarning[] {
  const w: LandWarning[] = [];
  if (!(land.width > 0) || !(land.length > 0)) w.push("size");
  if (land.width < 6) w.push("narrow");
  if (!land.location) w.push("location");
  if (land.terrain !== "flat" && !land.soil) w.push("soil");
  if (land.slope > 15) w.push("slope");
  if (land.roadWidth < 3) w.push("road");
  return w;
}

import { MAX_FLOORS, MIN_FLOORS, type Plan, type Room } from "./types";

export interface WallEdge { x: number; z: number; length: number; axis: "x" | "z"; floor: number; exterior: boolean }

export interface RoomHotspot {
  roomId: string;
  name: string;
  type: string;
  floor: number;
  areaSqm: number;
  x: number;
  y: number;
  z: number;
}

/** Split collinear room edges before deduplication, including unequal shared edges. */
export function wallEdges(plan: Plan): WallEdge[] {
  const lines = new Map<string, { axis: "x" | "z"; at: number; floor: number; spans: [number, number][] }>();
  for (const r of plan.rooms) {
    if (r.type === "balcony" || r.w <= 0 || r.h <= 0) continue;
    for (const [axis, at, start, end] of [["x", r.y, r.x, r.x + r.w], ["x", r.y + r.h, r.x, r.x + r.w], ["z", r.x, r.y, r.y + r.h], ["z", r.x + r.w, r.y, r.y + r.h]] as ["x" | "z", number, number, number][]) {
      const key = `${r.floor}:${axis}:${at.toFixed(3)}`;
      const line = lines.get(key) ?? { axis, at, floor: r.floor, spans: [] };
      line.spans.push([start, end]); lines.set(key, line);
    }
  }
  const out: WallEdge[] = [];
  for (const line of lines.values()) {
    const points = [...new Set(line.spans.flat())].sort((a, b) => a - b);
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i], b = points[i + 1], mid = (a + b) / 2;
      const count = line.spans.filter(([s, e]) => mid > s && mid < e).length;
      if (!count) continue;
      out.push({ x: line.axis === "x" ? mid : line.at, z: line.axis === "z" ? mid : line.at, length: b - a, axis: line.axis, floor: line.floor, exterior: count === 1 });
    }
  }
  return out;
}

const PRIORITY_ORDER: Record<string, number> = {
  living: 1,
  master: 2,
  dining: 3,
  kitchen: 4,
  family: 5,
  bedroom: 6,
  study: 7,
};

/** Compute well-spaced architectural pin positions for primary rooms on the active view/floor. */
export function roomHotspots(plan: Plan, floor: number, exteriorMode: boolean, storeyHeight = 3, maxPins = 4): RoomHotspot[] {
  const candidates = plan.rooms
    .filter((r) => (exteriorMode ? r.floor < plan.floors : r.floor === floor))
    .filter((r) => r.w >= 1.4 && r.h >= 1.4 && !["bathroom", "attached_bath", "utility"].includes(r.type))
    .sort((a, b) => {
      const pa = PRIORITY_ORDER[a.type] ?? 10;
      const pb = PRIORITY_ORDER[b.type] ?? 10;
      if (pa !== pb) return pa - pb;
      return b.w * b.h - a.w * a.h;
    });

  const chosen: RoomHotspot[] = [];
  const seenNames = new Set<string>();
  const preferredTopFloor = plan.floors - 1;
  const orderedCandidates =
    exteriorMode && plan.floors > 2
      ? [
          ...candidates.filter((r) => r.floor === 0),
          ...candidates.filter((r) => r.floor === preferredTopFloor),
          ...candidates.filter((r) => r.floor !== 0 && r.floor !== preferredTopFloor),
        ]
      : candidates;

  for (const r of orderedCandidates) {
    if (chosen.length >= maxPins) break;
    if (exteriorMode && seenNames.has(r.name)) continue;

    const x = r.x + r.w / 2;
    const y = exteriorMode ? r.floor * storeyHeight + 1.48 : 2.34;
    const z = exteriorMode
      ? r.y <= plan.footprint.y + 0.5
        ? plan.footprint.y - 0.14
        : r.y + r.h * 0.35
      : r.y + r.h / 2;

    const tooClose = chosen.some((p) => {
      const dx = p.x - x;
      const dy = p.y - y;
      const dz = p.z - z;
      return Math.hypot(dx, dz) < 2.6 && Math.abs(dy) < 1.9;
    });
    if (tooClose) continue;

    seenNames.add(r.name);
    chosen.push({
      roomId: r.id,
      name: r.name,
      type: r.type,
      floor: r.floor,
      areaSqm: Math.round(r.w * r.h * 10) / 10,
      x,
      y,
      z,
    });
  }

  return chosen;
}

export interface InsideRoomCamera {
  position: [number, number, number];
  target: [number, number, number];
}

/**
 * Computes a three-quarter interior architectural eye-level camera strictly
 * inside room bounds so the camera never clips into or outside enclosing walls.
 */
export function computeInsideRoomCamera(room: Room, footprint: Plan["footprint"]): InsideRoomCamera {
  const minX = room.x - footprint.x - footprint.w / 2;
  const maxX = minX + room.w;
  const minZ = room.y - footprint.y - footprint.h / 2;
  const maxZ = minZ + room.h;
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;

  // Keep camera >= 0.24m clear of wall centerline (inner wall surface sits at 0.09m)
  const marginX = Math.min(0.42, Math.max(0.24, room.w * 0.16));
  const marginZ = Math.min(0.42, Math.max(0.24, room.h * 0.16));
  const innerHalfX = Math.max(0.14, room.w / 2 - marginX);
  const innerHalfZ = Math.max(0.14, room.h / 2 - marginZ);

  const isLounge = room.type === "living" || room.type === "family";
  const camX = cx + innerHalfX * 0.9;
  const camZ = cz + innerHalfZ * (isLounge ? 0.34 : 0.92);
  const camY = 1.62;

  const lookBiasZ =
    room.type === "kitchen" || room.type === "bathroom" || room.type === "attached_bath"
      ? -0.24
      : isLounge
        ? -0.18
        : -0.14;
  const targetX = cx - innerHalfX * (isLounge ? 0.24 : 0.16);
  const targetZ = cz + innerHalfZ * lookBiasZ;
  const targetY = 0.94;

  return {
    position: [camX, camY, camZ],
    target: [targetX, targetY, targetZ],
  };
}

/** Preserve edited floors; only newly added storeys copy the existing residential layout. */
export function resizePlanFloors(plan: Plan, count: number, maxFloors = MAX_FLOORS, minFloors = MIN_FLOORS): Plan {
  const floors = Math.max(minFloors, Math.min(maxFloors, Math.round(count)));
  const rooms: Room[] = plan.rooms.filter((r) => r.floor < floors);
  const sourceFloor =
    plan.parkingFloors != null
      ? Math.min(Math.max(0, plan.floors - 1), plan.parkingFloors)
      : plan.floors > 1
        ? 1
        : 0;
  const source = plan.rooms.filter((r) => r.floor === sourceFloor);
  for (let floor = plan.floors; floor < floors; floor++) {
    rooms.push(...source.map((r) => ({ ...r, id: `${r.id}-storey-${floor}`, floor })));
  }
  return {
    ...plan,
    floors,
    ...(plan.parkingFloors != null ? { parkingFloors: Math.min(plan.parkingFloors, Math.max(1, floors - 1)) } : {}),
    rooms,
  };
}
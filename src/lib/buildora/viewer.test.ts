import { describe, expect, it } from "vitest";
import { wallEdges, resizePlanFloors, roomHotspots, computeInsideRoomCamera } from "./viewer";
import { generatePlans } from "./planner";
import { DEFAULT_APARTMENT_REQ, DEFAULT_LAND, DEFAULT_REQ, MAX_APARTMENT_FLOORS, MIN_APARTMENT_FLOORS } from "./types";

describe("3D customer choices", () => {
  const plan = generatePlans(DEFAULT_LAND, DEFAULT_REQ)[0];
  it("can select one to twenty storeys without losing existing edited rooms", () => {
    for (const count of [1, 2, 3, 10, 20]) {
      const changed = resizePlanFloors(plan, count);
      expect(changed.floors).toBe(count);
      expect([...new Set(changed.rooms.map((r) => r.floor))].sort((a, b) => a - b)).toEqual(
        Array.from({ length: count }, (_, i) => i),
      );
      expect(changed.rooms.filter((r) => r.floor === 0)).toEqual(plan.rooms.filter((r) => r.floor === 0));
    }
    expect(resizePlanFloors(plan, 25).floors).toBe(20);
  });
  it("clamps apartment floor resizing to 5..20 floors while keeping ground parking and identical upper storeys", () => {
    const aptPlan = generatePlans(DEFAULT_LAND, { ...DEFAULT_APARTMENT_REQ, floors: 6 })[0];
    const grown = resizePlanFloors(aptPlan, 25, MAX_APARTMENT_FLOORS, MIN_APARTMENT_FLOORS);
    expect(grown.floors).toBe(20);
    const f1 = grown.rooms.filter((r) => r.floor === 1).map((r) => ({ type: r.type, x: r.x, y: r.y, w: r.w, h: r.h }));
    const f19 = grown.rooms.filter((r) => r.floor === 19).map((r) => ({ type: r.type, x: r.x, y: r.y, w: r.w, h: r.h }));
    expect(f19).toEqual(f1);
    expect(resizePlanFloors(aptPlan, 2, MAX_APARTMENT_FLOORS, MIN_APARTMENT_FLOORS).floors).toBe(5);
  });
  it("preserves 2- or 3-floor parking podiums and clones the typical residential storey when resizing", () => {
    const apt3Pkg = generatePlans(DEFAULT_LAND, { ...DEFAULT_APARTMENT_REQ, floors: 7, parkingFloors: 3 })[0];
    const grown = resizePlanFloors(apt3Pkg, 10, MAX_APARTMENT_FLOORS, MIN_APARTMENT_FLOORS);
    expect(grown.floors).toBe(10);
    expect(grown.parkingFloors).toBe(3);
    const f1Parking = grown.rooms.filter((r) => r.floor === 1);
    expect(f1Parking.every((r) => r.type === "parking" || r.type === "staircase")).toBe(true);
    const f3Res = grown.rooms.filter((r) => r.floor === 3).map((r) => ({ type: r.type, x: r.x, y: r.y, w: r.w, h: r.h }));
    const f9Res = grown.rooms.filter((r) => r.floor === 9).map((r) => ({ type: r.type, x: r.x, y: r.y, w: r.w, h: r.h }));
    expect(f9Res).toEqual(f3Res);
  });
  it("renders a shared partition once, even when adjacent rooms have unequal edges", () => {
    const p = { ...plan, rooms: [
      { id: "a", type: "living", name: "A", floor: 0, x: 0, y: 0, w: 4, h: 4 },
      { id: "b", type: "bedroom", name: "B", floor: 0, x: 4, y: 0, w: 3, h: 2 },
      { id: "c", type: "bedroom", name: "C", floor: 0, x: 4, y: 2, w: 3, h: 2 },
    ] };
    const shared = wallEdges(p).filter((w) => w.axis === "z" && w.x === 4);
    expect(shared).toHaveLength(2);
    expect(shared.reduce((sum, w) => sum + w.length, 0)).toBe(4);
    expect(shared.every((w) => !w.exterior)).toBe(true);
  });
  it("builds bounded room hotspots with accurate areas for exterior and cutaway modes", () => {
    const extPins = roomHotspots(plan, 0, true);
    const cutPins = roomHotspots(plan, 0, false);
    expect(extPins.length).toBeGreaterThan(0);
    expect(extPins.length).toBeLessThanOrEqual(5);
    expect(cutPins.every((pin) => pin.floor === 0 && pin.areaSqm > 0)).toBe(true);
  });
  it("places the inside-room camera strictly inside the interior wall envelope", () => {
    const fp = plan.footprint;
    for (const r of plan.rooms) {
      const cam = computeInsideRoomCamera(r, fp);
      const minX = r.x - fp.x - fp.w / 2;
      const maxX = minX + r.w;
      const minZ = r.y - fp.y - fp.h / 2;
      const maxZ = minZ + r.h;
      expect(cam.position[0]).toBeGreaterThan(minX + 0.12);
      expect(cam.position[0]).toBeLessThan(maxX - 0.12);
      expect(cam.position[2]).toBeGreaterThan(minZ + 0.12);
      expect(cam.position[2]).toBeLessThan(maxZ - 0.12);
      expect(cam.position[1]).toBeGreaterThan(1.3);
      expect(cam.position[1]).toBeLessThan(2.2);
    }
  });
});
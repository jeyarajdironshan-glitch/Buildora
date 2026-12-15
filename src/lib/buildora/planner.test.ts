import { describe, expect, it } from "vitest";
import { generatePlans, buildableRect, planWarnings } from "./planner";
import {
  DEFAULT_APARTMENT_REQ,
  DEFAULT_LAND,
  DEFAULT_REQ,
  MAX_APARTMENT_FLOORS,
  MAX_FLOORS,
  MIN_APARTMENT_FLOORS,
  switchRequirementsCategory,
} from "./types";
import { sqmToPerch } from "./units";

describe("planner", () => {
  it("generates exactly four plans", () => {
    expect(generatePlans(DEFAULT_LAND, DEFAULT_REQ)).toHaveLength(4);
  });
  it("plans have no overlaps and respect setbacks", () => {
    for (const p of generatePlans(DEFAULT_LAND, DEFAULT_REQ)) {
      expect(planWarnings(p, DEFAULT_LAND).filter((w) => w.code === "overlap" || w.code === "setback")).toEqual([]);
    }
  });
  it("applies a 3 m road setback", () => {
    expect(buildableRect(DEFAULT_LAND).y).toBe(3);
  });
  it("staircase aligns between floors", () => {
    const p = generatePlans(DEFAULT_LAND, DEFAULT_REQ)[0];
    const [a, b] = p.rooms.filter((r) => r.type === "staircase");
    expect([a.x, a.y, a.w, a.h]).toEqual([b.x, b.y, b.w, b.h]);
  });
  it("supports up to 20 floors with aligned staircases and clamps higher requests", () => {
    const tallPlans = generatePlans(DEFAULT_LAND, { ...DEFAULT_REQ, floors: MAX_FLOORS });
    expect(tallPlans).toHaveLength(4);
    const p = tallPlans[0];
    expect(p.floors).toBe(20);
    const stairs = p.rooms.filter((r) => r.type === "staircase");
    expect(stairs).toHaveLength(20);
    const baseStair = stairs[0];
    for (let f = 0; f < 20; f++) {
      const floorStair = stairs.find((s) => s.floor === f);
      expect(floorStair).toBeDefined();
      expect([floorStair!.x, floorStair!.y, floorStair!.w, floorStair!.h]).toEqual([
        baseStair.x,
        baseStair.y,
        baseStair.w,
        baseStair.h,
      ]);
    }
    expect(generatePlans(DEFAULT_LAND, { ...DEFAULT_REQ, floors: 25 })[0].floors).toBe(20);
  });

  describe("apartment category", () => {
    it("clamps apartment storeys to 5..20 floors", () => {
      const overMax = generatePlans(DEFAULT_LAND, { ...DEFAULT_APARTMENT_REQ, floors: 28 });
      expect(overMax[0].floors).toBe(MAX_APARTMENT_FLOORS);
      expect(overMax[0].floors).toBe(20);

      const underMin = generatePlans(DEFAULT_LAND, { ...DEFAULT_APARTMENT_REQ, floors: 2 });
      expect(underMin[0].floors).toBe(MIN_APARTMENT_FLOORS);
      expect(underMin[0].floors).toBe(5);
    });

    it("dedicates ground floor to parking/lobby/core and keeps all upper floors identical with units per floor", () => {
      const aptPlans = generatePlans(DEFAULT_LAND, { ...DEFAULT_APARTMENT_REQ, floors: 8, apartmentsPerFloor: 2 });
      expect(aptPlans).toHaveLength(4);

      for (const plan of aptPlans) {
        expect(plan.floors).toBe(8);
        expect(plan.unitsPerFloor).toBe(2);
        expect(planWarnings(plan, DEFAULT_LAND).filter((w) => w.code === "overlap" || w.code === "setback")).toEqual([]);

        const ground = plan.rooms.filter((r) => r.floor === 0);
        expect(ground.some((r) => r.type === "parking")).toBe(true);
        expect(ground.every((r) => ["parking", "lobby", "security", "utility", "waste", "store", "staircase"].includes(r.type))).toBe(true);

        const floor1 = plan.rooms.filter((r) => r.floor === 1);
        expect(floor1.some((r) => r.type === "living")).toBe(true);
        expect(floor1.some((r) => r.type === "kitchen")).toBe(true);
        expect(floor1.some((r) => r.type === "bedroom" || r.type === "master")).toBe(true);
        expect(floor1.some((r) => r.unit === 1)).toBe(true);
        expect(floor1.some((r) => r.unit === 2)).toBe(true);

        const floor1Geom = floor1.map((r) => ({ type: r.type, name: r.name, unit: r.unit, x: r.x, y: r.y, w: r.w, h: r.h }));
        for (let f = 2; f < plan.floors; f++) {
          const upperRooms = plan.rooms
            .filter((r) => r.floor === f)
            .map((r) => ({ type: r.type, name: r.name, unit: r.unit, x: r.x, y: r.y, w: r.w, h: r.h }));
          expect(upperRooms).toEqual(floor1Geom);
        }

        const groundStair = ground.find((r) => r.type === "staircase");
        const floor1Stair = floor1.find((r) => r.type === "staircase");
        expect(groundStair).toBeDefined();
        expect(floor1Stair).toBeDefined();
        expect([groundStair!.x, groundStair!.y, groundStair!.w, groundStair!.h]).toEqual([
          floor1Stair!.x,
          floor1Stair!.y,
          floor1Stair!.w,
          floor1Stair!.h,
        ]);
      }
    });

    it("supports up to 4 apartments per floor with non-overlapping unit layouts", () => {
      const multi = generatePlans(DEFAULT_LAND, { ...DEFAULT_APARTMENT_REQ, floors: 6, apartmentsPerFloor: 4 });
      const floor1 = multi[0].rooms.filter((r) => r.floor === 1);
      expect(new Set(floor1.map((r) => r.unit).filter(Boolean))).toEqual(new Set([1, 2, 3, 4]));
      expect(planWarnings(multi[0], DEFAULT_LAND).filter((w) => w.code === "overlap" || w.code === "setback")).toEqual([]);
    });

    it("switches requirements cleanly between house and apartment categories", () => {
      const apt = switchRequirementsCategory({ ...DEFAULT_REQ, floors: 9 }, "apartment");
      expect(apt.category).toBe("apartment");
      expect(apt.floors).toBe(9);
      expect(apt.apartmentsPerFloor).toBeGreaterThanOrEqual(1);
      expect(apt.ground.living ?? 0).toBe(0);
      expect(apt.ground.parking).toBeGreaterThanOrEqual(2);
      expect(apt.upper.living).toBeGreaterThanOrEqual(1);
      expect(apt.upper.kitchen).toBeGreaterThanOrEqual(1);

      const lowFloorApt = switchRequirementsCategory({ ...DEFAULT_REQ, floors: 2 }, "apartment");
      expect(lowFloorApt.floors).toBe(MIN_APARTMENT_FLOORS);

      const house = switchRequirementsCategory(apt, "house");
      expect(house.category).toBe("house");
      expect(house.ground.living).toBeGreaterThanOrEqual(1);
      expect(house.ground.kitchen).toBeGreaterThanOrEqual(1);
    });

    it("supports 2 or 3 dedicated parking floors with identical apartment units on all upper residential floors", () => {
      for (const parkingFloors of [2, 3] as const) {
        const aptPlans = generatePlans(DEFAULT_LAND, {
          ...DEFAULT_APARTMENT_REQ,
          floors: 8,
          parkingFloors,
          apartmentsPerFloor: 2,
          ground: { ...DEFAULT_APARTMENT_REQ.ground, parking: 12 },
        });
        expect(aptPlans).toHaveLength(4);

        for (const plan of aptPlans) {
          expect(plan.parkingFloors).toBe(parkingFloors);
          expect(planWarnings(plan, DEFAULT_LAND).filter((w) => w.code === "overlap" || w.code === "setback")).toEqual([]);

          for (let pf = 0; pf < parkingFloors; pf++) {
            const pRooms = plan.rooms.filter((r) => r.floor === pf);
            expect(pRooms.some((r) => r.type === "parking")).toBe(true);
            if (pf > 0) {
              expect(pRooms.every((r) => r.type === "parking" || r.type === "staircase")).toBe(true);
            }
          }

          const firstResRooms = plan.rooms.filter((r) => r.floor === parkingFloors);
          expect(firstResRooms.some((r) => r.type === "living")).toBe(true);
          expect(firstResRooms.some((r) => r.unit === 1)).toBe(true);
          expect(firstResRooms.some((r) => r.unit === 2)).toBe(true);
          const firstResGeom = firstResRooms.map((r) => ({
            type: r.type,
            name: r.name,
            unit: r.unit,
            x: r.x,
            y: r.y,
            w: r.w,
            h: r.h,
          }));

          for (let f = parkingFloors + 1; f < plan.floors; f++) {
            const upperGeom = plan.rooms
              .filter((r) => r.floor === f)
              .map((r) => ({ type: r.type, name: r.name, unit: r.unit, x: r.x, y: r.y, w: r.w, h: r.h }));
            expect(upperGeom).toEqual(firstResGeom);
          }
        }
      }
    });
  });

  it("1 perch = 25.29 m²", () => {
    expect(sqmToPerch(25.29285264)).toBeCloseTo(1, 6);
  });
});

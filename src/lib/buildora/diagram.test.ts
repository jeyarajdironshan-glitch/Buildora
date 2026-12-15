import { describe, expect, it } from "vitest";
import {
  buildDoorWindowSchedule,
  columnGridFromFootprint,
  computeDiagramMetadata,
  orientationNorthDeg,
  roomZone,
  sanitizeAiProposedRooms,
} from "./diagram";
import { generatePlans } from "./planner";
import { DEFAULT_APARTMENT_REQ, DEFAULT_LAND, DEFAULT_REQ } from "./types";

describe("2D floor plan diagram engine", () => {
  it("computes diagram metadata cleanly for a standard house plan", () => {
    const [plan] = generatePlans(DEFAULT_LAND, DEFAULT_REQ);
    const meta = computeDiagramMetadata({
      land: DEFAULT_LAND,
      req: DEFAULT_REQ,
      plan,
      activeFloor: 0,
    });
    expect(meta.category).toBe("house");
    expect(meta.plotAreaSqm).toBe(375);
    expect(meta.plotCoveragePct).toBeGreaterThan(20);
    expect(meta.plotCoveragePct).toBeLessThanOrEqual(100);
    expect(meta.columnGrid.xLinesM.length).toBeGreaterThanOrEqual(2);
    expect(meta.columnGrid.yLinesM.length).toBeGreaterThanOrEqual(2);
    expect(meta.columnGrid.xLabels[0]).toBe("A");
    expect(meta.columnGrid.yLabels[0]).toBe("1");
    expect(meta.defaultFlows.length).toBeGreaterThanOrEqual(2);
    expect(meta.defaultSchedule.length).toBeGreaterThan(0);
  });

  it("computes apartment ground parking & repeated floor diagram metadata", () => {
    const land = { ...DEFAULT_LAND, width: 18, length: 30, roadWidth: 9 };
    const req = { ...DEFAULT_APARTMENT_REQ, floors: 6, apartmentsPerFloor: 2 };
    const [plan] = generatePlans(land, req);

    const groundMeta = computeDiagramMetadata({ land, req, plan, activeFloor: 0 });
    expect(groundMeta.category).toBe("apartment");
    expect(groundMeta.floors).toBe(6);
    expect(groundMeta.unitsPerFloor).toBe(2);
    expect(groundMeta.defaultFlows[0]?.label).toContain("VEHICULAR");

    const unit1Meta = computeDiagramMetadata({ land, req, plan, activeFloor: 1, unitFilter: 1 });
    expect(unit1Meta.floorRoomAreaSqm).toBeGreaterThan(30);
    expect(unit1Meta.floorRoomAreaSqm).toBeLessThan(groundMeta.footprintAreaSqm);
  });

  it("maps orientation to compass angles and zone categories accurately", () => {
    expect(orientationNorthDeg("N")).toBe(0);
    expect(orientationNorthDeg("E")).toBe(90);
    expect(orientationNorthDeg("S")).toBe(180);
    expect(orientationNorthDeg("W")).toBe(270);

    expect(roomZone("living")).toBe("public");
    expect(roomZone("master")).toBe("private");
    expect(roomZone("kitchen")).toBe("service");
    expect(roomZone("staircase")).toBe("core");
    expect(roomZone("balcony")).toBe("outdoor");
  });

  it("sanitizes and clamps AI-proposed rooms inside building footprint", () => {
    const fp = { x: 1, y: 3, w: 12, h: 14 };
    const rooms = sanitizeAiProposedRooms(
      [
        { name: "Living", type: "living", x: -5, y: 0, w: 20, h: 5 },
        { name: "Kitchen", type: "unknown_type", x: 11.5, y: 15.5, w: 5, h: 4 },
      ],
      1,
      fp,
      DEFAULT_APARTMENT_REQ,
      2,
    );

    expect(rooms).toHaveLength(2);
    expect(rooms[0].x).toBeGreaterThanOrEqual(fp.x);
    expect(rooms[0].y).toBeGreaterThanOrEqual(fp.y);
    expect(rooms[0].x + rooms[0].w).toBeLessThanOrEqual(fp.x + fp.w + 0.01);
    expect(rooms[1].type).toBe("living");
    expect(rooms[1].unit).toBe(2);
  });

  it("builds structural column grid and door/window schedule deterministically", () => {
    const fp = { x: 1, y: 3, w: 10, h: 12 };
    const [plan] = generatePlans(DEFAULT_LAND, DEFAULT_REQ);
    const groundRooms = plan.rooms.filter((r) => r.floor === 0);
    const grid = columnGridFromFootprint(fp, groundRooms);
    expect(grid.xLinesM[0]).toBe(1);
    expect(grid.yLinesM[0]).toBe(3);

    const schedule = buildDoorWindowSchedule(groundRooms, false);
    expect(schedule.some((s) => s.kind === "door")).toBe(true);
    expect(schedule.some((s) => s.kind === "window")).toBe(true);
  });
});

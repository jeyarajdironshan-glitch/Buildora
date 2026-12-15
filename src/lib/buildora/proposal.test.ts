import { describe, expect, it } from "vitest";
import { estimate } from "./cost";
import { generatePlans } from "./planner";
import { buildArchitecturalProposal } from "./proposal";
import { DEFAULT_APARTMENT_REQ, DEFAULT_FINISHES, DEFAULT_LAND, DEFAULT_REQ } from "./types";

describe("architectural proposal", () => {
  it("builds complete Sri Lankan apartment proposal for 5..20 floors with unit counts, materials, and engineering disclaimer", () => {
    const req = { ...DEFAULT_APARTMENT_REQ, floors: 8, apartmentsPerFloor: 3 };
    const plan = generatePlans(DEFAULT_LAND, req)[0];
    const est = estimate(plan, DEFAULT_FINISHES, DEFAULT_LAND.district);
    const proposal = buildArchitecturalProposal(DEFAULT_LAND, req, plan, DEFAULT_FINISHES, est);

    expect(proposal.floors).toBe(8);
    expect(proposal.residentialFloors).toBe(7);
    expect(proposal.unitsPerFloor).toBe(3);
    expect(proposal.totalApartments).toBe(21);
    expect(proposal.floorSchedule[0].floorLabel).toContain("Ground Floor");
    expect(proposal.floorSchedule[1].floorLabel).toContain("1 – 7");
    expect(proposal.unitRooms.length).toBeGreaterThanOrEqual(4);
    expect(proposal.materials.some((m) => m.key === "cement")).toBe(true);
    expect(proposal.materials.some((m) => m.key === "steel")).toBe(true);
    expect(proposal.sriLankaNotes.some((n) => n.includes("UDA"))).toBe(true);
    expect(proposal.structuralDisclaimer.toLowerCase()).toContain("qualified");
  });

  it("supports single house plan proposals without altering residential totals", () => {
    const plan = generatePlans(DEFAULT_LAND, DEFAULT_REQ)[0];
    const est = estimate(plan, DEFAULT_FINISHES, DEFAULT_LAND.district);
    const proposal = buildArchitecturalProposal(DEFAULT_LAND, DEFAULT_REQ, plan, DEFAULT_FINISHES, est);

    expect(proposal.floors).toBe(2);
    expect(proposal.totalApartments).toBe(1);
    expect(proposal.floorSchedule).toHaveLength(2);
  });

  it("includes dedicated upper parking floor schedule row when parkingFloors is 2 or 3", () => {
    const req = { ...DEFAULT_APARTMENT_REQ, floors: 8, parkingFloors: 3, apartmentsPerFloor: 2 };
    const plan = generatePlans(DEFAULT_LAND, req)[0];
    const est = estimate(plan, DEFAULT_FINISHES, DEFAULT_LAND.district);
    const proposal = buildArchitecturalProposal(DEFAULT_LAND, req, plan, DEFAULT_FINISHES, est);

    expect(proposal.parkingFloors).toBe(3);
    expect(proposal.residentialFloors).toBe(5);
    expect(proposal.totalApartments).toBe(10);
    expect(proposal.floorSchedule[1].floorLabel).toContain("1 – 2");
    expect(proposal.floorSchedule[2].floorLabel).toContain("3 – 7");
  });
});

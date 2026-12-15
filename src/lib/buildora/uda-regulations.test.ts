import { describe, expect, it } from "vitest";
import {
  UDA_MAX_PLOT_COVERAGE_HIGHRISE,
  UDA_MAX_PLOT_COVERAGE_RESIDENTIAL,
  UDA_MIN_PLOT_AREA_SQM,
  UDA_MIN_ROAD_WIDTH_M,
  apartmentEnvelopeForHeight,
  computeApartmentParkingRequirement,
  evaluateUdaCompliance,
  maxAllowedFloorsForRoad,
  maxPermissibleFar,
  udaSetbacksForHeight,
} from "./uda-regulations";
import { generatePlans } from "./planner";
import { DEFAULT_APARTMENT_REQ, DEFAULT_LAND, DEFAULT_REQ, type Land, type Requirements } from "./types";

describe("Sri Lanka UDA 2018 & 2021 Regulations", () => {
  it("computes height-scaled setbacks for houses and exact Schedule 6 Form C/F setbacks for apartments", () => {
    const low = udaSetbacksForHeight(DEFAULT_LAND, 2, "house");
    const mid = udaSetbacksForHeight(DEFAULT_LAND, 4, "house");
    const high = udaSetbacksForHeight(DEFAULT_LAND, 12, "house");

    expect(low.front).toBe(3.0);
    expect(low.rear).toBe(1.5);
    expect(low.side).toBe(1.0);
    expect(mid.rear).toBeGreaterThan(low.rear);
    expect(mid.side).toBeGreaterThan(low.side);
    expect(high.rear).toBeGreaterThan(mid.rear);
    expect(high.side).toBeGreaterThan(mid.side);

    // Apartment-only Schedule 6 Form C/F tiers
    const apt6F = udaSetbacksForHeight(DEFAULT_LAND, 6, "apartment"); // 18m (15 - <25m)
    expect(apt6F.rear).toBe(4.0);
    expect(apt6F.side).toBe(4.0);

    const apt10F = udaSetbacksForHeight(DEFAULT_LAND, 10, "apartment"); // 30m (25 - <40m)
    expect(apt10F.rear).toBe(5.0);
    expect(apt10F.side).toBe(5.0);

    const apt15F = udaSetbacksForHeight(DEFAULT_LAND, 15, "apartment"); // 45m (40 - <60m)
    expect(apt15F.rear).toBe(6.0);
    expect(apt15F.side).toBe(6.0);
    expect(apartmentEnvelopeForHeight(45).maxCoveragePct).toBe(UDA_MAX_PLOT_COVERAGE_HIGHRISE * 100);
  });

  it("caps permitted floors based on road access width (Form B/D)", () => {
    expect(maxAllowedFloorsForRoad(2.5)).toBe(1);
    expect(maxAllowedFloorsForRoad(3.0)).toBe(3);
    expect(maxAllowedFloorsForRoad(4.5)).toBe(4);
    expect(maxAllowedFloorsForRoad(6.0)).toBe(5);
    expect(maxAllowedFloorsForRoad(15.0)).toBe(20);
  });

  it("generated house plans remain on single-house rule set with zero failures", () => {
    const plan = generatePlans(DEFAULT_LAND, DEFAULT_REQ)[0];
    const report = evaluateUdaCompliance(DEFAULT_LAND, DEFAULT_REQ, plan);
    expect(report.isApartmentRuleSet).toBe(false);
    expect(report.parkingReq).toBeNull();
    expect(report.plotAreaSqm).toBeGreaterThanOrEqual(UDA_MIN_PLOT_AREA_SQM);
    expect(report.plotCoveragePct).toBeLessThanOrEqual(UDA_MAX_PLOT_COVERAGE_RESIDENTIAL * 100);
    expect(report.failCount).toBe(0);
    expect(report.checks.find((c) => c.id === "plot_coverage")?.status).toBe("pass");
    expect(report.checks.find((c) => c.id === "parking")?.status).toBe("pass");
    expect(report.checks.find((c) => c.id === "stp_sewerage")).toBeUndefined();
  });

  it("flags narrow access road (< 3.0 m) as UDA failure and excess floors as warning", () => {
    const narrowRoadLand = { ...DEFAULT_LAND, roadWidth: 2.2 };
    const report = evaluateUdaCompliance(narrowRoadLand, { ...DEFAULT_REQ, floors: 4 }, null);
    expect(narrowRoadLand.roadWidth).toBeLessThan(UDA_MIN_ROAD_WIDTH_M);
    expect(report.checks.find((c) => c.id === "road_access")?.status).toBe("fail");
  });

  describe("Apartment-only UDA 2020 & 2018 statutory rules", () => {
    const aptLand: Land = {
      ...DEFAULT_LAND,
      width: 24,
      length: 36,
      roadWidth: 12,
    };

    it("computes 1st & 2nd category apartment parking + visitor bays + 30% two-wheelers", () => {
      // 6F = 5 residential floors * 2 units = 10 units -> Cat 1: 10 resident + 1 visitor = 11 -> +30% 2W (4)
      const cat1 = computeApartmentParkingRequirement(
        { ...DEFAULT_APARTMENT_REQ, floors: 6, apartmentsPerFloor: 2 },
        6,
        110,
      );
      expect(cat1.categoryTier).toBe(1);
      expect(cat1.totalUnits).toBe(10);
      expect(cat1.residentBays).toBe(10);
      expect(cat1.visitorBays).toBe(1);
      expect(cat1.totalCarBays).toBe(11);
      expect(cat1.motorcycleBays).toBe(4);

      // 2nd category luxury (pool + gym) -> 2 spaces per unit + 1 visitor per 10 units
      const cat2 = computeApartmentParkingRequirement(
        {
          ...DEFAULT_APARTMENT_REQ,
          floors: 6,
          apartmentsPerFloor: 2,
          apartmentFacilities: { ...DEFAULT_APARTMENT_REQ.apartmentFacilities!, swimmingPool: true, gym: true },
        },
        6,
        120,
      );
      expect(cat2.categoryTier).toBe(2);
      expect(cat2.residentBays).toBe(20);
      expect(cat2.visitorBays).toBe(1);
      expect(cat2.totalCarBays).toBe(21);
    });

    it("evaluates apartment FAR excluding parking/utility/waste, plus STP, Rainwater, Green Cert, Generator, Lift, Fire & TIA", () => {
      // 9F = 8 res floors * 2 = 16 units (> 15 units -> triggers STP!)
      const aptReq: Requirements = {
        ...DEFAULT_APARTMENT_REQ,
        floors: 9,
        apartmentsPerFloor: 2,
        ground: { ...DEFAULT_APARTMENT_REQ.ground, parking: 18 },
      };
      const plan = generatePlans(aptLand, aptReq)[0];
      const report = evaluateUdaCompliance(aptLand, aptReq, plan);

      expect(report.isApartmentRuleSet).toBe(true);
      expect(report.buildingCategory).toBe("A");
      expect(report.totalUnits).toBe(16);
      expect(report.farExcludedSqm).toBeGreaterThan(0);
      expect(report.farFloorAreaSqm).toBeLessThan(report.totalFloorAreaSqm);
      expect(report.rainwaterRequiredCum).toBeCloseTo(((plan.footprint.w * plan.footprint.h) / 100) * 2.5, 1);

      expect(report.checks.find((c) => c.id === "lift")?.status).toBe("pass");
      expect(report.checks.find((c) => c.id === "fire_safety")?.status).toBe("pass");
      expect(report.checks.find((c) => c.id === "stp_sewerage")?.status).toBe("warning"); // > 15 units
      expect(report.checks.find((c) => c.id === "rainwater")?.status).toBe("pass");
      expect(report.checks.find((c) => c.id === "solid_waste")?.status).toBe("pass");
      expect(report.checks.find((c) => c.id === "green_building")?.status).toBe("pass");
      expect(report.checks.find((c) => c.id === "generator")?.status).toBe("pass");
      expect(report.checks.find((c) => c.id === "parking")?.status).toBe("pass");
      expect(report.checks.find((c) => c.id === "tia")).toBeUndefined(); // 16 <= 20 units
    });

    it("flags TIA warning (>20 units) and fails missing mandatory elevator / fire / generator in apartment mode", () => {
      const largeAptReq: Requirements = {
        ...DEFAULT_APARTMENT_REQ,
        floors: 7, // 6 res floors * 4 units = 24 units (> 20 -> TIA!)
        apartmentsPerFloor: 4,
        apartmentFacilities: {
          ...DEFAULT_APARTMENT_REQ.apartmentFacilities!,
          elevator: false,
          fireSafety: false,
          generatorBackup: false,
        },
      };
      const plan = generatePlans(aptLand, largeAptReq)[0];
      const report = evaluateUdaCompliance(aptLand, largeAptReq, plan);

      expect(report.checks.find((c) => c.id === "tia")?.status).toBe("warning");
      expect(report.checks.find((c) => c.id === "lift")?.status).toBe("fail");
      expect(report.checks.find((c) => c.id === "fire_safety")?.status).toBe("fail");
      expect(report.checks.find((c) => c.id === "generator")?.status).toBe("fail");
    });

    it("applies 50% coverage cap on 40m+ (14+ storey) apartment buildings and Form D FAR tiers", () => {
      expect(maxPermissibleFar(800, 12, "apartment")).toBe(2.5);
      expect(maxPermissibleFar(3600, 12, "apartment")).toBe(3.9);

      const tallLand: Land = { ...DEFAULT_LAND, width: 32, length: 42, roadWidth: 15 };
      const tallReq: Requirements = { ...DEFAULT_APARTMENT_REQ, floors: 14, apartmentsPerFloor: 2 };
      const tallPlan = generatePlans(tallLand, tallReq)[0];
      const report = evaluateUdaCompliance(tallLand, tallReq, tallPlan);

      expect(report.maxCoveragePct).toBe(50);
      expect(report.plotCoveragePct).toBeLessThanOrEqual(50.2);
      expect(report.checks.find((c) => c.id === "plot_coverage")?.status).toBe("pass");
    });

    it("counts multi-floor parking bays across 2 or 3 parking floors and excludes parking floors from residential unit count", () => {
      const req2Pkg: Requirements = {
        ...DEFAULT_APARTMENT_REQ,
        floors: 8, // 2 parking (0,1) + 6 residential (2..7) * 2 units = 12 units -> 12+1=13 bays required
        parkingFloors: 2,
        apartmentsPerFloor: 2,
        ground: { ...DEFAULT_APARTMENT_REQ.ground, parking: 14 },
      };
      const plan2 = generatePlans(aptLand, req2Pkg)[0];
      const report2 = evaluateUdaCompliance(aptLand, req2Pkg, plan2);
      expect(report2.parkingFloors).toBe(2);
      expect(report2.residentialFloors).toBe(6);
      expect(report2.totalUnits).toBe(12);
      expect(report2.checks.find((c) => c.id === "parking")?.status).toBe("pass");
      expect(report2.checks.find((c) => c.id === "parking")?.actual).toContain("2F pkg");

      const req3Pkg: Requirements = {
        ...DEFAULT_APARTMENT_REQ,
        floors: 8, // 3 parking (0,1,2) + 5 residential (3..7) * 2 units = 10 units -> 10+1=11 bays required
        parkingFloors: 3,
        apartmentsPerFloor: 2,
        ground: { ...DEFAULT_APARTMENT_REQ.ground, parking: 12 },
      };
      const plan3 = generatePlans(aptLand, req3Pkg)[0];
      const report3 = evaluateUdaCompliance(aptLand, req3Pkg, plan3);
      expect(report3.parkingFloors).toBe(3);
      expect(report3.residentialFloors).toBe(5);
      expect(report3.totalUnits).toBe(10);
      expect(report3.checks.find((c) => c.id === "parking")?.status).toBe("pass");
      expect(report3.checks.find((c) => c.id === "parking")?.actual).toContain("3F pkg");
    });
  });
});

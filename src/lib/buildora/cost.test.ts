import { describe, expect, it } from "vitest";
import { FINISH_TIERS, estimate } from "./cost";
import { generatePlans } from "./planner";
import { DEFAULT_FINISHES, DEFAULT_LAND, DEFAULT_REQ, normalizeFinishLevel, type Finishes } from "./types";

describe("Sri Lankan finish tiers & average-rate cost calculation", () => {
  const plan = generatePlans(DEFAULT_LAND, DEFAULT_REQ)[0];

  it("calculates exact range averages: Basic=7000, Standard=11500, Luxury=17500 LKR/sq ft", () => {
    expect(FINISH_TIERS.basic.avgPerSqft).toBe(7000);
    expect(FINISH_TIERS.standard.avgPerSqft).toBe(11500);
    expect(FINISH_TIERS.luxury.avgPerSqft).toBe(17500);
  });

  it("anchors total estimate to areaSqft * tierAverage * regional factor", () => {
    for (const [tier, expectedAvg] of [
      ["basic", 7000],
      ["standard", 11500],
      ["luxury", 17500],
    ] as const) {
      const fin: Finishes = { ...DEFAULT_FINISHES, level: tier };
      // Matara has regional factor 1.0
      const baseEst = estimate(plan, fin, "Matara");
      expect(baseEst.regional).toBe(1);
      expect(baseEst.tierAvgPerSqft).toBe(expectedAvg);
      expect(baseEst.perSqft).toBeCloseTo(expectedAvg, 1);
      expect(baseEst.total).toBeCloseTo(baseEst.areaSqft * expectedAvg, 0);
      expect(baseEst.subtotal + baseEst.labour + baseEst.contingency).toBeCloseTo(baseEst.total, 2);

      // Colombo applies regional factor 1.1
      const colomboEst = estimate(plan, fin, "Colombo");
      expect(colomboEst.regional).toBe(1.1);
      expect(colomboEst.perSqft).toBeCloseTo(expectedAvg * 1.1, 1);
      expect(colomboEst.total).toBeCloseTo(baseEst.total * 1.1, 0);
    }
  });

  it("normalizes legacy 'premium' level seamlessly to 'standard'", () => {
    expect(normalizeFinishLevel("premium")).toBe("standard");
    const legacyEst = estimate(plan, { ...DEFAULT_FINISHES, level: "premium" as unknown as Finishes["level"] }, "Matara");
    expect(legacyEst.finishLevel).toBe("standard");
    expect(legacyEst.tierAvgPerSqft).toBe(11500);
  });
});

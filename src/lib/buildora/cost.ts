import { normalizeFinishLevel, type Finishes, type FinishLevel, type Plan } from "./types";

export type CostKey = "concrete" | "steel" | "masonry" | "plaster" | "paint" | "floor" | "roof_pitched" | "roof_flat" | "doors" | "windows" | "bath" | "kitchen" | "electrical" | "plumbing";

export interface FinishTierSpec {
  id: FinishLevel;
  minPerSqft: number;
  maxPerSqft: number;
  avgPerSqft: number;
}

/**
 * Sri Lankan Finish Benchmarks (LKR / sq ft) and midpoint averages used for estimation:
 * - Basic Finish: ~LKR 5,500 – 8,500 / sq ft -> Average LKR 7,000 / sq ft
 * - Standard / Mid-Range Finish: ~LKR 8,000 – 15,000 / sq ft -> Average LKR 11,500 / sq ft
 * - Luxury Finish: ~LKR 13,000 – 22,000+ / sq ft -> Average LKR 17,500 / sq ft
 */
export const FINISH_TIERS: Record<FinishLevel, FinishTierSpec> = {
  basic: {
    id: "basic",
    minPerSqft: 5500,
    maxPerSqft: 8500,
    avgPerSqft: (5500 + 8500) / 2, // 7000
  },
  standard: {
    id: "standard",
    minPerSqft: 8000,
    maxPerSqft: 15000,
    avgPerSqft: (8000 + 15000) / 2, // 11500
  },
  luxury: {
    id: "luxury",
    minPerSqft: 13000,
    maxPerSqft: 22000,
    avgPerSqft: (13000 + 22000) / 2, // 17500
  },
};

export const RATES = {
  concrete_m3: 42000,
  steel_kg: 330,
  brick_m3: 26000,
  plaster_m2: 1500,
  paint_m2: 650,
  floor_tile_m2: 6500,
  roof_m2: 9500,
  door: 65000,
  window: 48000,
  bath_fitout: 380000,
  kitchen_fitout: 750000,
  electrical_m2: 3200,
  plumbing_m2: 2200,
  labour_factor: 0.32, // labour as share of materials
  contingency: 0.08,
};

export const REGIONAL: Record<string, number> = {
  Colombo: 1.1, Gampaha: 1.05, Kalutara: 1.02, Kandy: 1.04, Galle: 1.03, "Nuwara Eliya": 1.12, Jaffna: 1.08,
};

const TIER_WEIGHTS: Record<FinishLevel, { paint: number; floor: number; joinery: number; bath: number; kitchen: number; mep: number }> = {
  basic: { paint: 0.45, floor: 0.45, joinery: 0.55, bath: 0.5, kitchen: 0.5, mep: 0.75 },
  standard: { paint: 1.0, floor: 1.0, joinery: 1.0, bath: 1.0, kitchen: 1.0, mep: 1.0 },
  luxury: { paint: 1.5, floor: 2.1, joinery: 1.9, bath: 2.2, kitchen: 2.2, mep: 1.45 },
};

const WALL_H = 3;
const EXT_T = 0.225;
const INT_T = 0.115;

export interface CostLine { key?: CostKey; item: string; qty: number; unit: string; rate: number; amount: number }
export interface Estimate {
  lines: CostLine[];
  subtotal: number;
  labour: number;
  contingency: number;
  baseTotal: number;
  total: number;
  area: number;
  areaSqft: number;
  perSqft: number;
  tierMinPerSqft: number;
  tierMaxPerSqft: number;
  tierAvgPerSqft: number;
  finishLevel: FinishLevel;
  regional: number;
}

export function estimate(plan: Plan, finishes: Finishes, district: string): Estimate {
  const fp = plan.footprint;
  const floorArea = plan.rooms.reduce((s, r) => s + r.w * r.h, 0);
  const areaSqft = floorArea * 10.7639;
  const finishLevel = normalizeFinishLevel(finishes.level);
  const tier = FINISH_TIERS[finishLevel];
  const reg = REGIONAL[district] ?? 1;

  const extPerimeter = 2 * (fp.w + fp.h) * plan.floors;
  const roomPerim = plan.rooms.reduce((s, r) => s + 2 * (r.w + r.h), 0);
  const intWall = Math.max(0, (roomPerim - extPerimeter) / 2);
  const baths = plan.rooms.filter((r) => r.type === "bathroom" || r.type === "attached_bath").length;
  const kitchens = plan.rooms.filter((r) => r.type === "kitchen").length;
  const doors = plan.rooms.filter((r) => r.type !== "balcony").length + 1;
  const windows = Math.max(1, Math.round(extPerimeter / 3.2));
  const w = TIER_WEIGHTS[finishLevel];

  const foundationConc = (extPerimeter / Math.max(1, plan.floors)) * 0.9 * 0.6 + fp.w * fp.h * 0.1;
  const slabConc = fp.w * fp.h * 0.125 * Math.max(0, plan.floors - 1) + (finishes.roofType === "flat" ? fp.w * fp.h * 0.125 : 0);
  const columnConc = Math.ceil((fp.w / 3.5 + 1) * (fp.h / 3.5 + 1)) * 0.23 * 0.23 * WALL_H * plan.floors;
  const concrete = foundationConc + slabConc + columnConc;
  const brick = (extPerimeter * EXT_T + intWall * INT_T) * WALL_H * 0.85;
  const wallFaces = (extPerimeter * 2 + intWall * 2) * WALL_H * 0.85;
  const roofArea = fp.w * fp.h * (finishes.roofType === "pitched" ? 1.25 : 1.05);

  const raw: [CostKey, string, number, string, number][] = [
    ["concrete", "Concrete (foundation, slabs, columns)", concrete, "m³", RATES.concrete_m3],
    ["steel", "Reinforcement steel", concrete * 95, "kg", RATES.steel_kg],
    ["masonry", "Masonry walls", brick, "m³", RATES.brick_m3],
    ["plaster", "Plastering", wallFaces, "m²", RATES.plaster_m2],
    ["paint", "Painting", wallFaces, "m²", RATES.paint_m2 * w.paint],
    ["floor", "Floor finishes", floorArea, "m²", RATES.floor_tile_m2 * w.floor],
    [finishes.roofType === "pitched" ? "roof_pitched" : "roof_flat", finishes.roofType === "pitched" ? "Pitched roof (timber + tiles)" : "Flat roof waterproofing", roofArea, "m²", RATES.roof_m2 * (0.85 + w.joinery * 0.25)],
    ["doors", "Doors", doors, "nos", RATES.door * w.joinery],
    ["windows", "Windows", windows, "nos", RATES.window * w.joinery],
    ["bath", "Bathroom fit-out", baths, "nos", RATES.bath_fitout * w.bath],
    ["kitchen", "Kitchen fit-out", kitchens, "nos", RATES.kitchen_fitout * w.kitchen],
    ["electrical", "Electrical installation", floorArea, "m²", RATES.electrical_m2 * w.mep],
    ["plumbing", "Plumbing installation", floorArea, "m²", RATES.plumbing_m2 * w.mep],
  ];

  // Calibrate BOQ unit rates proportionally so total matches areaSqft * tier.avgPerSqft * regional
  const unscaledSubtotal = raw.reduce((s, [, , qty, , rate]) => s + qty * rate, 0);
  const unscaledTotal = unscaledSubtotal * (1 + RATES.labour_factor) * (1 + RATES.contingency);
  const baseTotal = areaSqft * tier.avgPerSqft;
  const targetTotal = baseTotal * reg;
  const scaleFactor = unscaledTotal > 0 ? targetTotal / unscaledTotal : 1;

  const lines = raw.map(([key, item, qty, unit, rate]) => {
    const r = rate * scaleFactor;
    return { key, item, qty, unit, rate: r, amount: qty * r };
  });

  const subtotal = lines.reduce((s, l) => s + l.amount, 0);
  const labour = subtotal * RATES.labour_factor;
  const contingency = (subtotal + labour) * RATES.contingency;
  const total = subtotal + labour + contingency;

  return {
    lines,
    subtotal,
    labour,
    contingency,
    baseTotal,
    total,
    area: floorArea,
    areaSqft,
    perSqft: areaSqft > 0 ? total / areaSqft : tier.avgPerSqft * reg,
    tierMinPerSqft: tier.minPerSqft,
    tierMaxPerSqft: tier.maxPerSqft,
    tierAvgPerSqft: tier.avgPerSqft,
    finishLevel,
    regional: reg,
  };
}

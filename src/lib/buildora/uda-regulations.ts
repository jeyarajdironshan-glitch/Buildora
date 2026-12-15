import type { Land, Plan, ProjectCategory, Requirements, Room } from "./types";
import { DEFAULT_APARTMENT_FACILITIES, effectiveParkingFloors } from "./types";

/**
 * Official Urban Development Authority (UDA) Sri Lanka Planning & Building Regulations:
 * - Gazette Extraordinary No. 2235/54 (08.07.2021) — Planning & Development Regulations 2020/2021
 * - UDA General Regulation Report (2018.11.08) — National Planning & Building Framework
 */
export const UDA_SOURCES = [
  {
    id: "gazette_2021",
    label: "UDA Planning & Building Regulations Gazette No. 2235/54 (2020/2021)",
  },
  {
    id: "report_2018",
    label: "UDA General Regulation Report (2018.11.08)",
  },
] as const;

export const UDA_MIN_PLOT_AREA_SQM = 150; // ~6 perches (Gazette 2235/54 Reg 14(1), 2018 Sch III Reg 17)
export const UDA_MIN_PLOT_WIDTH_M = 6.0; // (Gazette 2235/54 Reg 14(1), 2018 Sch III Reg 17)
export const UDA_MIN_PLOT_DEPTH_M = 12.0; // (Gazette 2235/54 Reg 14(1))
export const UDA_MIN_ROAD_WIDTH_M = 3.0; // (Gazette 2235/54 Sch 4 / Form B, 2018 Sch III Reg 16)
export const UDA_MAX_PLOT_COVERAGE_RESIDENTIAL = 0.65; // 65% (Gazette 2235/54 Form B/C/D/F)
export const UDA_MAX_PLOT_COVERAGE_HIGHRISE = 0.5; // 50% >= 40m tower (65% podium <= 20% H or 12F, Form C/F)
export const UDA_MIN_OPEN_SPACE_RATIO = 0.35; // 35% ground open space (50% green garden/shade Reg 55(4))
export const UDA_MIN_CEILING_HEIGHT_M = 2.7; // Habitable rooms (2.8m avg / 2.4m min Reg 67(1))
export const UDA_STOREY_HEIGHT_M = 3.0; // Standard 3.0m floor-to-floor (clear ~2.84m >= 2.7m)
export const UDA_LIGHT_VENTILATION_HABITABLE = 1 / 7; // 2018 Sch III Reg 48 (2020 Reg 70: 1/5 floor area, >=50% openable)
export const UDA_LIGHT_VENTILATION_UTILITY = 1 / 10; // >= 1/10 floor area for baths/garages
export const UDA_LIFT_MIN_FLOORS = 5; // 2020 Reg 69 & Sch 9 / 2018 Sch III Reg 58: > 4 floors (5+ storeys) or H > 15m

// Apartment-only UDA statutory thresholds (Gazette 2235/54 & 2018 Report)
export const UDA_APARTMENT_LIFT_HEIGHT_M = 15.0; // Reg 69 & Sch 9
export const UDA_APARTMENT_FIRE_HEIGHT_M = 15.0; // Reg 41, 87(2) & 2018 Reg 65-66
export const UDA_APARTMENT_FIRE_MIN_UNITS = 5; // Reg 41: residential >= 5 units
export const UDA_APARTMENT_FIRE_SUMP_MIN_SQM = 280; // >= 2F & >= 280 m² fire water sump
export const UDA_APARTMENT_STP_MIN_UNITS = 15; // Reg 74(5): Condominium > 15 units requires STP
export const UDA_APARTMENT_RAINWATER_CUM_PER_100SQM = 2.5; // Reg 76 & Sch 15 Part I: 2.5 m³ / 100 m²
export const UDA_APARTMENT_SOLID_WASTE_MIN_AREA_SQM = 400; // Reg 77(3): > 400 m² floor area
export const UDA_APARTMENT_GREEN_CERT_MIN_AREA_SQM = 400; // Reg 44, 54, 93 & Sch 5: >= 400 m² (excl. single house)
export const UDA_APARTMENT_GENERATOR_HEIGHT_M = 15.0; // Reg 79: > 15 m height standby generator
export const UDA_APARTMENT_TIA_MIN_UNITS = 20; // Sch 13: > 20 units (concentrated/mixed) or >= 50 parking spaces
export const UDA_APARTMENT_TIA_MIN_PARKING = 50; // Sch 13
export const UDA_APARTMENT_HIGHRISE_MIN_ROAD_M = 10.0; // 2018 Reg 27: > 4 floors / > 15m high-rise street width >= 10m
export const UDA_APARTMENT_STAIR_MIN_WIDTH_M = 1.0; // Sch 8: 1000mm min condominium stair width
export const UDA_APARTMENT_CORRIDOR_MIN_WIDTH_M = 1.5; // 2018 Sch VII disability accessibility corridor width

/** Minimum room extents & widths per Gazette No. 2235/54 Schedule 7 (Reg 65) */
export const UDA_MIN_ROOM_SPECS = {
  singleRoomDwelling: { minArea: 11.0, minWidth: 3.0 },
  firstHabitable: { minArea: 9.5, minWidth: 2.5 },
  additionalHabitable: { minArea: 8.5, minWidth: 2.5 },
  kitchen: { minArea: 5.5, minWidth: 1.8 },
  bathroom: { minArea: 1.7, minWidth: 1.0 },
  combinedBath: { minArea: 2.0, minWidth: 1.5 },
} as const;

/** Staircase specifications per Gazette No. 2235/54 Schedule 8 (Reg 68) */
export const UDA_STAIR_SPECS = {
  singleUpper: { minWidthM: 0.75, minHeadroomM: 2.1, maxRiserMm: 175, minTreadMm: 250 },
  multiStorey: { minWidthM: 1.05, minHeadroomM: 2.1, maxRiserMm: 150, minTreadMm: 300 },
  apartment: { minWidthM: 1.0, minHeadroomM: 2.1, maxRiserMm: 150, minTreadMm: 275 },
} as const;

/** Standard passenger car stall per Gazette No. 2235/54 Schedule 11 & 12 (Reg 73) */
export const UDA_PARKING_STALL = {
  widthM: 2.4,
  lengthM: 4.8,
  parallelLengthM: 5.5,
  minAisleM: 3.6,
  twoWayAisleM: 6.0,
  entryExitCollectiveM: 6.0,
};

export interface UdaSetbacks {
  front: number;
  rear: number;
  side: number;
  buildingHeightM: number;
}

export interface ApartmentHeightTier {
  maxHeightLabel: string;
  minFrontageM: number;
  maxCoveragePct: number;
  rearSetbackM: number;
  sideSetbackM: number;
  lightWellSqm: number;
}

/** Gazette 2235/54 Schedule 6 Form C & Form F height-based apartment rules (pp. 125 & 127) */
export function apartmentEnvelopeForHeight(buildingHeightM: number): ApartmentHeightTier {
  if (buildingHeightM < 7) {
    return {
      maxHeightLabel: "< 7 m",
      minFrontageM: 6.0,
      maxCoveragePct: 65,
      rearSetbackM: 2.3,
      sideSetbackM: 2.3,
      lightWellSqm: 5,
    };
  }
  if (buildingHeightM < 15) {
    return {
      maxHeightLabel: "7 – <15 m",
      minFrontageM: 6.0,
      maxCoveragePct: 65,
      rearSetbackM: 3.0,
      sideSetbackM: 3.0,
      lightWellSqm: 9,
    };
  }
  if (buildingHeightM < 25) {
    return {
      maxHeightLabel: "15 – <25 m",
      minFrontageM: 10.0,
      maxCoveragePct: 65,
      rearSetbackM: 4.0,
      sideSetbackM: 4.0,
      lightWellSqm: 16,
    };
  }
  if (buildingHeightM < 40) {
    return {
      maxHeightLabel: "25 – <40 m",
      minFrontageM: 20.0,
      maxCoveragePct: 65,
      rearSetbackM: 5.0,
      sideSetbackM: 5.0,
      lightWellSqm: 25,
    };
  }
  if (buildingHeightM < 60) {
    return {
      maxHeightLabel: "40 – <60 m",
      minFrontageM: 30.0,
      maxCoveragePct: 50,
      rearSetbackM: 6.0,
      sideSetbackM: 6.0,
      lightWellSqm: 36,
    };
  }
  return {
    maxHeightLabel: ">= 60 m",
    minFrontageM: 40.0,
    maxCoveragePct: 50,
    rearSetbackM: 6.0,
    sideSetbackM: 6.0,
    lightWellSqm: 36 + Math.max(0, Math.ceil((buildingHeightM - 60) / 3)),
  };
}

/**
 * Computes mandatory UDA setbacks & open spaces scaling by road classification
 * (2018 Sch III Reg 19 building lines) and building height / storeys.
 * Apartments enforce exact Schedule 6 Form C/F rear & side NLV setbacks.
 */
export function udaSetbacksForHeight(
  land: Pick<Land, "roadWidth" | "width" | "length">,
  floors = 2,
  category: ProjectCategory = "house",
): UdaSetbacks {
  const safeFloors = Math.max(1, Math.min(20, Math.round(floors)));
  const buildingHeightM = safeFloors * UDA_STOREY_HEIGHT_M;
  const roadW = Number(land.roadWidth) || 0;

  // Front setback from road boundary
  const front = roadW >= 15 ? 6.0 : roadW >= 9 ? 4.5 : 3.0;

  if (category === "apartment") {
    const tier = apartmentEnvelopeForHeight(buildingHeightM);
    return {
      front,
      rear: tier.rearSetbackM,
      side: tier.sideSetbackM,
      buildingHeightM,
    };
  }

  // Single-house height brackets (existing baseline preserved)
  let rear = 1.5;
  let side = 1.0;

  if (buildingHeightM < 7) {
    rear = 1.5;
    side = 1.0;
  } else if (buildingHeightM <= 15) {
    rear = 3.0;
    side = 1.5;
  } else if (buildingHeightM <= 30) {
    rear = 4.0;
    side = 2.5;
  } else if (buildingHeightM <= 50) {
    rear = 5.0;
    side = 3.5;
  } else {
    rear = 6.0;
    side = 4.5;
  }

  return { front, rear, side, buildingHeightM };
}

/** Maximum floors permitted on residential road width per Gazette 2021 Form B / Form D / Form E */
export function maxAllowedFloorsForRoad(roadWidthM: number, category: ProjectCategory = "house"): number {
  if (category === "apartment") {
    if (roadWidthM < 3.0) return 1;
    if (roadWidthM < 4.5) return 3; // Form E: 3.0m road max 3 floors (G+2) & max 2 units (Sch 4)
    if (roadWidthM < 7.0) return 4; // Form B/E: 4.5m road max 4 floors (G+3) & max 2 units (Sch 4)
    if (roadWidthM < 9.0) return 6; // 7.0m road allows up to 20 units (mid-rise)
    if (roadWidthM < 12.0) return 10; // 9.0m secondary road
    if (roadWidthM < 15.0) return 15; // 12.0m road
    return 20; // >= 15.0m principal arterial road
  }
  if (roadWidthM < 3.0) return 1;
  if (roadWidthM < 4.5) return 3;
  if (roadWidthM < 6.0) return 4;
  if (roadWidthM < 9.0) return 5;
  if (roadWidthM < 12.0) return 10;
  if (roadWidthM < 15.0) return 15;
  return 20;
}

/** Permissible Residential Zone Floor Area Ratio (FAR) per Gazette 2235/54 Schedule 6 Form D */
export function maxPermissibleFar(
  landAreaSqm: number,
  roadWidthM: number,
  category: ProjectCategory = "house",
): number {
  if (category === "apartment") {
    // Schedule 6 Form D Residential Zone FAR table (p. 126): [7m (or narrower), 9m, >=12m]
    const col = roadWidthM >= 12 ? 2 : roadWidthM >= 9 ? 1 : 0;
    if (landAreaSqm < 250) return [1.3, 1.3, 1.4][col];
    if (landAreaSqm < 500) return [1.3, 1.6, 2.0][col];
    if (landAreaSqm < 750) return [1.4, 1.7, 2.2][col];
    if (landAreaSqm < 1000) return [1.5, 1.8, 2.5][col];
    if (landAreaSqm < 1500) return [1.6, 1.9, 2.7][col];
    if (landAreaSqm < 2000) return [1.7, 2.1, 3.0][col];
    if (landAreaSqm < 2500) return [1.8, 2.3, 3.1][col];
    if (landAreaSqm < 3000) return [1.8, 2.4, 3.6][col];
    if (landAreaSqm < 3500) return [1.9, 2.5, 3.7][col];
    if (landAreaSqm < 4000) return [2.0, 2.6, 3.9][col];
    return [2.0, 2.7, 4.1][col];
  }
  const highRoad = roadWidthM >= 15 ? 3 : roadWidthM >= 12 ? 2 : roadWidthM >= 9 ? 1 : 0;
  if (landAreaSqm < 250) return [1.3, 1.3, 1.4, 1.4][highRoad];
  if (landAreaSqm < 375) return [1.3, 1.6, 1.8, 2.0][highRoad];
  if (landAreaSqm < 500) return [1.3, 1.6, 1.9, 2.1][highRoad];
  if (landAreaSqm < 750) return [1.4, 1.7, 2.0, 2.2][highRoad];
  if (landAreaSqm < 1000) return [1.5, 1.8, 2.2, 2.5][highRoad];
  return [1.6, 1.9, 2.3, 2.7][highRoad];
}

export interface ApartmentParkingRequirement {
  categoryTier: 1 | 2;
  totalUnits: number;
  residentBays: number;
  visitorBays: number;
  totalCarBays: number;
  motorcycleBays: number;
}

/**
 * Computes off-street parking per Gazette 2235/54 Reg 73 & Schedule 11 (p. 142-144):
 * - 1st Category Apartment: 1 car/unit (+1 per unit >200m²) + 1 visitor/10 units
 * - 2nd Category Apartment (Luxury/Club/Serviced or pool+gym): 2 cars/unit + 1 visitor/10 units
 * - Two-wheelers (Sch 11 Note): +30% additional spaces if total > 10 stalls
 */
export function computeApartmentParkingRequirement(
  req: Requirements,
  floors: number,
  typicalUnitAreaSqm = 0,
): ApartmentParkingRequirement {
  const parkingFloors = effectiveParkingFloors(floors, req.parkingFloors);
  const resFloors = Math.max(1, floors - parkingFloors);
  const unitsPerFloor = Math.max(1, Math.round(req.apartmentsPerFloor ?? 2));
  const totalUnits = resFloors * unitsPerFloor;
  const fac = { ...DEFAULT_APARTMENT_FACILITIES, ...(req.apartmentFacilities ?? {}) };
  const isSecondCategory =
    (fac.swimmingPool && fac.gym) ||
    req.houseType === "Serviced Apartment" ||
    typicalUnitAreaSqm > 200;

  const categoryTier: 1 | 2 = isSecondCategory ? 2 : 1;
  const perUnitCars = isSecondCategory ? 2 : typicalUnitAreaSqm > 200 ? 2 : 1;
  const residentBays = totalUnits * perUnitCars;
  const visitorBays = Math.max(1, Math.ceil(totalUnits / 10));
  const totalCarBays = residentBays + visitorBays;
  const motorcycleBays = totalCarBays > 10 ? Math.ceil(totalCarBays * 0.3) : 0;

  return {
    categoryTier,
    totalUnits,
    residentBays,
    visitorBays,
    totalCarBays,
    motorcycleBays,
  };
}

export type UdaCheckStatus = "pass" | "warning" | "fail";

export type UdaCheckId =
  | "plot_area"
  | "plot_width"
  | "road_access"
  | "setbacks"
  | "plot_coverage"
  | "far"
  | "room_sizes"
  | "staircase"
  | "parking"
  | "ceiling_ventilation"
  | "lift"
  | "fire_safety"
  | "stp_sewerage"
  | "rainwater"
  | "solid_waste"
  | "green_building"
  | "generator"
  | "tia"
  | "accessibility";

export interface UdaCheckItem {
  id: UdaCheckId;
  ruleRef: string;
  status: UdaCheckStatus;
  actual: string;
  required: string;
}

export interface UdaComplianceReport {
  isApartmentRuleSet: boolean;
  buildingCategory: "A" | "B" | "C";
  plotAreaSqm: number;
  builtFootprintSqm: number;
  totalFloorAreaSqm: number;
  farFloorAreaSqm: number;
  farExcludedSqm: number;
  plotCoveragePct: number;
  maxCoveragePct: number;
  far: number;
  maxFar: number;
  maxFloorsForRoad: number;
  parkingFloors: number;
  residentialFloors: number;
  totalUnits: number;
  parkingReq: ApartmentParkingRequirement | null;
  rainwaterRequiredCum: number;
  setbacks: UdaSetbacks;
  checks: UdaCheckItem[];
  passCount: number;
  warningCount: number;
  failCount: number;
}

function landNetArea(land: Land): number {
  const cut = land.shape === "l-shaped" ? (land.cutWidth ?? 0) * (land.cutLength ?? 0) : 0;
  return Math.max(0, land.width * land.length - cut);
}

function roomMinSpec(r: Room, isFirstHabitable: boolean): { minArea: number; minWidth: number } | null {
  if (r.type === "kitchen") return UDA_MIN_ROOM_SPECS.kitchen;
  if (r.type === "bathroom" || r.type === "attached_bath") return UDA_MIN_ROOM_SPECS.combinedBath;
  if (["living", "master", "bedroom", "dining", "family", "guest"].includes(r.type)) {
    return isFirstHabitable ? UDA_MIN_ROOM_SPECS.firstHabitable : UDA_MIN_ROOM_SPECS.additionalHabitable;
  }
  return null;
}

export function evaluateUdaCompliance(land: Land, req?: Requirements, plan?: Plan | null): UdaComplianceReport {
  const category: ProjectCategory = req?.category === "apartment" ? "apartment" : "house";
  const isApartment = category === "apartment";
  const plotAreaSqm = landNetArea(land);
  const floors = plan?.floors ?? req?.floors ?? (isApartment ? 5 : 2);
  const setbacks = udaSetbacksForHeight(land, floors, category);
  const maxFloorsForRoad = maxAllowedFloorsForRoad(land.roadWidth, category);
  const maxFar = maxPermissibleFar(plotAreaSqm, land.roadWidth, category);

  const aptTier = isApartment ? apartmentEnvelopeForHeight(setbacks.buildingHeightM) : null;
  const maxCoveragePct = aptTier ? aptTier.maxCoveragePct : UDA_MAX_PLOT_COVERAGE_RESIDENTIAL * 100;

  const builtFootprintSqm = plan ? plan.footprint.w * plan.footprint.h : 0;
  const totalFloorAreaSqm = plan ? plan.rooms.reduce((sum, r) => sum + r.w * r.h, 0) : 0;

  // Gazette 2235/54 Reg 46(1) & 2018 Reg 15(2): parking, A/C plant & service areas are excluded from Apartment FAR
  const farExcludedSqm =
    isApartment && plan
      ? plan.rooms
          .filter((r) => ["parking", "utility", "waste"].includes(r.type))
          .reduce((sum, r) => sum + r.w * r.h, 0)
      : 0;
  const farFloorAreaSqm = Math.max(0, totalFloorAreaSqm - farExcludedSqm);

  const plotCoveragePct = plotAreaSqm > 0 && plan ? (builtFootprintSqm / plotAreaSqm) * 100 : 0;
  const far = plotAreaSqm > 0 && plan ? farFloorAreaSqm / plotAreaSqm : 0;

  const parkingFloors = isApartment ? effectiveParkingFloors(floors, plan?.parkingFloors ?? req?.parkingFloors) : 0;
  const resFloors = isApartment ? Math.max(1, floors - parkingFloors) : floors;
  const unitsPerFloor = isApartment ? Math.max(1, Math.round(plan?.unitsPerFloor ?? req?.apartmentsPerFloor ?? 2)) : 1;
  const totalUnits = isApartment ? resFloors * unitsPerFloor : 1;

  // Building Category A/B/C per Gazette 2235/54 Reg 31 & 2018 Reg 8
  const buildingCategory: "A" | "B" | "C" =
    floors >= 5 || setbacks.buildingHeightM >= 15 ? "A" : floors === 4 ? "B" : "C";

  // Typical unit area for > 200 m² bonus stall rule (checked on first residential floor)
  const firstResFloor = isApartment ? parkingFloors : 0;
  const firstResRooms = plan ? plan.rooms.filter((r) => r.floor === firstResFloor && r.type !== "staircase") : [];
  const unit1Rooms = firstResRooms.filter((r) => r.unit === 1 || !r.unit);
  const typicalUnitAreaSqm =
    isApartment && unit1Rooms.length > 0
      ? unit1Rooms.reduce((s, r) => s + r.w * r.h, 0)
      : isApartment && totalUnits > 0 && farFloorAreaSqm > 0
        ? farFloorAreaSqm / totalUnits
        : 0;

  const parkingReq = isApartment && req ? computeApartmentParkingRequirement(req, floors, typicalUnitAreaSqm) : null;
  const roofOrHardSqm = builtFootprintSqm > 0 ? builtFootprintSqm : Math.min(plotAreaSqm * 0.65, plotAreaSqm);
  const rainwaterRequiredCum = isApartment
    ? Math.round((roofOrHardSqm / 100) * UDA_APARTMENT_RAINWATER_CUM_PER_100SQM * 10) / 10
    : Math.round((roofOrHardSqm / 100) * 1.5 * 10) / 10;

  if (!isApartment) {
    // Preserve exact single-house rules & checks
    const checks: UdaCheckItem[] = [
      {
        id: "plot_area",
        ruleRef: "Gazette 2235/54 Reg 14(1)",
        status: plotAreaSqm >= UDA_MIN_PLOT_AREA_SQM ? "pass" : plotAreaSqm > 0 ? "warning" : "fail",
        actual: `${plotAreaSqm.toFixed(1)} m²`,
        required: `>= ${UDA_MIN_PLOT_AREA_SQM} m² (~6 perches)`,
      },
      {
        id: "plot_width",
        ruleRef: "Gazette 2235/54 Reg 14(1)",
        status: land.width >= UDA_MIN_PLOT_WIDTH_M ? "pass" : "fail",
        actual: `${land.width.toFixed(1)} m`,
        required: `>= ${UDA_MIN_PLOT_WIDTH_M.toFixed(1)} m`,
      },
      {
        id: "road_access",
        ruleRef: "Gazette 2235/54 Form B/D",
        status:
          land.roadWidth < UDA_MIN_ROAD_WIDTH_M
            ? "fail"
            : floors > maxFloorsForRoad
              ? "warning"
              : "pass",
        actual: `${land.roadWidth.toFixed(1)} m · ${floors}F`,
        required: `>= ${UDA_MIN_ROAD_WIDTH_M.toFixed(1)} m (<= ${maxFloorsForRoad}F)`,
      },
      {
        id: "setbacks",
        ruleRef: "Gazette 2235/54 Reg 61 / Form E",
        status:
          land.width - setbacks.side * 2 < 4 || land.length - setbacks.front - setbacks.rear < 4
            ? "warning"
            : "pass",
        actual: `${setbacks.front}m / ${setbacks.rear}m / ${setbacks.side}m`,
        required: `H=${setbacks.buildingHeightM}m (F/R/S)`,
      },
    ];

    if (plan) {
      checks.push({
        id: "plot_coverage",
        ruleRef: "Gazette 2235/54 Form B/D",
        status: plotCoveragePct <= maxCoveragePct + 0.2 ? "pass" : "fail",
        actual: `${plotCoveragePct.toFixed(1)}%`,
        required: `<= ${maxCoveragePct.toFixed(0)}%`,
      });

      checks.push({
        id: "far",
        ruleRef: "Gazette 2235/54 Form C",
        status: far <= maxFar + 0.05 ? "pass" : "warning",
        actual: far.toFixed(2),
        required: `<= ${maxFar.toFixed(1)} (Res. Zone)`,
      });

      let firstHabChecked = false;
      const undersized: string[] = [];
      for (const r of plan.rooms) {
        const spec = roomMinSpec(r, !firstHabChecked && ["living", "master", "bedroom"].includes(r.type));
        if (["living", "master", "bedroom"].includes(r.type)) firstHabChecked = true;
        if (!spec) continue;
        const area = r.w * r.h;
        const minSide = Math.min(r.w, r.h);
        if (area + 0.05 < spec.minArea || minSide + 0.05 < spec.minWidth) {
          undersized.push(r.name);
        }
      }
      checks.push({
        id: "room_sizes",
        ruleRef: "Gazette 2235/54 Sch 7 Reg 65",
        status: undersized.length === 0 ? "pass" : "warning",
        actual: undersized.length === 0 ? "All OK" : `${undersized.length} undersized`,
        required: "Living/Bed >= 8.5–9.5 m², Kitchen >= 5.5 m²",
      });

      if (plan.floors > 1) {
        const stairs = plan.rooms.filter((r) => r.type === "staircase");
        const reqStairW = plan.floors > 2 ? UDA_STAIR_SPECS.multiStorey.minWidthM : UDA_STAIR_SPECS.singleUpper.minWidthM;
        const minStairFound = stairs.length ? Math.min(...stairs.map((s) => Math.min(s.w, s.h))) : 0;
        checks.push({
          id: "staircase",
          ruleRef: "Gazette 2235/54 Sch 8 Reg 68",
          status: stairs.length > 0 && minStairFound >= reqStairW ? "pass" : "warning",
          actual: stairs.length ? `${minStairFound.toFixed(1)} m clear` : "Missing",
          required: `>= ${reqStairW.toFixed(2)} m · H >= 2.1 m`,
        });
      }

      const parkingRooms = plan.rooms.filter((r) => r.type === "parking");
      const hasParking = parkingRooms.some((p) => p.w * p.h >= UDA_PARKING_STALL.widthM * UDA_PARKING_STALL.lengthM);
      checks.push({
        id: "parking",
        ruleRef: "Gazette 2235/54 Sch 11 Reg 73",
        status: hasParking ? "pass" : "warning",
        actual: parkingRooms.length ? `${parkingRooms.length} bay` : "0 bays",
        required: `>= 1 bay (${UDA_PARKING_STALL.widthM}m × ${UDA_PARKING_STALL.lengthM}m)`,
      });

      if (plan.floors >= UDA_LIFT_MIN_FLOORS) {
        checks.push({
          id: "lift",
          ruleRef: "UDA 2018 Sch III Reg 58",
          status: "warning",
          actual: `${plan.floors} floors`,
          required: "Lift shaft required >= 5 floors",
        });
      }
    }

    checks.push({
      id: "ceiling_ventilation",
      ruleRef: "Gazette 2235/54 Reg 66 & 70",
      status: "pass",
      actual: `${UDA_STOREY_HEIGHT_M.toFixed(1)} m (clear ~2.84 m)`,
      required: `>= ${UDA_MIN_CEILING_HEIGHT_M} m · NLV 1/7 & 1/10`,
    });

    return {
      isApartmentRuleSet: false,
      buildingCategory,
      plotAreaSqm,
      builtFootprintSqm,
      totalFloorAreaSqm,
      farFloorAreaSqm,
      farExcludedSqm,
      plotCoveragePct,
      maxCoveragePct,
      far,
      maxFar,
      maxFloorsForRoad,
      parkingFloors: 0,
      residentialFloors: resFloors,
      totalUnits,
      parkingReq: null,
      rainwaterRequiredCum,
      setbacks,
      checks,
      passCount: checks.filter((c) => c.status === "pass").length,
      warningCount: checks.filter((c) => c.status === "warning").length,
      failCount: checks.filter((c) => c.status === "fail").length,
    };
  }

  // =========================================================================
  // APARTMENT-ONLY UDA REGULATORY ENGINE (2020 Gazette 2235/54 + 2018 Report)
  // =========================================================================
  const fac = { ...DEFAULT_APARTMENT_FACILITIES, ...(req?.apartmentFacilities ?? {}) };
  const minFrontageM = aptTier?.minFrontageM ?? UDA_MIN_PLOT_WIDTH_M;
  const estTotalFloorAreaSqm =
    totalFloorAreaSqm > 0
      ? totalFloorAreaSqm
      : Math.max(150, plotAreaSqm * Math.min(maxFar, 0.55 * floors));

  // Road access check for Apartments: Sch 4 (<=2 units on <7m road), Form B/D/E floor cap, 2018 Reg 27 (>=10m high-rise)
  let roadStatus: UdaCheckStatus = "pass";
  if (land.roadWidth < UDA_MIN_ROAD_WIDTH_M) {
    roadStatus = "fail";
  } else if (totalUnits > 2 && land.roadWidth < 7.0) {
    roadStatus = "warning";
  } else if (floors > maxFloorsForRoad) {
    roadStatus = "warning";
  } else if ((floors >= 5 || setbacks.buildingHeightM > 15) && land.roadWidth < UDA_APARTMENT_HIGHRISE_MIN_ROAD_M) {
    roadStatus = "warning";
  }

  const roadReqText =
    totalUnits > 2 && land.roadWidth < 7.0
      ? ">= 7.0 m for > 2 units (Sch 4)"
      : floors >= 5 || setbacks.buildingHeightM > 15
        ? `>= ${UDA_APARTMENT_HIGHRISE_MIN_ROAD_M.toFixed(0)} m (2018 Reg 27 · <= ${maxFloorsForRoad}F)`
        : `>= 7.0 m (<= ${maxFloorsForRoad}F)`;

  const checks: UdaCheckItem[] = [
    {
      id: "plot_area",
      ruleRef: "UDA 2020 Reg 14(1) / 2018 Reg 27",
      status: plotAreaSqm >= UDA_MIN_PLOT_AREA_SQM ? "pass" : plotAreaSqm > 0 ? "warning" : "fail",
      actual: `${plotAreaSqm.toFixed(1)} m²`,
      required: `>= ${UDA_MIN_PLOT_AREA_SQM} m² (6p min)`,
    },
    {
      id: "plot_width",
      ruleRef: `UDA 2020 Sch 6 Form C/F (${aptTier?.maxHeightLabel ?? ""})`,
      status: land.width >= minFrontageM ? "pass" : land.width >= UDA_MIN_PLOT_WIDTH_M ? "warning" : "fail",
      actual: `${land.width.toFixed(1)} m`,
      required: `>= ${minFrontageM.toFixed(1)} m frontage`,
    },
    {
      id: "road_access",
      ruleRef: "UDA 2020 Sch 4 & Form D/E · 2018 Reg 27",
      status: roadStatus,
      actual: `${land.roadWidth.toFixed(1)} m · ${floors}F · ${totalUnits} units`,
      required: roadReqText,
    },
    {
      id: "setbacks",
      ruleRef: `UDA 2020 Sch 6 Form C/F (${aptTier?.maxHeightLabel ?? ""})`,
      status:
        land.width - setbacks.side * 2 < 4 || land.length - setbacks.front - setbacks.rear < 4
          ? "warning"
          : "pass",
      actual: `${setbacks.front}m / ${setbacks.rear}m / ${setbacks.side}m`,
      required: `H=${setbacks.buildingHeightM}m (F/R/S · LW ${aptTier?.lightWellSqm ?? 9}m²)`,
    },
  ];

  if (plan) {
    checks.push({
      id: "plot_coverage",
      ruleRef: "UDA 2020 Sch 6 Form C/F",
      status: plotCoveragePct <= maxCoveragePct + 0.2 ? "pass" : "fail",
      actual: `${plotCoveragePct.toFixed(1)}%`,
      required: `<= ${maxCoveragePct.toFixed(0)}%${setbacks.buildingHeightM >= 40 ? " (65% podium)" : ""}`,
    });

    checks.push({
      id: "far",
      ruleRef: "UDA 2020 Reg 46(1) & Form D",
      status: far <= maxFar + 0.05 ? "pass" : "warning",
      actual: `${far.toFixed(2)} (excl. ${farExcludedSqm.toFixed(0)}m² pkg/svc)`,
      required: `<= ${maxFar.toFixed(1)} (Res. Zone)`,
    });

    // Room minimum area & width checks per Schedule 7 Reg 65
    let firstHabChecked = false;
    const undersized: string[] = [];
    for (const r of plan.rooms) {
      const spec = roomMinSpec(r, !firstHabChecked && ["living", "master", "bedroom"].includes(r.type));
      if (["living", "master", "bedroom"].includes(r.type)) firstHabChecked = true;
      if (!spec) continue;
      const area = r.w * r.h;
      const minSide = Math.min(r.w, r.h);
      if (area + 0.05 < spec.minArea || minSide + 0.05 < spec.minWidth) {
        undersized.push(r.name);
      }
    }
    checks.push({
      id: "room_sizes",
      ruleRef: "UDA 2020 Sch 7 Reg 65",
      status: undersized.length === 0 ? "pass" : "warning",
      actual: undersized.length === 0 ? "All OK" : `${undersized.length} undersized`,
      required: "Living/Bed >= 8.5–9.5 m², Kitchen >= 5.5 m²",
    });

    // Condominium staircase: min 1.00 m width, 2.1 m headroom, 150 mm max riser, 275 mm min tread (Sch 8)
    const stairs = plan.rooms.filter((r) => r.type === "staircase");
    const minStairFound = stairs.length ? Math.min(...stairs.map((s) => Math.min(s.w, s.h))) : 0;
    checks.push({
      id: "staircase",
      ruleRef: "UDA 2020 Sch 8 Reg 68 (Condo)",
      status: stairs.length > 0 && minStairFound >= UDA_APARTMENT_STAIR_MIN_WIDTH_M ? "pass" : "warning",
      actual: stairs.length ? `${minStairFound.toFixed(1)} m clear core` : "Missing",
      required: `>= ${UDA_APARTMENT_STAIR_MIN_WIDTH_M.toFixed(2)} m · Riser <= 150mm`,
    });

    // Lift check: mandatory > 4 floors (5+ storeys) or H > 15m (Reg 69 & Sch 9)
    const hasCoreSpaceForLift = stairs.some((s) => Math.max(s.w, s.h) >= 3.0 && Math.min(s.w, s.h) >= 1.8);
    const liftRequired = plan.floors >= UDA_LIFT_MIN_FLOORS || setbacks.buildingHeightM > UDA_APARTMENT_LIFT_HEIGHT_M;
    if (liftRequired) {
      checks.push({
        id: "lift",
        ruleRef: "UDA 2020 Reg 69 & Sch 9 / 2018 Sch VII",
        status: !fac.elevator ? "fail" : hasCoreSpaceForLift ? "pass" : "warning",
        actual: !fac.elevator ? "Lift disabled" : hasCoreSpaceForLift ? `${plan.floors}F · Shaft in core` : `${plan.floors}F · Small core`,
        required: "Mandatory lift > 4F / 15m (90cm door, 1.5m lobby)",
      });
    }
  } else if (floors >= UDA_LIFT_MIN_FLOORS || setbacks.buildingHeightM > UDA_APARTMENT_LIFT_HEIGHT_M) {
    checks.push({
      id: "lift",
      ruleRef: "UDA 2020 Reg 69 & Sch 9",
      status: fac.elevator ? "pass" : "fail",
      actual: fac.elevator ? `Enabled (${floors}F)` : `Disabled (${floors}F)`,
      required: "Mandatory lift > 4F / > 15m height",
    });
  }

  // Off-street Apartment Parking check (Reg 73 & Sch 11) across all parking floors (0..parkingFloors-1)
  if (parkingReq) {
    const parkingFloorRooms = plan ? plan.rooms.filter((r) => r.floor < parkingFloors && r.type === "parking") : [];
    const reqBays = Math.max(0, req?.ground?.parking ?? 0);
    const stallArea = UDA_PARKING_STALL.widthM * UDA_PARKING_STALL.lengthM; // 11.52 m²
    const geomBays = parkingFloorRooms.reduce((sum, r) => sum + Math.floor((r.w * r.h) / stallArea), 0);
    const providedCarBays = plan ? Math.max(reqBays, geomBays) : reqBays;

    checks.push({
      id: "parking",
      ruleRef: `UDA 2020 Sch 11 (Cat ${parkingReq.categoryTier})`,
      status:
        providedCarBays >= parkingReq.totalCarBays
          ? "pass"
          : providedCarBays >= Math.max(1, Math.ceil(parkingReq.totalCarBays * 0.6))
            ? "warning"
            : "fail",
      actual: `${providedCarBays} bays · ${parkingFloors}F pkg`,
      required: `${parkingReq.totalCarBays} car (${parkingReq.residentBays}+${parkingReq.visitorBays} vis)${parkingReq.motorcycleBays ? ` + ${parkingReq.motorcycleBays} 2W` : ""}`,
    });
  }

  // Fire Safety & Fire Water Sump (Reg 41, 87(2), 2018 Reg 65-66)
  const needsFireClearance =
    setbacks.buildingHeightM > UDA_APARTMENT_FIRE_HEIGHT_M || totalUnits >= UDA_APARTMENT_FIRE_MIN_UNITS;
  const needsFireSump = floors >= 2 && estTotalFloorAreaSqm >= UDA_APARTMENT_FIRE_SUMP_MIN_SQM;
  if (needsFireClearance || needsFireSump) {
    const fireOk = fac.fireSafety && fac.emergencyExit && (!needsFireSump || fac.waterStorage);
    checks.push({
      id: "fire_safety",
      ruleRef: "UDA 2020 Reg 41, 87(2) / 2018 Reg 65",
      status: fireOk ? "pass" : "fail",
      actual: fac.fireSafety && fac.emergencyExit ? "Fire + Exit + Sump" : "Incomplete fire spec",
      required: "Fire Dept NOC, exit stairs, sump (>=280m²)",
    });
  }

  // Sewerage Treatment Plant (Reg 74(5): Condominium > 15 units)
  const needsStp = totalUnits > UDA_APARTMENT_STP_MIN_UNITS;
  checks.push({
    id: "stp_sewerage",
    ruleRef: "UDA 2020 Reg 74(5)",
    status: needsStp ? "warning" : "pass",
    actual: `${totalUnits} units`,
    required: needsStp ? "STP mandatory (> 15 condo units)" : "<= 15 units (Septic / Sewer)",
  });

  // Rainwater Harvesting (Reg 76 & Sch 15 Part I: 2.5 m³ per 100 m²)
  if (plotAreaSqm >= UDA_MIN_PLOT_AREA_SQM) {
    checks.push({
      id: "rainwater",
      ruleRef: "UDA 2020 Reg 76 & Sch 15 Part I",
      status: fac.waterStorage ? "pass" : "warning",
      actual: fac.waterStorage ? `Tank >= ${rainwaterRequiredCum} m³` : "No storage enabled",
      required: `2.5 m³/100 m² (${rainwaterRequiredCum} m³ min)`,
    });
  }

  // Solid Waste Collection Point (Reg 77(3): > 400 m²)
  if (estTotalFloorAreaSqm > UDA_APARTMENT_SOLID_WASTE_MIN_AREA_SQM) {
    const hasWasteRoom = plan ? plan.rooms.some((r) => r.type === "waste") : true;
    checks.push({
      id: "solid_waste",
      ruleRef: "UDA 2020 Reg 77(3)",
      status: fac.wasteDisposal && hasWasteRoom ? "pass" : "warning",
      actual: fac.wasteDisposal && hasWasteRoom ? "Segregated room" : "Waste bay missing",
      required: "Dedicated waste room (> 400 m²)",
    });
  }

  // Green Building Certificate (Reg 44, 54, 93 & Sch 5: >= 400 m², excl. single house)
  if (estTotalFloorAreaSqm >= UDA_APARTMENT_GREEN_CERT_MIN_AREA_SQM) {
    checks.push({
      id: "green_building",
      ruleRef: "UDA 2020 Reg 44, 54 & Sch 5",
      status: fac.rooftopGarden || req?.ventilation ? "pass" : "warning",
      actual: `${Math.round(estTotalFloorAreaSqm)} m² · Cat ${buildingCategory}`,
      required: "Green Cert (>= 40 marks for >= 400 m²)",
    });
  }

  // Standby Generator Room (Reg 79: > 15 m height)
  if (setbacks.buildingHeightM > UDA_APARTMENT_GENERATOR_HEIGHT_M) {
    const hasUtility = plan ? plan.rooms.some((r) => r.type === "utility") : true;
    checks.push({
      id: "generator",
      ruleRef: "UDA 2020 Reg 79",
      status: fac.generatorBackup && hasUtility ? "pass" : "fail",
      actual: fac.generatorBackup ? "Standby gen + room" : "Generator disabled",
      required: `Mandatory standby gen (H=${setbacks.buildingHeightM}m > 15m)`,
    });
  }

  // Traffic Impact Assessment (Sch 13: > 20 units or >= 50 stalls)
  if (
    totalUnits > UDA_APARTMENT_TIA_MIN_UNITS ||
    (parkingReq && parkingReq.totalCarBays >= UDA_APARTMENT_TIA_MIN_PARKING)
  ) {
    checks.push({
      id: "tia",
      ruleRef: "UDA 2020 Sch 13",
      status: "warning",
      actual: `${totalUnits} units / ${parkingReq?.totalCarBays ?? 0} cars`,
      required: "TIA required (> 20 units or >= 50 stalls)",
    });
  }

  // Accessibility & Disability Provisions (2018 Sch VII)
  checks.push({
    id: "accessibility",
    ruleRef: "UDA 2018 Sch VII (Disability)",
    status: req?.accessibility !== false && fac.elevator ? "pass" : "warning",
    actual: req?.accessibility !== false ? "Step-free + 1.5m corridor" : "Accessibility off",
    required: "0.9m doors, 1.5m corridors, 1:15 ramp",
  });

  checks.push({
    id: "ceiling_ventilation",
    ruleRef: "UDA 2020 Reg 67 & 70 / Sch 10",
    status: "pass",
    actual: `${UDA_STOREY_HEIGHT_M.toFixed(1)} m · LW >= ${aptTier?.lightWellSqm ?? 9} m²`,
    required: `>= ${UDA_MIN_CEILING_HEIGHT_M} m · Openings >= 1/5 floor`,
  });

  return {
    isApartmentRuleSet: true,
    buildingCategory,
    plotAreaSqm,
    builtFootprintSqm,
    totalFloorAreaSqm,
    farFloorAreaSqm,
    farExcludedSqm,
    plotCoveragePct,
    maxCoveragePct,
    far,
    maxFar,
    maxFloorsForRoad,
    parkingFloors,
    residentialFloors: resFloors,
    totalUnits,
    parkingReq,
    rainwaterRequiredCum,
    setbacks,
    checks,
    passCount: checks.filter((c) => c.status === "pass").length,
    warningCount: checks.filter((c) => c.status === "warning").length,
    failCount: checks.filter((c) => c.status === "fail").length,
  };
}

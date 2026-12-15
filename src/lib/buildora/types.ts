import type { DesignStyleId } from "./design-styles";

export type LengthUnit = "m" | "ft";
export type ProjectCategory = "house" | "apartment";

export const MIN_FLOORS = 1;
export const MAX_FLOORS = 20;
export const MIN_APARTMENT_FLOORS = 5;
export const MAX_APARTMENT_FLOORS = 20;
export const MIN_PARKING_FLOORS = 1;
export const MAX_PARKING_FLOORS = 3;

export function effectiveMinFloors(category?: ProjectCategory): number {
  return category === "apartment" ? MIN_APARTMENT_FLOORS : MIN_FLOORS;
}

export function effectiveMaxFloors(category?: ProjectCategory): number {
  return category === "apartment" ? MAX_APARTMENT_FLOORS : MAX_FLOORS;
}

export function effectiveParkingFloors(floors: number, parkingFloors?: number): number {
  const safeFloors = Math.max(2, Math.round(floors || MIN_APARTMENT_FLOORS));
  const maxPossible = Math.max(MIN_PARKING_FLOORS, Math.min(MAX_PARKING_FLOORS, safeFloors - 1));
  return Math.max(MIN_PARKING_FLOORS, Math.min(maxPossible, Math.round(parkingFloors ?? MIN_PARKING_FLOORS)));
}

export type FinishLevel = "basic" | "standard" | "luxury";

export function normalizeFinishLevel(level?: string | null): FinishLevel {
  if (level === "basic" || level === "luxury") return level;
  return "standard"; // treats "standard" and legacy "premium" as Standard / Mid-Range
}

export interface ApartmentFacilities {
  elevator: boolean;
  emergencyExit: boolean;
  securityRoom: boolean;
  cctvSystem: boolean;
  fireSafety: boolean;
  waterStorage: boolean;
  generatorBackup: boolean;
  wasteDisposal: boolean;
  rooftopGarden: boolean;
  swimmingPool: boolean;
  gym: boolean;
}

export const DEFAULT_APARTMENT_FACILITIES: ApartmentFacilities = {
  elevator: true,
  emergencyExit: true,
  securityRoom: true,
  cctvSystem: true,
  fireSafety: true,
  waterStorage: true,
  generatorBackup: true,
  wasteDisposal: true,
  rooftopGarden: true,
  swimmingPool: false,
  gym: true,
};

export interface Land {
  width: number; // metres (canonical)
  length: number; // metres (canonical)
  shape: "rectangle" | "square" | "l-shaped" | "custom";
  orientation: "N" | "E" | "S" | "W";
  roadSide: "front" | "left" | "right" | "rear";
  roadWidth: number; // metres
  location: string;
  district: string;
  terrain: "flat" | "gentle" | "steep";
  slope: number; // percent
  soil: string;
  existingStructures: string;
  restrictions: string;
  /** L-shape cut-out in metres from the rear-right corner */
  cutWidth?: number;
  cutLength?: number;
}

export interface Requirements {
  category?: ProjectCategory;
  apartmentsPerFloor?: number;
  parkingFloors?: number;
  apartmentFacilities?: ApartmentFacilities;
  houseType: string;
  floors: number;
  style: string;
  budget: number; // LKR
  completionMonths: number;
  ground: Record<string, number>;
  upper: Record<string, number>;
  openKitchen: boolean;
  garden: boolean;
  naturalLight: boolean;
  ventilation: boolean;
  accessibility: boolean;
  privacy: "low" | "medium" | "high";
  notes: string;
}

export interface Room {
  id: string;
  type: string;
  name: string;
  floor: number;
  unit?: number; // 1-based apartment index on typical residential floors
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Plan {
  id: string;
  name: string;
  description: string;
  floors: number;
  unitsPerFloor?: number;
  parkingFloors?: number;
  footprint: { x: number; y: number; w: number; h: number };
  rooms: Room[];
}

export type CeilingDesign = "flat_gypsum" | "recessed_cove" | "timber_slats" | "exposed_concrete";
export type KitchenCabinetDesign = "modern_matte" | "teak_shaker" | "two_tone_gloss";
export type FurnitureStyleOption = "modern_minimalist" | "tropical_teak" | "contemporary_soft";
export type LightingDesignOption = "warm_cove" | "daylight_led" | "pendant_accent";
export type DoorWindowDesignOption = "anodized_aluminum" | "timber_louvre" | "upvc_double_glazed";

export interface Finishes {
  designStyle?: DesignStyleId;
  level: FinishLevel;
  wall: string;
  interiorWall?: string;
  furniture?: boolean;
  floorMaterial?: "wood" | "tile";
  roof: string;
  floor: string;
  roofType: "flat" | "pitched";
  ceilingDesign?: CeilingDesign;
  kitchenCabinet?: KitchenCabinetDesign;
  furnitureStyle?: FurnitureStyleOption;
  lightingDesign?: LightingDesignOption;
  doorWindowDesign?: DoorWindowDesignOption;
}

export const DEFAULT_LAND: Land = {
  width: 15,
  length: 25,
  shape: "rectangle",
  orientation: "N",
  roadSide: "front",
  roadWidth: 6,
  location: "",
  district: "Colombo",
  terrain: "flat",
  slope: 0,
  soil: "",
  existingStructures: "",
  restrictions: "",
};

export const DEFAULT_REQ: Requirements = {
  houseType: "Single family home",
  floors: 2,
  style: "Modern tropical",
  budget: 25000000,
  completionMonths: 12,
  ground: { living: 1, dining: 1, kitchen: 1, bedroom: 1, bathroom: 1, parking: 1, staircase: 1, store: 0, guest: 0, study: 0 },
  upper: { master: 1, bedroom: 2, attached_bath: 2, family: 1, balcony: 1, study: 0, prayer: 0, laundry: 0 },
  openKitchen: true,
  garden: true,
  naturalLight: true,
  ventilation: true,
  accessibility: false,
  privacy: "medium",
  notes: "",
};

export const DEFAULT_APARTMENT_REQ: Requirements = {
  category: "apartment",
  apartmentsPerFloor: 2,
  parkingFloors: 1,
  apartmentFacilities: { ...DEFAULT_APARTMENT_FACILITIES },
  houseType: "Mid/High-rise Apartment",
  floors: 5,
  style: "Modern",
  budget: 145000000,
  completionMonths: 24,
  ground: { parking: 6, lobby: 1, security: 1, utility: 1, waste: 1, store: 1, staircase: 1 },
  upper: { living: 1, dining: 1, kitchen: 1, master: 1, bedroom: 2, attached_bath: 1, bathroom: 1, balcony: 1, laundry: 1, store: 1, study: 0 },
  openKitchen: true,
  garden: false,
  naturalLight: true,
  ventilation: true,
  accessibility: true,
  privacy: "high",
  notes: "",
};

export function switchRequirementsCategory(req: Requirements, next: ProjectCategory): Requirements {
  const current: ProjectCategory = req.category === "apartment" ? "apartment" : "house";
  if (current === next) return req;
  if (next === "apartment") {
    const clampedFloors = Math.max(
      MIN_APARTMENT_FLOORS,
      Math.min(MAX_APARTMENT_FLOORS, req.floors >= MIN_APARTMENT_FLOORS ? req.floors : DEFAULT_APARTMENT_REQ.floors),
    );
    return {
      ...req,
      category: "apartment",
      apartmentsPerFloor: Math.max(1, Math.min(6, req.apartmentsPerFloor ?? DEFAULT_APARTMENT_REQ.apartmentsPerFloor ?? 2)),
      parkingFloors: effectiveParkingFloors(clampedFloors, req.parkingFloors),
      apartmentFacilities: { ...DEFAULT_APARTMENT_FACILITIES, ...(req.apartmentFacilities ?? {}) },
      houseType: DEFAULT_APARTMENT_REQ.houseType,
      floors: clampedFloors,
      budget: req.budget === DEFAULT_REQ.budget ? DEFAULT_APARTMENT_REQ.budget : req.budget,
      completionMonths: req.completionMonths === DEFAULT_REQ.completionMonths ? DEFAULT_APARTMENT_REQ.completionMonths : req.completionMonths,
      ground: {
        parking: Math.max(DEFAULT_APARTMENT_REQ.ground.parking, req.ground.parking || 0),
        lobby: Math.max(1, req.ground.lobby || DEFAULT_APARTMENT_REQ.ground.lobby),
        security: Math.max(1, req.ground.security ?? 1),
        utility: Math.max(1, req.ground.utility ?? 1),
        waste: Math.max(1, req.ground.waste ?? 1),
        store: req.ground.store ?? DEFAULT_APARTMENT_REQ.ground.store,
        staircase: 1,
      },
      upper: {
        ...DEFAULT_APARTMENT_REQ.upper,
        master: req.upper.master ?? DEFAULT_APARTMENT_REQ.upper.master,
        bedroom: req.upper.bedroom ?? DEFAULT_APARTMENT_REQ.upper.bedroom,
        attached_bath: req.upper.attached_bath ?? DEFAULT_APARTMENT_REQ.upper.attached_bath,
        balcony: Math.max(1, req.upper.balcony ?? DEFAULT_APARTMENT_REQ.upper.balcony),
        study: req.upper.study ?? 0,
        laundry: Math.max(1, req.upper.laundry ?? 1),
        store: req.upper.store ?? 1,
      },
    };
  }
  return {
    ...req,
    category: "house",
    houseType: DEFAULT_REQ.houseType,
    floors: Math.max(MIN_FLOORS, Math.min(MAX_FLOORS, req.floors || DEFAULT_REQ.floors)),
    ground: {
      ...DEFAULT_REQ.ground,
      parking: Math.min(2, Math.max(0, req.ground.parking ?? DEFAULT_REQ.ground.parking)),
      staircase: req.floors > 1 ? 1 : 0,
    },
    upper: {
      ...DEFAULT_REQ.upper,
      master: req.upper.master ?? DEFAULT_REQ.upper.master,
      bedroom: req.upper.bedroom ?? DEFAULT_REQ.upper.bedroom,
      attached_bath: req.upper.attached_bath ?? DEFAULT_REQ.upper.attached_bath,
      balcony: req.upper.balcony ?? DEFAULT_REQ.upper.balcony,
    },
  };
}

export const DEFAULT_FINISHES: Finishes = {
  designStyle: "urban_brick_terrace",
  level: "standard",
  wall: "#ece9e2",
  interiorWall: "#f6f3ec",
  roof: "#3c4046",
  floor: "#cbb596",
  floorMaterial: "tile",
  roofType: "flat",
  ceilingDesign: "recessed_cove",
  kitchenCabinet: "modern_matte",
  furnitureStyle: "modern_minimalist",
  lightingDesign: "warm_cove",
  doorWindowDesign: "anodized_aluminum",
};

export const DISTRICTS = [
  "Colombo","Gampaha","Kalutara","Kandy","Matale","Nuwara Eliya","Galle","Matara","Hambantota","Jaffna",
  "Kilinochchi","Mannar","Vavuniya","Mullaitivu","Batticaloa","Ampara","Trincomalee","Kurunegala","Puttalam",
  "Anuradhapura","Polonnaruwa","Badulla","Monaragala","Ratnapura","Kegalle",
];

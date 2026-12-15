import type { Estimate } from "./cost";
import { UDA_STOREY_HEIGHT_M, evaluateUdaCompliance } from "./uda-regulations";
import { sqmToPerch, sqmToSqft } from "./units";
import {
  DEFAULT_APARTMENT_FACILITIES,
  effectiveParkingFloors,
  type ApartmentFacilities,
  type Finishes,
  type Land,
  type Plan,
  type Requirements,
} from "./types";

export interface FloorScheduleEntry {
  floorLabel: string;
  use: string;
  unitsCount: number;
  floorAreaSqm: number;
  notes: string;
}

export interface RoomDimensionRow {
  name: string;
  type: string;
  widthM: number;
  depthM: number;
  areaSqm: number;
  areaSqft: number;
}

export interface MaterialEstimateRow {
  key: string;
  material: string;
  quantity: string;
  spec: string;
}

export interface ArchitecturalProposal {
  buildingType: string;
  district: string;
  floors: number;
  parkingFloors: number;
  residentialFloors: number;
  unitsPerFloor: number;
  totalApartments: number;
  buildingHeightM: number;
  plotAreaSqm: number;
  plotAreaPerches: number;
  totalFloorAreaSqm: number;
  totalFloorAreaSqft: number;
  typicalUnitAreaSqm: number;
  typicalUnitAreaSqft: number;
  estimatedCostLkr: number;
  costPerApartmentLkr: number;
  activeFacilities: string[];
  floorSchedule: FloorScheduleEntry[];
  unitRooms: RoomDimensionRow[];
  materials: MaterialEstimateRow[];
  sriLankaNotes: string[];
  structuralDisclaimer: string;
}

export function buildArchitecturalProposal(
  land: Land,
  req: Requirements,
  plan: Plan,
  finishes: Finishes,
  est: Estimate,
): ArchitecturalProposal {
  const isApartment = req.category === "apartment";
  const floors = Math.max(1, plan.floors || req.floors || 1);
  const parkingFloors = isApartment ? effectiveParkingFloors(floors, plan.parkingFloors ?? req.parkingFloors) : 0;
  const residentialFloors = isApartment ? Math.max(1, floors - parkingFloors) : floors;
  const unitsPerFloor = isApartment ? Math.max(1, plan.unitsPerFloor ?? req.apartmentsPerFloor ?? 2) : 1;
  const totalApartments = isApartment ? residentialFloors * unitsPerFloor : 1;
  const uda = evaluateUdaCompliance(land, req, plan);
  const fac: ApartmentFacilities = { ...DEFAULT_APARTMENT_FACILITIES, ...(req.apartmentFacilities ?? {}) };

  const groundRooms = plan.rooms.filter((r) => r.floor === 0);
  const upperParkingRooms = parkingFloors > 1 ? plan.rooms.filter((r) => r.floor > 0 && r.floor < parkingFloors) : [];
  const firstResFloor = isApartment ? parkingFloors : 0;
  const firstResRooms = plan.rooms.filter((r) => r.floor === firstResFloor);
  const unit1Rooms = isApartment
    ? firstResRooms.filter((r) => r.unit === 1 || (!r.unit && r.type !== "staircase"))
    : plan.rooms.filter((r) => r.type !== "staircase");

  const unitRooms: RoomDimensionRow[] = (unit1Rooms.length ? unit1Rooms : firstResRooms)
    .filter((r) => r.type !== "staircase")
    .map((r) => {
      const areaSqm = Math.round(r.w * r.h * 10) / 10;
      return {
        name: r.name,
        type: r.type,
        widthM: r.w,
        depthM: r.h,
        areaSqm,
        areaSqft: Math.round(sqmToSqft(areaSqm)),
      };
    });

  const typicalUnitAreaSqm = Math.round(unitRooms.reduce((s, r) => s + r.areaSqm, 0) * 10) / 10;
  const typicalUnitAreaSqft = Math.round(sqmToSqft(typicalUnitAreaSqm));
  const footprintSqm = Math.round(plan.footprint.w * plan.footprint.h * 10) / 10;

  const floorSchedule: FloorScheduleEntry[] = [];
  if (isApartment) {
    const parkingBays = Math.max(1, req.ground.parking ?? 6);
    const level0Bays = Math.max(1, Math.ceil(parkingBays / parkingFloors));
    floorSchedule.push({
      floorLabel: "Ground Floor (Level 0)",
      use: parkingFloors > 1 ? "Entry Lobby, Services & Parking (Level 0)" : "Parking, Lobby & Core Services",
      unitsCount: 0,
      floorAreaSqm: Math.round(groundRooms.reduce((s, r) => s + r.w * r.h, 0) * 10) / 10 || footprintSqm,
      notes: `${parkingFloors > 1 ? level0Bays : parkingBays} covered parking bays, entry lobby${fac.securityRoom ? ", security room" : ""}${fac.wasteDisposal ? ", waste room" : ""}${fac.generatorBackup ? ", generator & pump bay" : ""}`,
    });

    if (parkingFloors > 1) {
      const upperDeckBays = Math.max(1, parkingBays - level0Bays);
      floorSchedule.push({
        floorLabel: parkingFloors === 2 ? "Parking Floor (Level 1)" : `Parking Floors (Levels 1 – ${parkingFloors - 1})`,
        use: "Multi-Level Covered Parking Deck",
        unitsCount: 0,
        floorAreaSqm: Math.round(upperParkingRooms.reduce((s, r) => s + r.w * r.h, 0) * 10) / 10 || footprintSqm * (parkingFloors - 1),
        notes: `${upperDeckBays} covered parking bays across ${parkingFloors - 1} podium level${parkingFloors - 1 > 1 ? "s" : ""} + driveway ramp & core`,
      });
    }

    if (residentialFloors > 0) {
      floorSchedule.push({
        floorLabel: residentialFloors === 1 ? `Floor ${parkingFloors}` : `Floors ${parkingFloors} – ${floors - 1}`,
        use: "Typical Residential Floors (Identical Layout)",
        unitsCount: unitsPerFloor,
        floorAreaSqm: Math.round(firstResRooms.reduce((s, r) => s + r.w * r.h, 0) * 10) / 10 || footprintSqm,
        notes: `${unitsPerFloor} apartment${unitsPerFloor > 1 ? "s" : ""}/floor × ~${typicalUnitAreaSqft.toLocaleString()} sq ft (${totalApartments} units total) + aligned stair${fac.elevator ? " & lift core" : ""}`,
      });
    }

    const roofItems: string[] = [];
    if (fac.rooftopGarden) roofItems.push("Rooftop garden & shaded pergola");
    if (fac.swimmingPool) roofItems.push("Skylight / rooftop plunge pool deck");
    if (fac.gym) roofItems.push("Residents gym pavilion");
    if (fac.waterStorage) roofItems.push("Overhead sump & rainwater storage");
    if (roofItems.length > 0) {
      floorSchedule.push({
        floorLabel: `Roof Terrace (Level ${floors})`,
        use: "Common Rooftop Amenities & Tank Deck",
        unitsCount: 0,
        floorAreaSqm: footprintSqm,
        notes: roofItems.join(", "),
      });
    }
  } else {
    for (let f = 0; f < floors; f++) {
      const fr = plan.rooms.filter((r) => r.floor === f);
      floorSchedule.push({
        floorLabel: f === 0 ? "Ground Floor" : `Floor ${f}`,
        use: f === 0 ? "Living, Kitchen & Ground Suite" : "Private Bedrooms & Family Zone",
        unitsCount: 1,
        floorAreaSqm: Math.round(fr.reduce((s, r) => s + r.w * r.h, 0) * 10) / 10 || footprintSqm,
        notes: fr.map((r) => r.name).join(", "),
      });
    }
  }

  const activeFacilities: string[] = [];
  if (isApartment) {
    if (fac.elevator) activeFacilities.push("Passenger Elevator");
    if (fac.emergencyExit) activeFacilities.push("Fire Emergency Staircase & Exit");
    if (fac.securityRoom) activeFacilities.push("24/7 Security Room");
    if (fac.cctvSystem) activeFacilities.push("CCTV Surveillance System");
    if (fac.fireSafety) activeFacilities.push("Fire Hydrant, Alarms & Extinguishers");
    if (fac.waterStorage) activeFacilities.push("Dual Sump + Overhead Water Tanks");
    if (fac.generatorBackup) activeFacilities.push("Standby Diesel Generator");
    if (fac.wasteDisposal) activeFacilities.push("Segregated Waste Chute / Room");
    if (fac.rooftopGarden) activeFacilities.push("Rooftop Garden");
    if (fac.swimmingPool) activeFacilities.push("Swimming Pool Deck");
    if (fac.gym) activeFacilities.push("Residents Gym");
  }

  // Extract material estimates derived proportionally from BOQ quantities
  const findQty = (k: string) => est.lines.find((l) => l.key === k)?.qty ?? 0;
  const concreteM3 = findQty("concrete");
  const steelKg = findQty("steel");
  const masonryM3 = findQty("masonry");
  const plasterM2 = findQty("plaster");
  const floorM2 = findQty("floor");
  const doorsCount = Math.round(findQty("doors"));
  const windowsCount = Math.round(findQty("windows"));

  const cementBags = Math.max(40, Math.round(concreteM3 * 7.2 + masonryM3 * 2.1 + plasterM2 * 0.22));
  const sandCubes = Math.max(5, Math.round((concreteM3 * 0.45 + masonryM3 * 0.35 + plasterM2 * 0.022) / 2.83));
  const metalAggregateCubes = Math.max(4, Math.round((concreteM3 * 0.88) / 2.83));
  const blockCount = Math.max(500, Math.round(masonryM3 * 45));
  const paintLitres = Math.max(40, Math.round(plasterM2 * 0.24));
  const waterLitres = isApartment ? Math.max(10000, totalApartments * 1500) : Math.max(2000, floors * 1500);
  const generatorKva = isApartment ? Math.max(30, totalApartments * 4 + (fac.elevator ? 20 : 0)) : 0;

  const materials: MaterialEstimateRow[] = [
    {
      key: "cement",
      material: "Portland Cement (SLS 107 · 50kg bags)",
      quantity: `${cementBags.toLocaleString()} bags`,
      spec: "Grade 42.5N for RC frame & masonry",
    },
    {
      key: "steel",
      material: "Ribbed Tor Steel Reinforcement (SLS 375)",
      quantity: `${(steelKg / 1000).toFixed(1)} tonnes`,
      spec: "B500B / RB500 grade structural bars",
    },
    {
      key: "sand_metal",
      material: "Washed River Sand & 20mm Crushed Aggregate",
      quantity: `${sandCubes} / ${metalAggregateCubes} cubes`,
      spec: "Chloride-free washed sand & granite metal",
    },
    {
      key: "blocks",
      material: "Solid Cement Sand Blocks / Wire-Cut Bricks",
      quantity: `${blockCount.toLocaleString()} nos`,
      spec: "200mm exterior weather walls, 100mm internal partitions",
    },
    {
      key: "tiles",
      material: finishes.floorMaterial === "wood" ? "Engineered Timber / Wood-Look Porcelain" : "Lanka Ceramic / Homogeneous Porcelain Tiles",
      quantity: `${Math.round(floorM2 * 1.08).toLocaleString()} m²`,
      spec: "Includes 8% cutting & skirting allowance",
    },
    {
      key: "joinery",
      material: "Doors & Glazed Aluminum / Timber Windows",
      quantity: `${doorsCount} doors · ${windowsCount} windows`,
      spec: finishes.doorWindowDesign === "timber_louvre"
        ? "Treated Jack/Teak frames with monsoon louvres"
        : finishes.doorWindowDesign === "upvc_double_glazed"
          ? "Acoustic uPVC double-glazed frames"
          : "Powder-coated weather-sealed aluminum",
    },
    {
      key: "paint",
      material: "Weather-Shield Exterior & Low-VOC Interior Paint",
      quantity: `${paintLitres.toLocaleString()} litres`,
      spec: "2 coats alkali primer + 2 finish coats",
    },
    {
      key: "mep_water",
      material: isApartment ? "Water Storage & Backup Power" : "Overhead Water Storage",
      quantity: isApartment ? `${waterLitres.toLocaleString()} L · ${generatorKva} kVA gen` : `${waterLitres.toLocaleString()} L`,
      spec: "Dual-pump booster + rainwater harvesting downpipes",
    },
  ];

  const sriLankaNotes = isApartment
    ? [
        `UDA Categorization & Law: ${floors}F (${uda.setbacks.buildingHeightM}m height, ${totalApartments} units) classifies as Building Category ${uda.buildingCategory} under Apartment Ownership Law No. 11 of 1973 & CMA.`,
        `Height-Scaled Setbacks & Coverage: Front ${uda.setbacks.front}m / Rear ${uda.setbacks.rear}m / Side ${uda.setbacks.side}m open space, max ${uda.maxCoveragePct}% plot coverage, and ${uda.maxFar.toFixed(1)} FAR (excluding ${Math.round(uda.farExcludedSqm)} m² parking/service).`,
        `Parking & Access (Sch 11): Requires ${uda.parkingReq?.totalCarBays ?? totalApartments} car bays (${uda.parkingReq?.residentBays ?? totalApartments} resident + ${uda.parkingReq?.visitorBays ?? 1} visitor${uda.parkingReq?.motorcycleBays ? ` + ${uda.parkingReq.motorcycleBays} two-wheeler spaces` : ""}) with >= 6.0m collective entry/aisle.${totalApartments > 20 || (uda.parkingReq?.totalCarBays ?? 0) >= 50 ? " Traffic Impact Assessment (TIA) required (Sch 13)." : ""}`,
        `Infrastructure & Utilities: Rainwater harvesting >= ${uda.rainwaterRequiredCum} m³ (2.5 m³/100 m²), ${totalUnitsLabel(totalApartments)}, solid waste room (> 400 m²), standby generator (> 15m height), and Fire Dept clearance + fire sump.`,
        `Green Building & Accessibility: Mandatory Green Building Certification (>= 40 marks for >= 400 m²), >= 1.0m condo stairs, >= 1.5m accessible corridors, and lift shaft (Reg 69 & 2018 Sch VII).`,
      ]
    : [
        `Climate & Ventilation: Cross-ventilated dual-aspect openings and ${req.ventilation ? "ventilation shafts / wet-core stacks" : "window louvres"} designed for humid tropical airflow (${land.district} district).`,
        `Natural Daylight: Minimum 1/7 habitable window-to-floor ratio per UDA Gazette 2235/54 Reg 70; balconies buffer afternoon solar heat gain.`,
        `Monsoon Rainwater & Drainage: Sloped parapet scuppers, concealed UPVC downpipes connected to roadside storm drains, and perimeter rainwater soakaway/harvesting sump.`,
        `Local Materials & Finishes: Reinforced concrete frame suited to local aggregate, 200mm external cavity/rendered blockwork against monsoon driving rain, and ceramic/granite finishes.`,
        `UDA & Approvals: ${floors} storeys (~${uda.setbacks.buildingHeightM} m height) requires ${uda.setbacks.front}m front / ${uda.setbacks.rear}m rear / ${uda.setbacks.side}m side setbacks, ${uda.maxCoveragePct}% max coverage, and ${uda.maxFar.toFixed(1)} FAR on a ${land.roadWidth}m road.`,
      ];

  function totalUnitsLabel(units: number) {
    return units > 15 ? `Sewerage Treatment Plant (STP mandatory for ${units} > 15 units)` : `municipal sewer/septic (${units} <= 15 units)`;
  }

  return {
    buildingType: isApartment ? `Modern Residential Apartment (${req.houseType})` : req.houseType,
    district: land.district,
    floors,
    parkingFloors,
    residentialFloors,
    unitsPerFloor,
    totalApartments,
    buildingHeightM: Math.round(floors * UDA_STOREY_HEIGHT_M * 10) / 10,
    plotAreaSqm: Math.round(uda.plotAreaSqm * 10) / 10,
    plotAreaPerches: Math.round(sqmToPerch(uda.plotAreaSqm) * 100) / 100,
    totalFloorAreaSqm: Math.round(est.area * 10) / 10,
    totalFloorAreaSqft: Math.round(est.areaSqft),
    typicalUnitAreaSqm,
    typicalUnitAreaSqft,
    estimatedCostLkr: Math.round(est.total),
    costPerApartmentLkr: Math.round(est.total / Math.max(1, totalApartments)),
    activeFacilities,
    floorSchedule,
    unitRooms,
    materials,
    sriLankaNotes,
    structuralDisclaimer:
      "Preliminary architectural concept only. Does not constitute statutory or structural safety approval. Structural frame, piling/foundation, fire NOC (for buildings 5+ storeys), and final UDA/municipal drawings must be engineered, verified, and stamped by qualified Sri Lankan chartered civil/structural engineers and registered architects.",
  };
}

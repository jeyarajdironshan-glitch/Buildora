import type { Finishes, ProjectCategory } from "./types";

export type HouseDesignStyleId =
  | "urban_brick_terrace"
  | "tropical_sloped_carport"
  | "charcoal_gable_stone"
  | "classic_pavilion_carport";

export type ApartmentDesignStyleId =
  | "apt_forest_cubic"
  | "apt_stepped_pergola"
  | "apt_curved_terrace"
  | "apt_cantilever_jaali";

export type DesignStyleId = HouseDesignStyleId | ApartmentDesignStyleId;

export interface DesignStyleSpec {
  id: DesignStyleId;
  image: string;
  nameKey: string;
  descKey: string;
  roofType: Finishes["roofType"];
  defaults: {
    wall: string;
    interiorWall: string;
    roof: string;
    floor: string;
    floorMaterial: "wood" | "tile";
  };
  palette: {
    accentColor: string;
    timberColor: string;
    secondaryColor: string;
    jaaliColor: string;
  };
}

export const DESIGN_STYLES: DesignStyleSpec[] = [
  {
    id: "urban_brick_terrace",
    image: "/assets/aistudio/image_c06a8b54.png",
    nameKey: "ds_urban_brick",
    descKey: "ds_urban_brick_d",
    roofType: "flat",
    defaults: {
      wall: "#ece9e2",
      interiorWall: "#f6f3ec",
      roof: "#3c4046",
      floor: "#cbb596",
      floorMaterial: "tile",
    },
    palette: {
      accentColor: "#9c4d3b", // exposed warm red-brown brick piers
      timberColor: "#4f3222", // horizontal dark walnut timber slats
      secondaryColor: "#75787d", // charcoal parapet tower & portal trim
      jaaliColor: "#f7f5f0", // perforated geometric white jaali screen
    },
  },
  {
    id: "tropical_sloped_carport",
    image: "/assets/aistudio/image_14b684b1.png",
    nameKey: "ds_tropical_sloped",
    descKey: "ds_tropical_sloped_d",
    roofType: "flat",
    defaults: {
      wall: "#f5f2eb",
      interiorWall: "#f8f6f0",
      roof: "#23252a",
      floor: "#e3d4b8",
      floorMaterial: "tile",
    },
    palette: {
      accentColor: "#d68d1b", // warm saffron-ochre side facade wing
      timberColor: "#a47448", // exposed underside roof rafters
      secondaryColor: "#b9976c", // stacked warm sandstone feature pier
      jaaliColor: "#1d2128", // black steel rooftop picket railings
    },
  },
  {
    id: "charcoal_gable_stone",
    image: "/assets/aistudio/image_8d41fb8b.png",
    nameKey: "ds_charcoal_gable",
    descKey: "ds_charcoal_gable_d",
    roofType: "pitched",
    defaults: {
      wall: "#e4e3df",
      interiorWall: "#f1f0ec",
      roof: "#25282e",
      floor: "#a6a097",
      floorMaterial: "wood",
    },
    palette: {
      accentColor: "#50555c", // dry-stack dark granite stone feature tower
      timberColor: "#7c5439", // warm teak soffit under A-frame gable
      secondaryColor: "#2d3138", // charcoal ground garage frame
      jaaliColor: "#356834", // elevated terrace planter foliage
    },
  },
  {
    id: "classic_pavilion_carport",
    image: "/assets/aistudio/image_90d08c7e.png",
    nameKey: "ds_classic_pavilion",
    descKey: "ds_classic_pavilion_d",
    roofType: "pitched",
    defaults: {
      wall: "#f8f7f3",
      interiorWall: "#faf9f5",
      roof: "#b33030", // crimson terracotta ribbed gable roof
      floor: "#d8cbb5",
      floorMaterial: "tile",
    },
    palette: {
      accentColor: "#8e4d3a", // terracotta brick porch pier accents
      timberColor: "#6d3b22", // mahogany glazed French door & windows
      secondaryColor: "#d7dbe0", // plinth base & classic porch columns
      jaaliColor: "#b33030",
    },
  },
];

export const APARTMENT_DESIGN_STYLES: DesignStyleSpec[] = [
  {
    id: "apt_forest_cubic",
    image: "/assets/aistudio/image_4da3bfc2.png",
    nameKey: "ds_apt_forest_cubic",
    descKey: "ds_apt_forest_cubic_d",
    roofType: "flat",
    defaults: {
      wall: "#eaf5fa",
      interiorWall: "#f5f7f8",
      roof: "#1f352e",
      floor: "#d3c6b2",
      floorMaterial: "tile",
    },
    palette: {
      accentColor: "#1d332c", // deep emerald-charcoal structural tower & wings
      timberColor: "#d9b46c", // warm backlit gold perforated vertical jaali strips
      secondaryColor: "#465e57", // muted sage-slate recessed facade bays
      jaaliColor: "#d6eef8", // crisp ice-white interlocking cubic balcony frames
    },
  },
  {
    id: "apt_stepped_pergola",
    image: "/assets/aistudio/image_357ac7f5.png",
    nameKey: "ds_apt_stepped_pergola",
    descKey: "ds_apt_stepped_pergola_d",
    roofType: "flat",
    defaults: {
      wall: "#f7f7f5",
      interiorWall: "#f9f8f4",
      roof: "#2f3238",
      floor: "#cbb9a1",
      floorMaterial: "tile",
    },
    palette: {
      accentColor: "#6d5547", // warm dark walnut/taupe spandrel & recessed wall panels
      timberColor: "#332a26", // dark bronze vertical structural mullions
      secondaryColor: "#f7f7f5", // crisp white stepped architectural portal frames
      jaaliColor: "#4d7738", // horizontal balcony planter ledge foliage
    },
  },
  {
    id: "apt_curved_terrace",
    image: "/assets/aistudio/image_305e9946.png",
    nameKey: "ds_apt_curved",
    descKey: "ds_apt_curved_d",
    roofType: "flat",
    defaults: {
      wall: "#f4f3ef",
      interiorWall: "#f8f7f3",
      roof: "#34383f",
      floor: "#cbb89d",
      floorMaterial: "tile",
    },
    palette: {
      accentColor: "#33373e", // vertical dark charcoal structural fins & roof fascia
      timberColor: "#b87a42", // warm cedar recessed balcony soffits & walls
      secondaryColor: "#e8e6e0", // crisp cantilevered concrete balcony slabs
      jaaliColor: "#cde5ef", // frameless clear glass balustrades & stair curtain wall
    },
  },
  {
    id: "apt_cantilever_jaali",
    image: "/assets/aistudio/image_00dce8de.png",
    nameKey: "ds_apt_cantilever",
    descKey: "ds_apt_cantilever_d",
    roofType: "flat",
    defaults: {
      wall: "#eae8e3",
      interiorWall: "#f5f3ee",
      roof: "#2b2f36",
      floor: "#bfa88c",
      floorMaterial: "tile",
    },
    palette: {
      accentColor: "#9c562c", // horizontal teak timber portal wall cladding
      timberColor: "#824523", // diamond geometric bronze/timber jaali lattice
      secondaryColor: "#3a3e45", // dark fluted vertical metal louver panels
      jaaliColor: "#466e39", // balcony planter trough greenery
    },
  },
];

export const DEFAULT_DESIGN_STYLE: DesignStyleId = "urban_brick_terrace";
export const DEFAULT_APARTMENT_DESIGN_STYLE: ApartmentDesignStyleId = "apt_forest_cubic";

export function isApartmentDesignStyle(id?: string | null): id is ApartmentDesignStyleId {
  return (
    id === "apt_forest_cubic" ||
    id === "apt_stepped_pergola" ||
    id === "apt_curved_terrace" ||
    id === "apt_cantilever_jaali"
  );
}

export function stylesForCategory(category?: ProjectCategory): DesignStyleSpec[] {
  return category === "apartment" ? APARTMENT_DESIGN_STYLES : DESIGN_STYLES;
}

export function resolveDesignStyle(id?: string | null, category?: ProjectCategory): DesignStyleSpec {
  if (category === "apartment") {
    return APARTMENT_DESIGN_STYLES.find((s) => s.id === id) ?? APARTMENT_DESIGN_STYLES[0];
  }
  return (
    APARTMENT_DESIGN_STYLES.find((s) => s.id === id) ??
    DESIGN_STYLES.find((s) => s.id === id) ??
    DESIGN_STYLES[0]
  );
}

export function applyDesignStyleToFinishes(current: Finishes, id: DesignStyleId): Finishes {
  const spec = resolveDesignStyle(id);
  return {
    ...current,
    designStyle: spec.id,
    roofType: spec.roofType,
    wall: spec.defaults.wall,
    interiorWall: spec.defaults.interiorWall,
    roof: spec.defaults.roof,
    floor: spec.defaults.floor,
    floorMaterial: spec.defaults.floorMaterial,
  };
}

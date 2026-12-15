import { describe, expect, it } from "vitest";
import {
  APARTMENT_DESIGN_STYLES,
  DESIGN_STYLES,
  applyDesignStyleToFinishes,
  isApartmentDesignStyle,
  resolveDesignStyle,
  stylesForCategory,
} from "./design-styles";
import { DEFAULT_FINISHES } from "./types";

describe("architectural 3D design options", () => {
  it("provides four distinct house architectural styles backed by user reference images", () => {
    expect(DESIGN_STYLES).toHaveLength(4);
    const images = new Set(DESIGN_STYLES.map((s) => s.image));
    const ids = new Set(DESIGN_STYLES.map((s) => s.id));
    expect(images.size).toBe(4);
    expect(ids.size).toBe(4);
    for (const s of DESIGN_STYLES) {
      expect(s.image).toMatch(/^\/assets\/aistudio\/image_[a-z0-9]+\.png$/);
    }
  });

  it("provides the four uploaded apartment exterior designs separately from house plans", () => {
    expect(APARTMENT_DESIGN_STYLES).toHaveLength(4);
    expect(stylesForCategory("house")).toBe(DESIGN_STYLES);
    expect(stylesForCategory("apartment")).toBe(APARTMENT_DESIGN_STYLES);
    expect(APARTMENT_DESIGN_STYLES.map((s) => s.image)).toEqual([
      "/assets/aistudio/image_4da3bfc2.png",
      "/assets/aistudio/image_357ac7f5.png",
      "/assets/aistudio/image_305e9946.png",
      "/assets/aistudio/image_00dce8de.png",
    ]);
    expect(resolveDesignStyle("urban_brick_terrace", "apartment").id).toBe("apt_forest_cubic");
    expect(resolveDesignStyle("apt_stepped_pergola", "apartment").id).toBe("apt_stepped_pergola");
    expect(resolveDesignStyle("apt_cantilever_jaali", "apartment").id).toBe("apt_cantilever_jaali");
    expect(isApartmentDesignStyle("apt_forest_cubic")).toBe(true);
    expect(isApartmentDesignStyle("apt_stepped_pergola")).toBe(true);
    expect(isApartmentDesignStyle("apt_curved_terrace")).toBe(true);
    expect(isApartmentDesignStyle("urban_brick_terrace")).toBe(false);
  });

  it("applies style defaults cleanly while preserving finish tier", () => {
    const luxuryBase = { ...DEFAULT_FINISHES, level: "luxury" as const };
    const pavilion = applyDesignStyleToFinishes(luxuryBase, "classic_pavilion_carport");
    expect(pavilion.designStyle).toBe("classic_pavilion_carport");
    expect(pavilion.roofType).toBe("pitched");
    expect(pavilion.level).toBe("luxury");
    expect(resolveDesignStyle("unknown").id).toBe("urban_brick_terrace");

    const aptJaali = applyDesignStyleToFinishes(luxuryBase, "apt_cantilever_jaali");
    expect(aptJaali.designStyle).toBe("apt_cantilever_jaali");
    expect(aptJaali.roofType).toBe("flat");
    expect(aptJaali.level).toBe("luxury");
  });
});

import { describe, expect, it } from "vitest";
import { LANGS, MESSAGES, langFromProfile, translate } from "./i18n";
import { en } from "./i18n-messages";
import { districtName, floorLabel, planWarningText, quoteStatus, roomName } from "./i18n-domain";

describe("site languages", () => {
  it("offers English, Sinhala and Tamil", () => {
    expect(LANGS.map((l) => l.code)).toEqual(["en", "si", "ta"]);
  });
  it("has every English text translated in Sinhala and Tamil", () => {
    for (const lang of ["si", "ta"] as const) {
      for (const key of Object.keys(en) as (keyof typeof en)[]) {
        expect(MESSAGES[lang][key], `${lang}.${key}`).toBeTruthy();
      }
    }
  });
  it("maps the signup language choice to the site language", () => {
    expect(langFromProfile("Sinhala")).toBe("si");
    expect(langFromProfile("Tamil")).toBe("ta");
    expect(translate("ta", "sign_in")).toBe("உள்நுழை");
  });
  it("translates studio workspace, voice, delete project, and domain values into Tamil", () => {
    const t = (key: keyof typeof en, vars?: Record<string, string | number>) => translate("ta", key, vars);
    expect(t("land_info")).toBe("நிலத் தகவல்");
    expect(t("voice_speak")).toBe("உங்கள் தேவைகளைச் சொல்லுங்கள்");
    expect(t("delete_project")).toBe("திட்டத்தை நீக்கவும்");
    expect(t("home_3d")).toBe("உங்கள் வீடு 3D இல்");
    expect(t("continue_with_google")).toBe("Google கணக்கு மூலம் தொடரவும்");
    expect(t("theme_dark")).toBe("இருண்ட");
    expect(t("palette_terracotta")).toBe("இலங்கை டெரகோட்டா");
    expect(districtName("ta", "Colombo")).toBe("கொழும்பு");
    expect(roomName(t, "Bedroom 2")).toBe("படுக்கையறை 2");
    expect(floorLabel(t, 0)).toBe("தரை");
    expect(floorLabel(t, 1, "apartment", 3)).toBe(translate("ta", "apt_floor_n_parking", { n: 1 }));
    expect(quoteStatus(t, "submitted")).toBe("சமர்ப்பிக்கப்பட்டது");
    expect(planWarningText(t, { code: "narrow", room: "Kitchen", floor: 0 })).toContain("சமையலறை");
  });
});

import { describe, expect, it } from "vitest";
import {
  buildDirectoryInquiryPayload,
  DEFAULT_DIRECTORY_FILTER,
  filterAndSortDirectory,
  mergeDbCompaniesIntoDirectory,
  SRI_LANKA_DIRECTORY,
  validateDirectoryInquiry,
} from "./directory";

describe("Sri Lanka architects & contractors directory", () => {
  it("contains both SLIA architects and CIDA contractors across multiple Sri Lankan districts", () => {
    const architects = SRI_LANKA_DIRECTORY.filter((p) => p.role === "architect");
    const contractors = SRI_LANKA_DIRECTORY.filter((p) => p.role === "contractor");
    const districts = new Set(SRI_LANKA_DIRECTORY.map((p) => p.district));

    expect(architects.length).toBeGreaterThanOrEqual(4);
    expect(contractors.length).toBeGreaterThanOrEqual(4);
    expect(districts.has("Colombo")).toBe(true);
    expect(districts.has("Kandy")).toBe(true);
    expect(districts.has("Galle")).toBe(true);
    expect(districts.has("Jaffna")).toBe(true);
  });

  it("filters by search query across firm name, city, and credential code", () => {
    const byFirm = filterAndSortDirectory(SRI_LANKA_DIRECTORY, {
      ...DEFAULT_DIRECTORY_FILTER,
      query: "Serendib",
    });
    expect(byFirm.map((p) => p.id)).toEqual(["slia-wijeratne-colombo"]);

    const byCode = filterAndSortDirectory(SRI_LANKA_DIRECTORY, {
      ...DEFAULT_DIRECTORY_FILTER,
      query: "CIDA-C3",
    });
    expect(byCode.map((p) => p.id)).toEqual(["cida-lankabuild-colombo"]);
  });

  it("filters by role, expertise, primary/service district, and minimum rating", () => {
    const kandyArchitects = filterAndSortDirectory(SRI_LANKA_DIRECTORY, {
      ...DEFAULT_DIRECTORY_FILTER,
      role: "architect",
      district: "Kandy",
      minRating: 4.5,
    });
    expect(kandyArchitects.length).toBeGreaterThanOrEqual(1);
    expect(kandyArchitects.every((p) => p.role === "architect" && p.rating >= 4.5)).toBe(true);

    // Nuwara Eliya is served by Kandyan Ridge Architects via serviceDistricts
    const nuwaraEliya = filterAndSortDirectory(SRI_LANKA_DIRECTORY, {
      ...DEFAULT_DIRECTORY_FILTER,
      district: "Nuwara Eliya",
    });
    expect(nuwaraEliya.some((p) => p.id === "slia-kandyan-kandy")).toBe(true);

    const coastal = filterAndSortDirectory(SRI_LANKA_DIRECTORY, {
      ...DEFAULT_DIRECTORY_FILTER,
      expertise: "coastal_monsoon",
      verifiedOnly: true,
    });
    expect(coastal.length).toBeGreaterThanOrEqual(2);
    expect(coastal.every((p) => p.expertise.includes("coastal_monsoon") && p.verified)).toBe(true);
  });

  it("sorts cleanly by rating, reviews, and experience", () => {
    const byReviews = filterAndSortDirectory(SRI_LANKA_DIRECTORY, {
      ...DEFAULT_DIRECTORY_FILTER,
      sort: "reviews",
    });
    expect(byReviews[0].reviewCount).toBeGreaterThanOrEqual(byReviews[1].reviewCount);

    const byExperience = filterAndSortDirectory(SRI_LANKA_DIRECTORY, {
      ...DEFAULT_DIRECTORY_FILTER,
      sort: "experience",
    });
    expect(byExperience[0].yearsExperience).toBeGreaterThanOrEqual(byExperience[1].yearsExperience);
  });

  it("merges registered database companies without duplicating catalog entries", () => {
    const merged = mergeDbCompaniesIntoDirectory(SRI_LANKA_DIRECTORY, [
      {
        id: "user-1",
        company_name: "Ceylon Skyline Constructions",
        full_name: "Ruwan Perera",
        registration_number: "CIDA-C3-99011",
        district: "Kandy",
        service_districts: ["Kandy", "Matale"],
        bio: "Hill-country concrete & timber specialist.",
        verified: true,
        phone: "0771112233",
      },
      {
        id: "dup-1",
        company_name: "LankaBuild Turnkey Contractors",
        full_name: "Duplicate",
        registration_number: "CIDA-C3-09412",
        district: "Colombo",
        service_districts: ["Colombo"],
        bio: null,
        verified: true,
        phone: null,
      },
    ]);

    expect(merged.length).toBe(SRI_LANKA_DIRECTORY.length + 1);
    expect(merged[0].firmName).toBe("Ceylon Skyline Constructions");
    expect(merged[0].source).toBe("registered");
  });

  it("validates inquiry fields and formats target firm payload cleanly", () => {
    expect(validateDirectoryInquiry({ name: "", email: "a@b.lk", message: "Hi" })).toBe("v_name");
    expect(validateDirectoryInquiry({ name: "Amara", email: "bad-email", message: "Hi" })).toBe("v_email");
    expect(validateDirectoryInquiry({ name: "Amara", email: "amara@example.lk", message: "  " })).toBe("v_message");
    expect(validateDirectoryInquiry({ name: "Amara", email: "amara@example.lk", message: "Need plans" })).toBeNull();

    const payload = buildDirectoryInquiryPayload(SRI_LANKA_DIRECTORY[0], {
      name: "  Amara Silva ",
      email: " amara@example.lk ",
      message: " Looking for 2-storey plans in Nawala. ",
    });
    expect(payload.name).toBe("Amara Silva");
    expect(payload.email).toBe("amara@example.lk");
    expect(payload.message).toContain(SRI_LANKA_DIRECTORY[0].firmName);
    expect(payload.message).toContain(SRI_LANKA_DIRECTORY[0].registrationCode);
    expect(payload.message).toContain("Looking for 2-storey plans in Nawala.");
  });
});

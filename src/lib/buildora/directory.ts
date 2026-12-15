import { DISTRICTS } from "./types";

export type ProfessionalRole = "architect" | "contractor";

export type ExpertiseTag =
  | "tropical_modernism"
  | "uda_approvals_boq"
  | "multi_storey_structural"
  | "turnkey_residential"
  | "eco_sustainable"
  | "interior_joinery"
  | "coastal_monsoon"
  | "renovation_extensions";

export const EXPERTISE_OPTIONS: readonly ExpertiseTag[] = [
  "tropical_modernism",
  "uda_approvals_boq",
  "turnkey_residential",
  "multi_storey_structural",
  "eco_sustainable",
  "interior_joinery",
  "coastal_monsoon",
  "renovation_extensions",
] as const;

export interface DirectoryReview {
  id: string;
  reviewerName: string;
  district: string;
  projectSummary: string;
  rating: number;
  date: string;
}

export interface DirectoryProjectSample {
  title: string;
  location: string;
  areaSqft: number;
  year: number;
}

export interface DirectoryProfessional {
  id: string;
  name: string;
  firmName: string;
  role: ProfessionalRole;
  credentialType: "SLIA" | "CIDA" | "Verified";
  registrationCode: string;
  verified: boolean;
  district: string;
  locationCity: string;
  serviceDistricts: string[];
  expertise: ExpertiseTag[];
  rating: number;
  reviewCount: number;
  yearsExperience: number;
  completedProjects: number;
  indicativeRate: string;
  phone: string;
  email: string;
  bio: string;
  highlights: string[];
  recentProjects: DirectoryProjectSample[];
  reviews: DirectoryReview[];
  source: "catalog" | "registered";
}

export interface DirectoryFilter {
  query: string;
  role: "all" | ProfessionalRole;
  expertise: "all" | ExpertiseTag;
  district: "all" | string;
  minRating: number;
  verifiedOnly: boolean;
  sort: "rating" | "reviews" | "experience";
}

export const DEFAULT_DIRECTORY_FILTER: DirectoryFilter = {
  query: "",
  role: "all",
  expertise: "all",
  district: "all",
  minRating: 0,
  verifiedOnly: false,
  sort: "rating",
};

export interface DbCompanyProfile {
  id: string;
  company_name: string | null;
  full_name: string | null;
  registration_number: string | null;
  district: string | null;
  service_districts: string[] | null;
  bio: string | null;
  verified: boolean;
  phone: string | null;
}

export const SRI_LANKA_DIRECTORY: DirectoryProfessional[] = [
  {
    id: "slia-wijeratne-colombo",
    name: "Archt. Kavinda Wijeratne",
    firmName: "Serendib Courtyard Atelier",
    role: "architect",
    credentialType: "SLIA",
    registrationCode: "SLIA-A-1842",
    verified: true,
    district: "Colombo",
    locationCity: "Nawala, Colombo 05",
    serviceDistricts: ["Colombo", "Gampaha", "Kalutara", "Galle"],
    expertise: ["tropical_modernism", "uda_approvals_boq", "eco_sustainable"],
    rating: 4.9,
    reviewCount: 48,
    yearsExperience: 14,
    completedProjects: 64,
    indicativeRate: "4.0% – 5.5% of project cost",
    phone: "+94 11 286 4410",
    email: "studio@serendibcourtyard.lk",
    bio: "Chartered residential practice specialising in passive tropical cross-ventilation, narrow-perch urban homes, and full UDA Gazette 2235/54 compliance drawings.",
    highlights: ["Passive courtyard daylighting", "Full CMC & UDA permit package", "BIM 3D & timber detailing"],
    recentProjects: [
      { title: "12-Perch Brick Courtyard Residence", location: "Rajagiriya, Colombo", areaSqft: 2950, year: 2025 },
      { title: "Monsoon Veranda Two-Storey Home", location: "Panadura, Kalutara", areaSqft: 2420, year: 2024 },
    ],
    reviews: [
      {
        id: "r1",
        reviewerName: "Ruwan S.",
        district: "Colombo",
        projectSummary: "3-storey residence on a 7-perch Maharagama plot",
        rating: 5,
        date: "2026-03",
      },
      {
        id: "r2",
        reviewerName: "Dilani M.",
        district: "Gampaha",
        projectSummary: "Tropical modern house with natural light well",
        rating: 4.8,
        date: "2025-11",
      },
    ],
    source: "catalog",
  },
  {
    id: "cida-lankabuild-colombo",
    name: "Eng. Harsha Fernando",
    firmName: "LankaBuild Turnkey Contractors",
    role: "contractor",
    credentialType: "CIDA",
    registrationCode: "CIDA-C3-09412",
    verified: true,
    district: "Colombo",
    locationCity: "Nugegoda, Colombo",
    serviceDistricts: ["Colombo", "Gampaha", "Kalutara"],
    expertise: ["turnkey_residential", "multi_storey_structural", "interior_joinery"],
    rating: 4.8,
    reviewCount: 62,
    yearsExperience: 18,
    completedProjects: 112,
    indicativeRate: "LKR 9,800 – 16,500 / sq ft",
    phone: "+94 11 281 9034",
    email: "tenders@lankabuild.lk",
    bio: "CIDA Grade C3 residential and mid-rise builder delivering fixed-milestone BoQ contracts, in-house structural engineering, and seasoned site supervision.",
    highlights: ["CIDA C3 Registered", "12-month workmanship warranty", "Stage-certified BoQ billing"],
    recentProjects: [
      { title: "Three-Storey Family Villa", location: "Battaramulla, Colombo", areaSqft: 3800, year: 2025 },
      { title: "Duplex Townhouse Pair", location: "Wattala, Gampaha", areaSqft: 4100, year: 2024 },
    ],
    reviews: [
      {
        id: "r3",
        reviewerName: "Chathura K.",
        district: "Colombo",
        projectSummary: "Turnkey 2,850 sq ft home in Thalawathugoda",
        rating: 4.9,
        date: "2026-02",
      },
    ],
    source: "catalog",
  },
  {
    id: "slia-kandyan-kandy",
    name: "Archt. Nishadi Bandara",
    firmName: "Kandyan Ridge Architects",
    role: "architect",
    credentialType: "SLIA",
    registrationCode: "SLIA-A-2109",
    verified: true,
    district: "Kandy",
    locationCity: "Peradeniya Road, Kandy",
    serviceDistricts: ["Kandy", "Matale", "Nuwara Eliya", "Kegalle", "Kurunegala"],
    expertise: ["eco_sustainable", "multi_storey_structural", "uda_approvals_boq"],
    rating: 4.9,
    reviewCount: 39,
    yearsExperience: 12,
    completedProjects: 51,
    indicativeRate: "4.5% – 6.0% of project cost",
    phone: "+94 81 223 7718",
    email: "hello@kandyanridge.lk",
    bio: "Hill-country chartered architects experienced in contoured sloping plots, retaining structure coordination, NBRO landslide clearances, and cool timber roof design.",
    highlights: ["Sloping hill-plot engineering", "NBRO & Municipal approvals", "Low-embodied-energy masonry"],
    recentProjects: [
      { title: "Split-Level Mist Bungalow", location: "Hanthana, Kandy", areaSqft: 3150, year: 2025 },
      { title: "Tea Estate Guest Pavilion", location: "Nuwara Eliya", areaSqft: 2280, year: 2024 },
    ],
    reviews: [
      {
        id: "r4",
        reviewerName: "Tharindu P.",
        district: "Kandy",
        projectSummary: "Steep 18% slope family home in Kundasale",
        rating: 5,
        date: "2026-01",
      },
    ],
    source: "catalog",
  },
  {
    id: "cida-southerncrest-galle",
    name: "Rohan de Silva",
    firmName: "Southern Crest Constructions",
    role: "contractor",
    credentialType: "CIDA",
    registrationCode: "CIDA-C4-11805",
    verified: true,
    district: "Galle",
    locationCity: "Karapitiya, Galle",
    serviceDistricts: ["Galle", "Matara", "Hambantota", "Kalutara"],
    expertise: ["coastal_monsoon", "turnkey_residential", "renovation_extensions"],
    rating: 4.7,
    reviewCount: 44,
    yearsExperience: 15,
    completedProjects: 78,
    indicativeRate: "LKR 8,800 – 15,200 / sq ft",
    phone: "+94 91 224 5109",
    email: "build@southerncrest.lk",
    bio: "Southern coastal contractors specialising in salt-spray resistant marine-grade plastering, stainless roof anchors, heritage lime restoration, and villa builds.",
    highlights: ["Marine-grade coastal concrete", "Salt-resistant aluminum & teak", "Galle & Matara site teams"],
    recentProjects: [
      { title: "Unawatuna Coastal Pavilion", location: "Unawatuna, Galle", areaSqft: 2740, year: 2025 },
      { title: "Polhena Heritage Renovation", location: "Matara", areaSqft: 1960, year: 2024 },
    ],
    reviews: [
      {
        id: "r5",
        reviewerName: "Anushka G.",
        district: "Galle",
        projectSummary: "Two-storey coastal home in Hikkaduwa",
        rating: 4.7,
        date: "2025-12",
      },
    ],
    source: "catalog",
  },
  {
    id: "slia-jaffna-north",
    name: "Archt. Senthuran Navaratnam",
    firmName: "Palmyra Line Architects",
    role: "architect",
    credentialType: "SLIA",
    registrationCode: "SLIA-A-2394",
    verified: true,
    district: "Jaffna",
    locationCity: "Nallur, Jaffna",
    serviceDistricts: ["Jaffna", "Kilinochchi", "Mannar", "Vavuniya", "Mullaitivu"],
    expertise: ["tropical_modernism", "eco_sustainable", "interior_joinery"],
    rating: 4.8,
    reviewCount: 27,
    yearsExperience: 10,
    completedProjects: 36,
    indicativeRate: "3.5% – 5.0% of project cost",
    phone: "+94 21 222 8840",
    email: "design@palmyraline.lk",
    bio: "Northern architectural studio blending limestone thermal mass, shaded mutram inner courtyards, and contemporary jaali screens built for dry-zone heat.",
    highlights: ["Dry-zone thermal cooling", "Traditional mutram courtyards", "Bilingual Tamil & English studio"],
    recentProjects: [
      { title: "Nallur Limestone Courtyard Home", location: "Nallur, Jaffna", areaSqft: 2650, year: 2025 },
      { title: "Chavakachcheri Multi-Gen Villa", location: "Jaffna", areaSqft: 3400, year: 2024 },
    ],
    reviews: [
      {
        id: "r6",
        reviewerName: "Kajan T.",
        district: "Jaffna",
        projectSummary: "Cool courtyard retirement home near Nallur",
        rating: 4.8,
        date: "2026-04",
      },
    ],
    source: "catalog",
  },
  {
    id: "cida-wayamba-kurunegala",
    name: "Prasanna Jayasinghe",
    firmName: "Wayamba Civil & Builders",
    role: "contractor",
    credentialType: "CIDA",
    registrationCode: "CIDA-C4-14210",
    verified: true,
    district: "Kurunegala",
    locationCity: "Negombo Road, Kurunegala",
    serviceDistricts: ["Kurunegala", "Puttalam", "Kandy", "Anuradhapura", "Gampaha"],
    expertise: ["turnkey_residential", "uda_approvals_boq", "renovation_extensions"],
    rating: 4.5,
    reviewCount: 33,
    yearsExperience: 11,
    completedProjects: 58,
    indicativeRate: "LKR 7,200 – 12,800 / sq ft",
    phone: "+94 37 222 6190",
    email: "projects@wayambabuilders.lk",
    bio: "Reliable North Western builder delivering cost-transparent Basic and Standard Finish homes with locally sourced kiln brick and precision concrete framing.",
    highlights: ["Transparent itemised BoQ", "Basic & Standard finish specialists", "Rapid 8–10 month delivery"],
    recentProjects: [
      { title: "3-Bedroom Modern Bungalow", location: "Malkaduwawa, Kurunegala", areaSqft: 1850, year: 2025 },
    ],
    reviews: [
      {
        id: "r7",
        reviewerName: "Saman L.",
        district: "Kurunegala",
        projectSummary: "Single-storey family house within LKR 14M budget",
        rating: 4.5,
        date: "2025-10",
      },
    ],
    source: "catalog",
  },
  {
    id: "slia-gampaha-negombo",
    name: "Archt. Melani Rodrigo",
    firmName: "Lagoon Craft Design Lab",
    role: "architect",
    credentialType: "SLIA",
    registrationCode: "SLIA-A-2518",
    verified: true,
    district: "Gampaha",
    locationCity: "Negombo, Gampaha",
    serviceDistricts: ["Gampaha", "Colombo", "Puttalam", "Kurunegala"],
    expertise: ["coastal_monsoon", "interior_joinery", "tropical_modernism"],
    rating: 4.6,
    reviewCount: 31,
    yearsExperience: 9,
    completedProjects: 42,
    indicativeRate: "4.0% – 5.0% of project cost",
    phone: "+94 31 223 4022",
    email: "studio@lagooncraft.lk",
    bio: "Coastal & suburban design studio crafting airy sloped-carport villas, bespoke jak/teak joinery packages, and watertight monsoon overhangs.",
    highlights: ["Sloped timber-rafter roofs", "Custom pantry & wardrobe CAD", "Quick Urban Council approvals"],
    recentProjects: [
      { title: "Kochchikade Twin-Volume Villa", location: "Negombo, Gampaha", areaSqft: 2560, year: 2025 },
    ],
    reviews: [
      {
        id: "r8",
        reviewerName: "Nadeesha V.",
        district: "Gampaha",
        projectSummary: "3-bedroom coastal carport home in Ja-Ela",
        rating: 4.6,
        date: "2026-02",
      },
    ],
    source: "catalog",
  },
  {
    id: "cida-metro-colombo",
    name: "Eng. Tharaka Gunasekara",
    firmName: "MetroStruct High-Rise & Homes",
    role: "contractor",
    credentialType: "CIDA",
    registrationCode: "CIDA-C2-06118",
    verified: true,
    district: "Colombo",
    locationCity: "Colombo 07, Cinnamon Gardens",
    serviceDistricts: ["Colombo", "Gampaha", "Kandy"],
    expertise: ["multi_storey_structural", "turnkey_residential", "interior_joinery"],
    rating: 4.9,
    reviewCount: 74,
    yearsExperience: 21,
    completedProjects: 140,
    indicativeRate: "LKR 13,500 – 21,500 / sq ft",
    phone: "+94 11 269 3301",
    email: "enquiries@metrostruct.lk",
    bio: "Premier CIDA Grade C2 engineering & contracting group executing multi-storey residences (4–20 floors), deep-pile foundations, and luxury marble/hardwood fit-outs.",
    highlights: ["Up to 20-floor structural capacity", "Luxury granite & hardwood finish", "Full MEP & elevator coordination"],
    recentProjects: [
      { title: "Five-Floor Urban Apartment House", location: "Dehiwala, Colombo", areaSqft: 6800, year: 2025 },
      { title: "Luxury Stone & Gable Residence", location: "Pelawatte, Colombo", areaSqft: 4450, year: 2025 },
    ],
    reviews: [
      {
        id: "r9",
        reviewerName: "Ashan R.",
        district: "Colombo",
        projectSummary: "4-storey luxury residence with lift shaft in Colombo 05",
        rating: 4.9,
        date: "2026-03",
      },
    ],
    source: "catalog",
  },
  {
    id: "slia-sabaragamuwa-ratnapura",
    name: "Archt. Chamara Ekanayake",
    firmName: "Sabaragamuwa Green Form",
    role: "architect",
    credentialType: "SLIA",
    registrationCode: "SLIA-A-2740",
    verified: false,
    district: "Ratnapura",
    locationCity: "Town Hall Road, Ratnapura",
    serviceDistricts: ["Ratnapura", "Kegalle", "Kalutara", "Badulla"],
    expertise: ["eco_sustainable", "renovation_extensions", "uda_approvals_boq"],
    rating: 4.3,
    reviewCount: 16,
    yearsExperience: 7,
    completedProjects: 24,
    indicativeRate: "3.0% – 4.2% of project cost",
    phone: "+94 45 222 9411",
    email: "chamara@greenform.lk",
    bio: "Regional residential practice focused on high-rainfall roof drainage, flood-resilient raised plinth homes, and budget-conscious modular extensions.",
    highlights: ["Raised plinth flood protection", "Cost-effective modular design", "Local Pradeshiya Sabha filings"],
    recentProjects: [
      { title: "Raised Veranda Bungalow", location: "Pelmadulla, Ratnapura", areaSqft: 1920, year: 2025 },
    ],
    reviews: [
      {
        id: "r10",
        reviewerName: "Mahesh D.",
        district: "Ratnapura",
        projectSummary: "Rain-shielded 2-storey house extension",
        rating: 4.3,
        date: "2025-09",
      },
    ],
    source: "catalog",
  },
  {
    id: "cida-eastcoast-batticaloa",
    name: "Eng. Rizwan Ahamed",
    firmName: "EastBay Civil Contractors",
    role: "contractor",
    credentialType: "CIDA",
    registrationCode: "CIDA-C5-16730",
    verified: true,
    district: "Batticaloa",
    locationCity: "Bar Road, Batticaloa",
    serviceDistricts: ["Batticaloa", "Ampara", "Trincomalee", "Polonnaruwa"],
    expertise: ["coastal_monsoon", "turnkey_residential", "renovation_extensions"],
    rating: 4.4,
    reviewCount: 22,
    yearsExperience: 9,
    completedProjects: 39,
    indicativeRate: "LKR 6,800 – 11,800 / sq ft",
    phone: "+94 65 222 7105",
    email: "info@eastbaycivil.lk",
    bio: "Eastern province contractor team delivering cyclone-braced roofs, waterproof masonry shells, and turnkey family residences across Batticaloa and Ampara.",
    highlights: ["High-wind roof tie-downs", "Trilingual project reporting", "Direct material procurement"],
    recentProjects: [
      { title: "Kallady Lagoon Breeze House", location: "Kallady, Batticaloa", areaSqft: 2150, year: 2025 },
    ],
    reviews: [
      {
        id: "r11",
        reviewerName: "Fathima N.",
        district: "Batticaloa",
        projectSummary: "New 2-storey home near Kallady bridge",
        rating: 4.4,
        date: "2026-01",
      },
    ],
    source: "catalog",
  },
  {
    id: "slia-ruhuna-matara",
    name: "Archt. Isuru Wickramasinghe",
    firmName: "Ruhuna Vernacular Studio",
    role: "architect",
    credentialType: "SLIA",
    registrationCode: "SLIA-A-2603",
    verified: true,
    district: "Matara",
    locationCity: "Rahula Junction, Matara",
    serviceDistricts: ["Matara", "Galle", "Hambantota"],
    expertise: ["tropical_modernism", "interior_joinery", "coastal_monsoon"],
    rating: 4.7,
    reviewCount: 29,
    yearsExperience: 11,
    completedProjects: 45,
    indicativeRate: "3.8% – 5.2% of project cost",
    phone: "+94 41 222 3876",
    email: "studio@ruhunavernacular.lk",
    bio: "Southern architectural studio merging clay-tiled pitched roofs, classic carport pavilions, and calm inner verandahs for multigenerational living.",
    highlights: ["Classic terracotta pavilion roofs", "Vastu & orientation sensitive", "Timber & brass craft details"],
    recentProjects: [
      { title: "Walpola Red-Tile Pavilion", location: "Matara", areaSqft: 2380, year: 2025 },
    ],
    reviews: [
      {
        id: "r12",
        reviewerName: "Lakmal H.",
        district: "Matara",
        projectSummary: "Classic single-storey retirement pavilion",
        rating: 4.7,
        date: "2025-12",
      },
    ],
    source: "catalog",
  },
  {
    id: "cida-rajarata-anuradhapura",
    name: "Nalin Herath",
    firmName: "Rajarata Heritage Builders",
    role: "contractor",
    credentialType: "CIDA",
    registrationCode: "CIDA-C5-18204",
    verified: false,
    district: "Anuradhapura",
    locationCity: "New Town, Anuradhapura",
    serviceDistricts: ["Anuradhapura", "Polonnaruwa", "Kurunegala", "Vavuniya"],
    expertise: ["turnkey_residential", "renovation_extensions", "uda_approvals_boq"],
    rating: 4.1,
    reviewCount: 14,
    yearsExperience: 8,
    completedProjects: 31,
    indicativeRate: "LKR 6,400 – 10,900 / sq ft",
    phone: "+94 25 222 5319",
    email: "rajaratabuild@gmail.com",
    bio: "North Central contractor delivering budget-friendly Basic and mid-range family homes, boundary walls, and UDA-compliant septic & drainage works.",
    highlights: ["Value-engineered Basic finishes", "Strong dry-zone curing practices", "Fixed labour & material schedules"],
    recentProjects: [
      { title: "3-Bed Veranda Home", location: "Stage II, Anuradhapura", areaSqft: 1640, year: 2025 },
    ],
    reviews: [
      {
        id: "r13",
        reviewerName: "Bandara W.",
        district: "Anuradhapura",
        projectSummary: "Starter 1,640 sq ft family home",
        rating: 4.1,
        date: "2025-08",
      },
    ],
    source: "catalog",
  },
];

function inferDistrict(rawDistrict: string | null | undefined, serviceDistricts: string[] | null | undefined): string {
  const candidate = (rawDistrict ?? "").trim();
  const exact = DISTRICTS.find((d) => candidate.toLowerCase().includes(d.toLowerCase()));
  if (exact) return exact;
  const fromService = (serviceDistricts ?? []).find((d) => DISTRICTS.includes(d));
  return fromService ?? "Colombo";
}

export function mergeDbCompaniesIntoDirectory(
  catalog: DirectoryProfessional[],
  dbCompanies: DbCompanyProfile[],
): DirectoryProfessional[] {
  const existingNames = new Set(catalog.map((c) => c.firmName.trim().toLowerCase()));
  const existingReg = new Set(catalog.map((c) => c.registrationCode.trim().toLowerCase()));

  const additions: DirectoryProfessional[] = [];
  for (const row of dbCompanies) {
    const firm = (row.company_name ?? "").trim();
    if (!firm) continue;
    const reg = (row.registration_number ?? "").trim();
    if (existingNames.has(firm.toLowerCase())) continue;
    if (reg && existingReg.has(reg.toLowerCase())) continue;

    const primaryDistrict = inferDistrict(row.district, row.service_districts);
    const serviceList =
      row.service_districts && row.service_districts.length > 0 ? row.service_districts : [primaryDistrict];

    additions.push({
      id: `db-${row.id}`,
      name: (row.full_name ?? "").trim() || firm,
      firmName: firm,
      role: "contractor",
      credentialType: reg.toUpperCase().includes("SLIA") ? "SLIA" : reg.toUpperCase().includes("CIDA") ? "CIDA" : "Verified",
      registrationCode: reg || "REG-PENDING",
      verified: Boolean(row.verified),
      district: primaryDistrict,
      locationCity: (row.district ?? "").trim() || primaryDistrict,
      serviceDistricts: serviceList,
      expertise: ["turnkey_residential", "uda_approvals_boq"],
      rating: row.verified ? 4.7 : 4.2,
      reviewCount: row.verified ? 12 : 3,
      yearsExperience: 6,
      completedProjects: row.verified ? 18 : 5,
      indicativeRate: "LKR 8,000 – 15,000 / sq ft",
      phone: row.phone ?? "Available via inquiry",
      email: "Verified Buildora Partner",
      bio:
        (row.bio ?? "").trim() ||
        `Registered Sri Lankan construction firm serving ${serviceList.slice(0, 3).join(", ")} with Buildora BoQ and site quotations.`,
      highlights: [
        row.verified ? "Buildora Verified Business" : "Registered Buildora Partner",
        `Serves ${serviceList.length} district${serviceList.length === 1 ? "" : "s"}`,
      ],
      recentProjects: [],
      reviews: [],
      source: "registered",
    });
  }

  return [...additions, ...catalog];
}

export function filterAndSortDirectory(
  items: DirectoryProfessional[],
  filter: DirectoryFilter,
): DirectoryProfessional[] {
  const q = filter.query.trim().toLowerCase();

  const filtered = items.filter((item) => {
    if (filter.role !== "all" && item.role !== filter.role) return false;
    if (filter.verifiedOnly && !item.verified) return false;
    if (filter.minRating > 0 && item.rating < filter.minRating) return false;

    if (filter.expertise !== "all" && !item.expertise.includes(filter.expertise)) {
      return false;
    }

    if (filter.district !== "all") {
      const target = filter.district.toLowerCase();
      const matchesDistrict =
        item.district.toLowerCase() === target ||
        item.serviceDistricts.some((d) => d.toLowerCase() === target);
      if (!matchesDistrict) return false;
    }

    if (q) {
      const haystack = [
        item.name,
        item.firmName,
        item.registrationCode,
        item.credentialType,
        item.locationCity,
        item.district,
        ...item.serviceDistricts,
        ...item.expertise.map((e) => e.replace(/_/g, " ")),
        item.bio,
        ...item.highlights,
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    return true;
  });

  return [...filtered].sort((a, b) => {
    if (filter.sort === "reviews") {
      return b.reviewCount - a.reviewCount || b.rating - a.rating;
    }
    if (filter.sort === "experience") {
      return b.yearsExperience - a.yearsExperience || b.rating - a.rating;
    }
    return b.rating - a.rating || b.reviewCount - a.reviewCount;
  });
}

export type DirectoryInquiryValidationError = "v_name" | "v_email" | "v_message";

export function validateDirectoryInquiry(input: {
  name: string;
  email: string;
  message: string;
}): DirectoryInquiryValidationError | null {
  if (!input.name.trim()) return "v_name";
  const email = input.email.trim();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "v_email";
  if (!input.message.trim()) return "v_message";
  return null;
}

export function buildDirectoryInquiryPayload(
  professional: Pick<DirectoryProfessional, "firmName" | "registrationCode" | "district">,
  input: { name: string; email: string; message: string },
) {
  return {
    name: input.name.trim(),
    email: input.email.trim(),
    message: `[Directory Inquiry -> ${professional.firmName} (${professional.registrationCode}, ${professional.district})]\n${input.message.trim()}`,
  };
}

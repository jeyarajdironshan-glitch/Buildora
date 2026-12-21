import { createServerFn } from "@tanstack/react-start";
import { GoogleGenAI, Type } from "@google/genai";
import { requireFirebaseAuth } from "@/lib/auth-middleware";
import { z } from "zod";
import { DISTRICT_COORDS, normalizeQuoteDetails, type PlanSuggestionCategory, type PlanVerdict } from "@/lib/buildora/company-review";

const counts = (keys: string[]) => z.object(Object.fromEntries(keys.map((k) => [k, z.number().int().min(0).max(8).default(0)])));

const BriefSchema = z.object({
  floors: z.number().int().min(1).max(20),
  apartmentsPerFloor: z.number().int().min(1).max(6).default(2),
  parkingFloors: z.number().int().min(1).max(3).default(1),
  style: z.enum(["Modern tropical", "Contemporary", "Minimalist", "Colonial", "Traditional Sri Lankan"]),
  budget: z.number().nullable(),
  ground: counts(["living", "dining", "kitchen", "bedroom", "bathroom", "parking", "lobby", "security", "utility", "waste", "staircase", "store", "guest", "study"]),
  upper: counts(["living", "dining", "kitchen", "master", "bedroom", "attached_bath", "bathroom", "family", "balcony", "study", "prayer", "laundry", "store"]),
  openKitchen: z.boolean(),
  garden: z.boolean(),
  rooftopGarden: z.boolean().default(true),
  swimmingPool: z.boolean().default(false),
  gym: z.boolean().default(true),
  accessibility: z.boolean(),
  privacy: z.enum(["low", "medium", "high"]),
  summary: z.string(),
});
export type AiBrief = z.infer<typeof BriefSchema>;

const intSchema = (description: string) => ({ type: Type.INTEGER, description });
const countsSchema = (keys: string[]) => ({
  type: Type.OBJECT,
  properties: Object.fromEntries(keys.map((k) => [k, intSchema(`Count of ${k} rooms (0-8)`)])),
  required: keys,
});

const BRIEF_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    floors: { type: Type.INTEGER, description: "Number of floors (1 to 20 for houses, or 5 to 20 for apartments)" },
    apartmentsPerFloor: { type: Type.INTEGER, description: "Apartments per typical residential floor (1 to 6, 1 for houses)" },
    parkingFloors: { type: Type.INTEGER, description: "Number of lower parking podium floors for apartments (1, 2, or 3; 1 for houses)" },
    style: {
      type: Type.STRING,
      enum: ["Modern tropical", "Contemporary", "Minimalist", "Colonial", "Traditional Sri Lankan"],
    },
    budget: { type: Type.NUMBER, nullable: true, description: "Budget in LKR, or null if not stated" },
    ground: countsSchema(["living", "dining", "kitchen", "bedroom", "bathroom", "parking", "lobby", "security", "utility", "waste", "staircase", "store", "guest", "study"]),
    upper: countsSchema(["living", "dining", "kitchen", "master", "bedroom", "attached_bath", "bathroom", "family", "balcony", "study", "prayer", "laundry", "store"]),
    openKitchen: { type: Type.BOOLEAN },
    garden: { type: Type.BOOLEAN },
    rooftopGarden: { type: Type.BOOLEAN },
    swimmingPool: { type: Type.BOOLEAN },
    gym: { type: Type.BOOLEAN },
    accessibility: { type: Type.BOOLEAN },
    privacy: { type: Type.STRING, enum: ["low", "medium", "high"] },
    summary: { type: Type.STRING, description: "One sentence restating the brief in the user's language or English." },
  },
  required: ["floors", "apartmentsPerFloor", "parkingFloors", "style", "budget", "ground", "upper", "openKitchen", "garden", "rooftopGarden", "swimmingPool", "gym", "accessibility", "privacy", "summary"],
};

function createGeminiClient(): GoogleGenAI | null {
  const geminiKey = process.env["GEMINI_API_KEY"];
  if (!geminiKey) return null;
  return new GoogleGenAI({
    apiKey: geminiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

function normalizeApartmentBrief(b: AiBrief): AiBrief {
  const floors = Math.max(5, Math.min(20, b.floors));
  const apartmentsPerFloor = Math.max(1, Math.min(6, b.apartmentsPerFloor || 2));
  const parkingFloors = Math.max(1, Math.min(3, Math.min(floors - 1, b.parkingFloors || 1)));
  const parking = Math.max(2, b.ground.parking || parkingFloors * 6);
  const lobby = Math.max(1, b.ground.lobby || 1);
  return {
    ...b,
    floors,
    apartmentsPerFloor,
    parkingFloors,
    ground: {
      ...b.ground,
      living: 0,
      dining: 0,
      kitchen: 0,
      bedroom: 0,
      bathroom: 0,
      guest: 0,
      study: 0,
      parking,
      lobby,
      security: Math.max(1, b.ground.security || 1),
      utility: Math.max(1, b.ground.utility || 1),
      waste: Math.max(1, b.ground.waste || 1),
      staircase: 1,
    },
    upper: {
      ...b.upper,
      living: Math.max(1, b.upper.living || b.ground.living || 1),
      dining: Math.max(1, b.upper.dining || b.ground.dining || 1),
      kitchen: Math.max(1, b.upper.kitchen || b.ground.kitchen || 1),
      bathroom: Math.max(1, b.upper.bathroom || b.ground.bathroom || 1),
    },
  };
}

export const parseBrief = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: { text: string; category?: "house" | "apartment" }) =>
    z.object({ text: z.string().trim().min(5).max(2000), category: z.enum(["house", "apartment"]).optional() }).parse(d),
  )
  .handler(async ({ data }) => {
    const isApt = data.category === "apartment";
    const sysInstruction = isApt
      ? "You are an architectural planning assistant for Sri Lankan residential apartment buildings (5 to 20 floors). Understand descriptions in English, Sinhala, or Tamil. In apartments, parkingFloors (1, 2, or 3 lower levels starting from Level 0) are dedicated strictly to car parking (parking >= 2), entry lobby (1 on ground), security room (1), generator/water utility (1), waste room (1), store, and elevator/staircase core (living/bedroom/kitchen must be 0 on parking floors). All remaining upper residential floors (from parkingFloors up to floors-1) share an identical multi-apartment floor layout with apartmentsPerFloor (1-6) units per floor described in upper keys (living 1, dining 1, kitchen 1, master, bedroom, attached_bath, bathroom >= 1, balcony >= 1, laundry, store, study). Extract parkingFloors (default 1, or 2/3 if user requests 2 or 3 parking floors), rooftopGarden, swimmingPool, gym booleans if mentioned. Budget in LKR (lakhs = 100,000, million = 1,000,000, crore = 10,000,000), null if not stated. summary: one concise sentence restating the apartment brief."
      : "You are an architectural planning assistant for Sri Lankan homes. Understand descriptions in English, Sinhala, or Tamil. Convert the customer's description into a structured house brief JSON. Set apartmentsPerFloor=1, parkingFloors=1, rooftopGarden=false, swimmingPool=false, gym=false. Ground floor counts use the ground keys; upper floor counts use the upper keys (all zero if single storey). Include a staircase (1) when floors > 1. Budget in LKR (convert 'lakhs' = 100,000, 'million' = 1,000,000, 'crore' = 10,000,000), null if not stated. Always include sensible essentials the customer did not exclude: ground floor living 1, dining 1, kitchen 1, bathroom at least 1; upper floors need at least 1 bathroom or attached bath per 2 bedrooms. Default style Modern tropical. summary: one concise sentence restating the brief.";

    const ai = createGeminiClient();
    if (ai) {
      try {
        const response = await ai.models.generateContent({
          model: "gemini-4-hydrogen",
          contents: data.text,
          config: {
            systemInstruction: sysInstruction,
            responseMimeType: "application/json",
            responseSchema: BRIEF_RESPONSE_SCHEMA,
          },
        });
        const parsed = JSON.parse((response.text ?? "{}").trim());
        const rawBrief = BriefSchema.parse(parsed);
        const brief = isApt ? normalizeApartmentBrief(rawBrief) : rawBrief;
        return { ok: true as const, brief };
      } catch (e: unknown) {
        console.error("parseBrief Gemini failed", e);
        const msg = e instanceof Error ? e.message : "";
        if (msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED")) {
          return { ok: false as const, error: "AI is busy right now. Please try again in a minute." };
        }
        return { ok: false as const, error: "Could not understand the description. Please use the form instead." };
      }
    }

    const apiKey = process.env["LOVABLE_API_KEY"];
    if (!apiKey) return { ok: false as const, error: "AI is not configured." };
    const { createOpenAI } = await import("@ai-sdk/openai");
    const { streamText, Output } = await import("ai");
    const provider = createOpenAI({
      baseURL: "https://ai.gateway.lovable.dev/v1",
      apiKey,
      headers: { "Lovable-API-Key": apiKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
    });
    try {
      const result = streamText({
        model: provider.responses("openai/gpt-6-astra"),
        instructions: sysInstruction,
        messages: [{ role: "user", content: data.text }],
        output: Output.object({ schema: BriefSchema }),
        providerOptions: {
          openai: { forceReasoning: true, reasoningEffort: "low", reasoningSummary: "auto", store: false, include: ["reasoning.encrypted_content"] },
        },
      });
      const rawBrief = await result.output;
      const brief = isApt ? normalizeApartmentBrief(rawBrief) : rawBrief;
      return { ok: true as const, brief };
    } catch (e: unknown) {
      const status = (e as { statusCode?: number })?.statusCode;
      if (status === 429) return { ok: false as const, error: "AI is busy right now. Please try again in a minute." };
      if (status === 402) return { ok: false as const, error: "AI credits are used up for this workspace." };
      console.error("parseBrief failed", e);
      return { ok: false as const, error: "Could not understand the description. Please use the form instead." };
    }
  });

const CompanyReviewInput = z.object({
  projectName: z.string().max(160),
  district: z.string().max(80),
  landWidth: z.number().positive(),
  landLength: z.number().positive(),
  floors: z.number().int().min(1).max(20),
  rooms: z.array(z.object({ name: z.string(), type: z.string(), floor: z.number(), w: z.number(), h: z.number() })).max(400),
  warnings: z.array(z.string()).max(20),
  lang: z.enum(["en", "si", "ta"]).default("en"),
});

export const reviewPlanForCompany = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: z.infer<typeof CompanyReviewInput>) => CompanyReviewInput.parse(d))
  .handler(async ({ data }) => {
    const ai = createGeminiClient();
    if (!ai) return { ok: false as const, error: "Gemini API is not configured." };
    try {
      const langName = data.lang === "si" ? "Sinhala" : data.lang === "ta" ? "Tamil" : "English";
      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: JSON.stringify({
          projectName: data.projectName,
          district: data.district,
          landMeters: { width: data.landWidth, length: data.landLength },
          floors: data.floors,
          rooms: data.rooms,
          detectedWarnings: data.warnings,
        }),
        config: {
          systemInstruction: `You are a senior Sri Lankan chartered civil engineer and building contractor reviewing a customer's 2D house plan prior to issuing a quotation. Write concise, constructive engineering feedback and 2 to 4 practical layout/structural/ventilation/setback/cost-saving suggestions in ${langName}.`,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              verdict: { type: Type.STRING, enum: ["approved", "minor_changes", "needs_revision"] },
              feedback: { type: Type.STRING },
              suggestions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    category: { type: Type.STRING, enum: ["layout", "ventilation", "structure", "setback", "cost", "finishes"] },
                    room: { type: Type.STRING },
                    note: { type: Type.STRING },
                  },
                  required: ["category", "room", "note"],
                },
              },
            },
            required: ["verdict", "feedback", "suggestions"],
          },
        },
      });
      const parsed = JSON.parse((response.text ?? "{}").trim()) as {
        verdict?: PlanVerdict;
        feedback?: string;
        suggestions?: { category: PlanSuggestionCategory; room: string; note: string }[];
      };
      const clean = normalizeQuoteDetails({
        verdict: parsed.verdict,
        feedback: parsed.feedback,
        suggestions: (parsed.suggestions ?? []).map((s, idx) => ({
          id: `ai-sug-${Date.now()}-${idx}`,
          category: s.category,
          room: s.room,
          note: s.note,
        })),
      });
      return { ok: true as const, review: clean };
    } catch (e: unknown) {
      console.error("reviewPlanForCompany failed", e);
      return { ok: false as const, error: "Could not generate 2D plan feedback right now." };
    }
  });

export interface SearchSource {
  title: string;
  uri: string;
}

export const researchSriLankaRates = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: { district: string; query?: string; lang?: "en" | "si" | "ta" }) =>
    z.object({ district: z.string().min(1).max(80), query: z.string().max(300).optional(), lang: z.enum(["en", "si", "ta"]).default("en") }).parse(d),
  )
  .handler(async ({ data }) => {
    const ai = createGeminiClient();
    if (!ai) return { ok: false as const, error: "Gemini API is not configured." };
    try {
      const langName = data.lang === "si" ? "Sinhala" : data.lang === "ta" ? "Tamil" : "English";
      const topic = data.query?.trim()
        ? data.query.trim()
        : `Current residential house construction material prices (cement 50kg bag, steel rebar, river sand, bricks, ceramic floor tiles) and local UDA/municipal building permit setbacks in ${data.district}, Sri Lanka.`;
      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: `Provide an up-to-date, concise summary in ${langName} for Sri Lankan homeowners planning a home in ${data.district}: ${topic}`,
        config: {
          tools: [{ googleSearch: {} }],
        },
      });
      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const sources: SearchSource[] = [];
      const seen = new Set<string>();
      for (const chunk of chunks) {
        const uri = chunk.web?.uri;
        if (uri && !seen.has(uri)) {
          seen.add(uri);
          sources.push({ title: chunk.web?.title || uri, uri });
        }
      }
      return { ok: true as const, summary: (response.text ?? "").trim(), sources };
    } catch (e: unknown) {
      console.error("researchSriLankaRates failed", e);
      return { ok: false as const, error: "Could not fetch live search results right now." };
    }
  });

export interface MapsGroundingPlace {
  title: string;
  uri: string;
  address?: string;
  category?: string;
  reviewSnippets: string[];
}

interface PlacesTextSearchResponse {
  places?: Array<{
    displayName?: { text?: string };
    formattedAddress?: string;
    googleMapsUri?: string;
    primaryTypeDisplayName?: { text?: string };
  }>;
  error?: { code?: number; status?: string; message?: string };
}

function isQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? "");
  return msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED") || msg.includes("quota");
}

function extractPlacesFromInteraction(steps: unknown): MapsGroundingPlace[] {
  const placesByUrl = new Map<string, MapsGroundingPlace>();
  if (!Array.isArray(steps)) return [];

  for (const rawStep of steps) {
    const step = rawStep as {
      type?: string;
      result?: Array<{
        places?: Array<{
          name?: string;
          url?: string;
          review_snippets?: Array<{ text?: string } | string>;
        }>;
      }>;
      content?: Array<{
        type?: string;
        annotations?: Array<{
          type?: string;
          name?: string;
          title?: string;
          url?: string;
          review_snippets?: Array<{ text?: string } | string>;
        }>;
      }>;
    };

    if (step.type === "google_maps_result") {
      for (const res of step.result ?? []) {
        for (const place of res.places ?? []) {
          if (!place.url || placesByUrl.has(place.url)) continue;
          const snippets = (place.review_snippets ?? [])
            .map((s) => (typeof s === "string" ? s : s.text ?? "").trim())
            .filter(Boolean)
            .slice(0, 2);
          placesByUrl.set(place.url, {
            title: place.name || "Google Maps Place",
            uri: place.url,
            reviewSnippets: snippets,
          });
        }
      }
    } else if (step.type === "model_output") {
      for (const block of step.content ?? []) {
        if (block.type !== "text") continue;
        for (const ann of block.annotations ?? []) {
          if (ann.type === "place_citation" && ann.url && !placesByUrl.has(ann.url)) {
            const snippets = (ann.review_snippets ?? [])
              .map((s) => (typeof s === "string" ? s : s.text ?? "").trim())
              .filter(Boolean)
              .slice(0, 2);
            placesByUrl.set(ann.url, {
              title: ann.name || "Google Maps Place",
              uri: ann.url,
              reviewSnippets: snippets,
            });
          } else if (ann.type === "url_citation" && ann.url && !placesByUrl.has(ann.url)) {
            placesByUrl.set(ann.url, {
              title: ann.title || "Google Maps Link",
              uri: ann.url,
              reviewSnippets: [],
            });
          }
        }
      }
    }
  }

  return Array.from(placesByUrl.values());
}

async function searchNearbyViaPlacesApi(opts: {
  apiKey: string;
  areaLabel: string;
  coords: { latitude: number; longitude: number };
  lang: "en" | "si" | "ta";
  customQuery?: string;
}): Promise<
  | { ok: true; places: MapsGroundingPlace[]; summary: string }
  | { ok: false; quotaExceeded: boolean; referrerBlocked: boolean }
> {
  const queries = opts.customQuery?.trim()
    ? [opts.customQuery.trim()]
    : [
        `building material hardware store near ${opts.areaLabel}`,
        `land surveyor near ${opts.areaLabel}`,
        `municipal council urban development office near ${opts.areaLabel}`,
      ];

  const placesByUrl = new Map<string, MapsGroundingPlace>();
  let quotaExceeded = false;
  let referrerBlocked = false;

  const results = await Promise.all(
    queries.map(async (textQuery) => {
      try {
        const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Goog-Api-Key": opts.apiKey,
            "X-Goog-FieldMask":
              "places.displayName,places.formattedAddress,places.googleMapsUri,places.primaryTypeDisplayName",
            "X-Goog-Maps-Solution-ID": "gmp_mcp_codeassist_v1_aistudio",
          },
          body: JSON.stringify({
            textQuery,
            pageSize: opts.customQuery?.trim() ? 6 : 3,
            languageCode: opts.lang,
            regionCode: "LK",
            locationBias: {
              circle: {
                center: {
                  latitude: opts.coords.latitude,
                  longitude: opts.coords.longitude,
                },
                radius: 10000,
              },
            },
          }),
        });

        if (res.status === 429) {
          quotaExceeded = true;
          return null;
        }
        if (res.status === 403 || res.status === 400) {
          referrerBlocked = res.status === 403;
          return null;
        }
        if (!res.ok) return null;
        return (await res.json()) as PlacesTextSearchResponse;
      } catch {
        return null;
      }
    }),
  );

  for (const payload of results) {
    for (const p of payload?.places ?? []) {
      const uri = p.googleMapsUri?.trim();
      if (!uri || placesByUrl.has(uri)) continue;
      placesByUrl.set(uri, {
        title: p.displayName?.text?.trim() || "Google Maps Place",
        uri,
        address: p.formattedAddress?.trim() || undefined,
        category: p.primaryTypeDisplayName?.text?.trim() || undefined,
        reviewSnippets: [],
      });
    }
  }

  const places = Array.from(placesByUrl.values());
  if (places.length > 0) {
    const summary =
      opts.lang === "si"
        ? `${opts.areaLabel} අවට Google Maps මගින් තහවුරු කළ ස්ථාන ${places.length}ක් හමුවිය.`
        : opts.lang === "ta"
          ? `${opts.areaLabel} அருகில் Google Maps இல் சரிபார்க்கப்பட்ட ${places.length} இடங்கள் கண்டறியப்பட்டன.`
          : `Found ${places.length} verified nearby places on Google Maps around ${opts.areaLabel}.`;
    return { ok: true, places, summary };
  }

  return { ok: false, quotaExceeded, referrerBlocked };
}

export const researchSiteLocation = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator(
    (d: { district: string; town?: string; latitude?: number; longitude?: number; query?: string; lang?: "en" | "si" | "ta" }) =>
      z
        .object({
          district: z.string().min(1).max(80),
          town: z.string().max(120).optional(),
          latitude: z.number().min(-90).max(90).optional(),
          longitude: z.number().min(-180).max(180).optional(),
          query: z.string().max(240).optional(),
          lang: z.enum(["en", "si", "ta"]).default("en"),
        })
        .parse(d),
  )
  .handler(async ({ data }) => {
    const coords =
      data.latitude != null && data.longitude != null
        ? { latitude: data.latitude, longitude: data.longitude }
        : DISTRICT_COORDS[data.district] ?? DISTRICT_COORDS.Colombo;
    const langName = data.lang === "si" ? "Sinhala" : data.lang === "ta" ? "Tamil" : "English";
    const areaLabel = data.town?.trim() ? `${data.town.trim()}, ${data.district}, Sri Lanka` : `${data.district}, Sri Lanka`;
    const focus = data.query?.trim()
      ? data.query.trim()
      : `Find nearby building material hardware stores, timber/tile showrooms, licensed land surveyors, and local municipal/UDA planning offices near ${areaLabel}.`;

    const ai = createGeminiClient();
    let geminiQuotaExceeded = false;

    if (ai) {
      try {
        const interaction = await ai.interactions.create({
          model: "gemini-helium",
          input: `Answer in ${langName} for a Sri Lankan home builder planning on a plot in ${areaLabel}: ${focus}`,
          tools: [
            {
              type: "google_maps",
              latitude: coords.latitude,
              longitude: coords.longitude,
            },
          ],
          store: false,
        });

        const places = extractPlacesFromInteraction(interaction.steps);
        const summary = (interaction.output_text ?? "").trim();
        if (summary || places.length > 0) {
          return {
            ok: true as const,
            summary,
            places,
            coordinates: coords,
          };
        }
      } catch (e: unknown) {
        geminiQuotaExceeded = isQuotaError(e);
        console.error("researchSiteLocation gemini maps grounding failed", e);
      }
    }

    const mapsApiKey = (process.env["VITE_GOOGLE_MAPS_API_KEY"] || process.env["GOOGLE_MAPS_API_KEY"] || "").trim();
    if (mapsApiKey) {
      const placesRes = await searchNearbyViaPlacesApi({
        apiKey: mapsApiKey,
        areaLabel,
        coords,
        lang: data.lang,
        customQuery: data.query,
      });
      if (placesRes.ok) {
        return {
          ok: true as const,
          summary: placesRes.summary,
          places: placesRes.places,
          coordinates: coords,
        };
      }
      return {
        ok: false as const,
        error: "Could not fetch Google Maps insights right now.",
        quotaExceeded: placesRes.quotaExceeded,
        useClientPlacesFallback: true as const,
        coordinates: coords,
        areaLabel,
      };
    }

    return {
      ok: false as const,
      error: geminiQuotaExceeded
        ? "Google Maps grounding quota reached right now. Please try again later."
        : "Could not fetch Google Maps insights right now.",
      quotaExceeded: geminiQuotaExceeded,
      useClientPlacesFallback: true as const,
      coordinates: coords,
      areaLabel,
    };
  });

export const getMapsBrowserConfig = createServerFn({ method: "GET" })
  .middleware([requireFirebaseAuth])
  .handler(async () => {
    const apiKey = (process.env["VITE_GOOGLE_MAPS_API_KEY"] || process.env["GOOGLE_MAPS_API_KEY"] || "").trim();
    return { apiKey };
  });

const DiagramInputSchema = z.object({
  projectName: z.string().min(1).max(120),
  category: z.enum(["house", "apartment"]),
  diagramPreset: z.enum(["watercolor", "blueprint", "zones", "mep"]),
  activeFloor: z.number().int().min(0).max(19),
  totalFloors: z.number().int().min(1).max(20),
  apartmentsPerFloor: z.number().int().min(1).max(6).default(1),
  parkingFloors: z.number().int().min(1).max(3).default(1),
  unitFilter: z.number().int().min(1).max(6).nullable().default(null),
  land: z.object({
    width: z.number().positive(),
    length: z.number().positive(),
    shape: z.enum(["rectangle", "square", "l-shaped", "custom"]),
    orientation: z.enum(["N", "E", "S", "W"]),
    roadSide: z.enum(["front", "left", "right", "rear"]),
    roadWidth: z.number().nonnegative(),
    district: z.string().max(80),
    location: z.string().max(120).optional().default(""),
  }),
  finishes: z.object({
    level: z.string(),
    roofType: z.string(),
    style: z.string().optional(),
  }),
  footprint: z.object({
    x: z.number(),
    y: z.number(),
    w: z.number().positive(),
    h: z.number().positive(),
  }),
  rooms: z.array(
    z.object({
      name: z.string(),
      type: z.string(),
      x: z.number(),
      y: z.number(),
      w: z.number().positive(),
      h: z.number().positive(),
      unit: z.number().int().optional(),
    }),
  ),
  customPrompt: z.string().max(600).optional(),
  lang: z.enum(["en", "si", "ta"]).default("en"),
});

const DiagramOutputSchema = z.object({
  diagramTitle: z.string(),
  conceptSummary: z.string(),
  flowVectors: z
    .array(
      z.object({
        id: z.string(),
        fromXNorm: z.number().min(0).max(1),
        fromYNorm: z.number().min(0).max(1),
        toXNorm: z.number().min(0).max(1),
        toYNorm: z.number().min(0).max(1),
        kind: z.enum(["circulation", "breeze", "egress"]),
        label: z.string(),
      }),
    )
    .max(6),
  callouts: z
    .array(
      z.object({
        id: z.string(),
        xNorm: z.number().min(0.05).max(0.95),
        yNorm: z.number().min(0.05).max(0.95),
        badge: z.string(),
        detail: z.string(),
      }),
    )
    .max(6),
  columnGrid: z.object({
    xLinesNorm: z.array(z.number().min(0).max(1)).min(2).max(6),
    yLinesNorm: z.array(z.number().min(0).max(1)).min(2).max(6),
  }),
  doorWindowSchedule: z
    .array(
      z.object({
        tag: z.string(),
        kind: z.enum(["door", "window"]),
        size: z.string(),
        rooms: z.string(),
        count: z.number().int().min(1).max(40),
      }),
    )
    .max(10),
  proposedRooms: z
    .array(
      z.object({
        name: z.string(),
        type: z.string(),
        x: z.number(),
        y: z.number(),
        w: z.number().positive(),
        h: z.number().positive(),
        unit: z.number().int().min(1).max(6).optional(),
      }),
    )
    .max(32),
});

const DIAGRAM_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    diagramTitle: { type: Type.STRING, description: "Concise architectural sheet title" },
    conceptSummary: { type: Type.STRING, description: "1-2 sentences describing spatial zoning, ventilation, and code notes" },
    flowVectors: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          fromXNorm: { type: Type.NUMBER, description: "0..1 normalized X inside footprint" },
          fromYNorm: { type: Type.NUMBER, description: "0..1 normalized Y inside footprint" },
          toXNorm: { type: Type.NUMBER, description: "0..1 normalized X inside footprint" },
          toYNorm: { type: Type.NUMBER, description: "0..1 normalized Y inside footprint" },
          kind: { type: Type.STRING, enum: ["circulation", "breeze", "egress"] },
          label: { type: Type.STRING, description: "Short uppercase tag (max 24 chars)" },
        },
        required: ["id", "fromXNorm", "fromYNorm", "toXNorm", "toYNorm", "kind", "label"],
      },
    },
    callouts: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          xNorm: { type: Type.NUMBER },
          yNorm: { type: Type.NUMBER },
          badge: { type: Type.STRING, description: "Short code tag e.g. C1, E1, V1" },
          detail: { type: Type.STRING, description: "Architectural note" },
        },
        required: ["id", "xNorm", "yNorm", "badge", "detail"],
      },
    },
    columnGrid: {
      type: Type.OBJECT,
      properties: {
        xLinesNorm: { type: Type.ARRAY, items: { type: Type.NUMBER } },
        yLinesNorm: { type: Type.ARRAY, items: { type: Type.NUMBER } },
      },
      required: ["xLinesNorm", "yLinesNorm"],
    },
    doorWindowSchedule: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          tag: { type: Type.STRING },
          kind: { type: Type.STRING, enum: ["door", "window"] },
          size: { type: Type.STRING },
          rooms: { type: Type.STRING },
          count: { type: Type.INTEGER },
        },
        required: ["tag", "kind", "size", "rooms", "count"],
      },
    },
    proposedRooms: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          type: { type: Type.STRING },
          x: { type: Type.NUMBER },
          y: { type: Type.NUMBER },
          w: { type: Type.NUMBER },
          h: { type: Type.NUMBER },
          unit: { type: Type.INTEGER },
        },
        required: ["name", "type", "x", "y", "w", "h"],
      },
    },
  },
  required: ["diagramTitle", "conceptSummary", "flowVectors", "callouts", "columnGrid", "doorWindowSchedule", "proposedRooms"],
};

export const generateFloorPlanDiagram = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: z.infer<typeof DiagramInputSchema>) => DiagramInputSchema.parse(d))
  .handler(async ({ data }) => {
    const ai = createGeminiClient();
    if (!ai) {
      return { ok: false as const, error: "Gemini API key is not configured on the server." };
    }
    const langName = data.lang === "si" ? "Sinhala" : data.lang === "ta" ? "Tamil" : "English";
    const isApt = data.category === "apartment";
    const isParkingLevel = isApt && data.activeFloor < data.parkingFloors;
    const floorContext = isApt
      ? data.activeFloor === 0
        ? "Ground floor parking + security + entry lobby + generator/water utility + waste + elevator/staircase core"
        : isParkingLevel
          ? `Upper covered parking podium floor ${data.activeFloor} of ${data.parkingFloors} parking levels (+ elevator/staircase core)`
          : `Typical repeated residential floor ${data.activeFloor} of ${data.totalFloors} (${data.apartmentsPerFloor} apartment units/floor, above ${data.parkingFloors} parking floor(s))`
      : `Floor ${data.activeFloor + 1} of ${data.totalFloors} residential house plan`;

    const sysInstruction = [
      "You are a senior chartered Sri Lankan architect producing a parametric 2D architectural floor-plan diagram overlay.",
      "Respect exact UDA setbacks and the provided building footprint rectangle {x, y, w, h} in metres.",
      "Every room in proposedRooms MUST lie strictly within [footprint.x, footprint.x + footprint.w] and [footprint.y, footprint.y + footprint.h] without overlapping.",
      "Only use valid room types: living, dining, kitchen, bedroom, bathroom, parking, lobby, security, utility, waste, guest, study, store, master, attached_bath, family, balcony, prayer, laundry, staircase.",
      isParkingLevel
        ? "For Apartment Parking Floors, NEVER place bedroom/living/kitchen; keep strictly parking, lobby, security, utility, waste, store, staircase."
        : "",
      "flowVectors must include circulation, monsoon cross-breeze (taking plot orientation into account), and egress paths with normalized 0..1 coordinates inside footprint.",
      `Write diagramTitle, conceptSummary, and callouts.detail in ${langName}; keep JSON keys and technical tags (D1, W1, C1, E1) concise.`,
    ]
      .filter(Boolean)
      .join(" ");

    const userPrompt = JSON.stringify({
      projectName: data.projectName,
      category: data.category,
      floorContext,
      diagramPreset: data.diagramPreset,
      land: data.land,
      finishes: data.finishes,
      footprint: data.footprint,
      currentRooms: data.rooms,
      unitFilter: data.unitFilter,
      customArchitectInstruction: data.customPrompt?.trim() || "Optimize spatial flow, natural cross-ventilation, structural column grid alignment, and clear fire/circulation diagram annotations.",
    });

    try {
      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: userPrompt,
        config: {
          systemInstruction: sysInstruction,
          responseMimeType: "application/json",
          responseSchema: DIAGRAM_RESPONSE_SCHEMA,
        },
      });
      const parsed = DiagramOutputSchema.parse(JSON.parse(response.text ?? "{}"));
      return { ok: true as const, diagram: parsed };
    } catch (e: unknown) {
      console.error("generateFloorPlanDiagram failed", e);
      const msg = e instanceof Error ? e.message : "Could not generate 2D architectural diagram.";
      return { ok: false as const, error: msg };
    }
  });



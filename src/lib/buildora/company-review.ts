export type PlanVerdict = "approved" | "minor_changes" | "needs_revision";

export type PlanSuggestionCategory = "layout" | "ventilation" | "structure" | "setback" | "cost" | "finishes";

export interface PlanSuggestion {
  id: string;
  category: PlanSuggestionCategory;
  room: string;
  note: string;
}

export interface CompanyQuoteDetails {
  verdict: PlanVerdict;
  feedback: string;
  suggestions: PlanSuggestion[];
  inclusions: string;
}

const META_MARKER = "\n---BUILDORA_REVIEW_JSON---\n";

export const DEFAULT_QUOTE_DETAILS: CompanyQuoteDetails = {
  verdict: "approved",
  feedback: "",
  suggestions: [],
  inclusions: "",
};

export const DISTRICT_COORDS: Record<string, { latitude: number; longitude: number }> = {
  Colombo: { latitude: 6.9271, longitude: 79.8612 },
  Gampaha: { latitude: 7.0873, longitude: 80.0144 },
  Kalutara: { latitude: 6.5854, longitude: 79.9607 },
  Kandy: { latitude: 7.2906, longitude: 80.6337 },
  Matale: { latitude: 7.4675, longitude: 80.6234 },
  "Nuwara Eliya": { latitude: 6.9497, longitude: 80.7891 },
  Galle: { latitude: 6.0535, longitude: 80.221 },
  Matara: { latitude: 5.9549, longitude: 80.555 },
  Hambantota: { latitude: 6.1429, longitude: 81.1212 },
  Jaffna: { latitude: 9.6615, longitude: 80.0255 },
  Kilinochchi: { latitude: 9.3803, longitude: 80.377 },
  Mannar: { latitude: 8.981, longitude: 79.9044 },
  Vavuniya: { latitude: 8.7542, longitude: 80.4982 },
  Mullaitivu: { latitude: 9.2671, longitude: 80.8142 },
  Batticaloa: { latitude: 7.731, longitude: 81.6747 },
  Ampara: { latitude: 7.2975, longitude: 81.6722 },
  Trincomalee: { latitude: 8.5874, longitude: 81.2152 },
  Kurunegala: { latitude: 7.4863, longitude: 80.3623 },
  Puttalam: { latitude: 8.0408, longitude: 79.8394 },
  Anuradhapura: { latitude: 8.3114, longitude: 80.4037 },
  Polonnaruwa: { latitude: 7.9403, longitude: 81.0188 },
  Badulla: { latitude: 6.9934, longitude: 81.055 },
  Monaragala: { latitude: 6.8728, longitude: 81.3507 },
  Ratnapura: { latitude: 6.7056, longitude: 80.3847 },
  Kegalle: { latitude: 7.2513, longitude: 80.3464 },
};

const VALID_VERDICTS = new Set<PlanVerdict>(["approved", "minor_changes", "needs_revision"]);
const VALID_CATEGORIES = new Set<PlanSuggestionCategory>(["layout", "ventilation", "structure", "setback", "cost", "finishes"]);

function cleanString(value: unknown, max = 1200): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export function normalizeQuoteDetails(input: Partial<CompanyQuoteDetails> | null | undefined): CompanyQuoteDetails {
  const verdict = VALID_VERDICTS.has(input?.verdict as PlanVerdict) ? (input!.verdict as PlanVerdict) : "approved";
  const feedback = cleanString(input?.feedback, 1400);
  const inclusions = cleanString(input?.inclusions, 1400);
  const rawSuggestions = Array.isArray(input?.suggestions) ? input!.suggestions : [];
  const suggestions: PlanSuggestion[] = rawSuggestions
    .map((s, idx) => {
      if (!s || typeof s !== "object") return null;
      const note = cleanString((s as PlanSuggestion).note, 400);
      if (!note) return null;
      const category = VALID_CATEGORIES.has((s as PlanSuggestion).category)
        ? (s as PlanSuggestion).category
        : "layout";
      return {
        id: cleanString((s as PlanSuggestion).id, 64) || `sug-${idx + 1}`,
        category,
        room: cleanString((s as PlanSuggestion).room, 80) || "General plan",
        note,
      };
    })
    .filter((s): s is PlanSuggestion => s !== null)
    .slice(0, 12);
  return { verdict, feedback, suggestions, inclusions };
}

export function encodeQuoteDetails(raw: Partial<CompanyQuoteDetails>): string {
  const d = normalizeQuoteDetails(raw);
  const hasStructured = d.feedback.length > 0 || d.suggestions.length > 0 || d.verdict !== "approved";
  if (!hasStructured) {
    return d.inclusions.slice(0, 2000);
  }
  const readableLines: string[] = [];
  if (d.inclusions) readableLines.push(d.inclusions);
  if (d.feedback) readableLines.push(`2D Plan Feedback: ${d.feedback}`);
  if (d.suggestions.length) {
    readableLines.push(`Suggestions (${d.suggestions.length}): ${d.suggestions.map((s) => `[${s.room}] ${s.note}`).join(" | ")}`);
  }
  const jsonPayload = JSON.stringify({
    v: 1,
    verdict: d.verdict,
    feedback: d.feedback,
    suggestions: d.suggestions,
    inclusions: d.inclusions,
  });
  const combined = `${readableLines.join("\n")}${META_MARKER}${jsonPayload}`;
  if (combined.length <= 3800) return combined;
  return `${d.inclusions.slice(0, 600)}${META_MARKER}${jsonPayload}`.slice(0, 4000);
}

export function decodeQuoteDetails(notes: string | null | undefined): CompanyQuoteDetails {
  const raw = typeof notes === "string" ? notes.trim() : "";
  if (!raw) return { ...DEFAULT_QUOTE_DETAILS };
  const idx = raw.indexOf(META_MARKER);
  if (idx === -1) {
    return {
      ...DEFAULT_QUOTE_DETAILS,
      inclusions: raw,
    };
  }
  const jsonPart = raw.slice(idx + META_MARKER.length).trim();
  try {
    const parsed = JSON.parse(jsonPart) as Partial<CompanyQuoteDetails>;
    return normalizeQuoteDetails({
      verdict: parsed.verdict,
      feedback: parsed.feedback,
      suggestions: parsed.suggestions,
      inclusions: parsed.inclusions ?? raw.slice(0, idx),
    });
  } catch {
    return {
      ...DEFAULT_QUOTE_DETAILS,
      inclusions: raw.slice(0, idx).trim() || raw,
    };
  }
}

export function appendSuggestionToNotes(existingNotes: string, companyName: string, suggestion: PlanSuggestion): string {
  const entry = `[${companyName} · ${suggestion.room} (${suggestion.category})]: ${suggestion.note}`;
  const trimmed = existingNotes.trim();
  if (trimmed.includes(entry)) return trimmed;
  return trimmed ? `${trimmed}\n${entry}` : entry;
}

export const QUICK_PLAN_SUGGESTION_TEMPLATES: { category: PlanSuggestionCategory; room: string; labelKey: string; note: string }[] = [
  {
    category: "ventilation",
    room: "Kitchen",
    labelKey: "sug_preset_ventilation",
    note: "Add cross-ventilation windows or an exhaust chase on the exterior kitchen wall.",
  },
  {
    category: "layout",
    room: "Staircase",
    labelKey: "sug_preset_stair",
    note: "Keep staircase width at least 1.05 m for comfortable furniture movement between floors.",
  },
  {
    category: "structure",
    room: "Bathrooms",
    labelKey: "sug_preset_wetzone",
    note: "Align upper attached baths over ground wet zones to simplify plumbing stacks and waterproofing.",
  },
  {
    category: "setback",
    room: "Site boundary",
    labelKey: "sug_preset_setback",
    note: "Confirm roof eave overhangs stay inside municipal UDA setback clearances on narrow sides.",
  },
  {
    category: "cost",
    room: "General plan",
    labelKey: "sug_preset_span",
    note: "Standardise beam spans below 4.5 m to reduce slab steel reinforcement costs.",
  },
];

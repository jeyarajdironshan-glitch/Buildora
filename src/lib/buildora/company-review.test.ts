import { describe, expect, it } from "vitest";
import {
  appendSuggestionToNotes,
  decodeQuoteDetails,
  DISTRICT_COORDS,
  encodeQuoteDetails,
  normalizeQuoteDetails,
} from "./company-review";

describe("company 2D plan review & suggestions", () => {
  it("round-trips structured 2D plan verdict, feedback, suggestions, and inclusions", () => {
    const encoded = encodeQuoteDetails({
      verdict: "minor_changes",
      feedback: "Good solar orientation. Kitchen wet zone can align tighter with utility duct.",
      inclusions: "Turnkey build including M15 PCC, Grade 25 concrete, Rocell tiles, and 1-year defect liability.",
      suggestions: [
        { id: "s1", category: "ventilation", room: "Kitchen", note: "Add a louvre exhaust vent on rear wall." },
        { id: "s2", category: "structure", room: "Master Bedroom", note: "Align column grid at 4.2m span." },
      ],
    });

    const decoded = decodeQuoteDetails(encoded);
    expect(decoded.verdict).toBe("minor_changes");
    expect(decoded.feedback).toContain("Kitchen wet zone");
    expect(decoded.inclusions).toContain("Grade 25 concrete");
    expect(decoded.suggestions).toHaveLength(2);
    expect(decoded.suggestions[0]?.category).toBe("ventilation");
    expect(decoded.suggestions[1]?.room).toBe("Master Bedroom");
  });

  it("handles legacy plain-text quotation notes gracefully", () => {
    const decoded = decodeQuoteDetails("Standard turnkey quote with timber roof and ceramic flooring.");
    expect(decoded.verdict).toBe("approved");
    expect(decoded.feedback).toBe("");
    expect(decoded.suggestions).toEqual([]);
    expect(decoded.inclusions).toBe("Standard turnkey quote with timber roof and ceramic flooring.");
  });

  it("keeps plain inclusions compact without JSON marker when no plan review was added", () => {
    const encoded = encodeQuoteDetails({
      verdict: "approved",
      feedback: "",
      suggestions: [],
      inclusions: "Includes boundary gate and plinth protection.",
    });
    expect(encoded).toBe("Includes boundary gate and plinth protection.");
  });

  it("normalizes invalid categories and caps suggestion list safely", () => {
    const normalized = normalizeQuoteDetails({
      verdict: "unknown" as never,
      suggestions: [
        { id: "", category: "invalid" as never, room: "", note: "  Check drainage gradient  " },
        { id: "empty", category: "cost", room: "Living", note: "   " },
      ],
    });
    expect(normalized.verdict).toBe("approved");
    expect(normalized.suggestions).toHaveLength(1);
    expect(normalized.suggestions[0]).toEqual({
      id: "sug-1",
      category: "layout",
      room: "General plan",
      note: "Check drainage gradient",
    });
  });

  it("appends customer-saved suggestion notes idempotently", () => {
    const sug = { id: "s1", category: "layout" as const, room: "Staircase", note: "Widen stairs to 1.05m" };
    const once = appendSuggestionToNotes("Prefer open kitchen", "Lanka Builders", sug);
    const twice = appendSuggestionToNotes(once, "Lanka Builders", sug);
    expect(once).toContain("[Lanka Builders · Staircase (layout)]: Widen stairs to 1.05m");
    expect(twice).toBe(once);
  });

  it("exposes Sri Lankan district coordinates for Maps Grounding", () => {
    expect(DISTRICT_COORDS.Colombo).toEqual({ latitude: 6.9271, longitude: 79.8612 });
    expect(DISTRICT_COORDS.Jaffna.latitude).toBeGreaterThan(9);
  });
});

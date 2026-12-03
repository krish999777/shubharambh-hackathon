import { describe, expect, it } from "vitest";
import { nextQuestions, QuestionnaireScheme } from "../src/services/adaptiveQuestionEngine.js";
import { applyHypothesis, compareProfiles } from "../src/services/digitalTwinService.js";
import { SYNTHETIC_BENEFIT_CATALOGUE } from "../src/data/syntheticBenefitFixtures.js";
import type { BenefitCatalogue } from "../src/types/benefit.js";

const schemes: QuestionnaireScheme[] = [
  {
    id: "s1",
    name: "S1",
    criteria: [
      { id: "age", kind: "AGE_RANGE", min: 18, label: "Adult", provenance: "SYNTHETIC" },
      { id: "bpl", kind: "FLAG", fact: "bpl", required: true, label: "BPL", provenance: "SYNTHETIC" },
    ],
  },
  {
    id: "s2",
    name: "S2",
    criteria: [{ id: "bpl", kind: "FLAG", fact: "bpl", required: true, label: "BPL", provenance: "SYNTHETIC" }],
  },
  {
    id: "s3",
    name: "S3",
    criteria: [{ id: "w", kind: "FLAG", fact: "widow", required: true, label: "Widow", provenance: "SYNTHETIC" }],
  },
];

describe("adaptive question engine", () => {
  it("asks first about the fact that gates the most undecided schemes", () => {
    const state = nextQuestions({}, schemes);
    expect(state.next?.fact).toBe("bpl");
    expect(state.next?.resolvesSchemes.map((s) => s.id).sort()).toEqual(["s1", "s2"]);
    expect(state.undecidedSchemes).toBe(3);
    expect(state.completeness).toBe(0);
  });

  it("never re-asks an answered fact and shortens as the profile becomes decisive", () => {
    const state = nextQuestions({ bpl: false, age: 30 }, schemes);
    // s1 and s2 are now definitively INELIGIBLE → only the widow question matters.
    expect(state.next?.fact).toBe("widow");
    expect(state.remaining).toEqual([]);
    expect(state.completeness).toBe(67);
  });

  it("returns no question once every scheme is decided", () => {
    const state = nextQuestions({ bpl: true, age: 30, widow: true }, schemes);
    expect(state.next).toBeNull();
    expect(state.completeness).toBe(100);
  });

  it("honours skipped facts", () => {
    const state = nextQuestions({}, schemes, { skip: ["bpl"] });
    expect(state.next?.fact).toBe("age");
  });
});

describe("welfare digital twin", () => {
  const gated: BenefitCatalogue = {
    ...SYNTHETIC_BENEFIT_CATALOGUE,
    entries: SYNTHETIC_BENEFIT_CATALOGUE.entries.map((e) =>
      e.id === "synthetic-c"
        ? { ...e, eligibility: [{ id: "age", kind: "AGE_RANGE" as const, max: 59, label: "Under 60", provenance: "SYNTHETIC" as const }] }
        : e
    ),
  };

  it("applies a hypothetical patch without mutating the actual profile", () => {
    const actual = { age: 58, bpl: true };
    const hypo = applyHypothesis(actual, { age: 61, bpl: null });
    expect(hypo).toEqual({ age: 61 });
    expect(actual).toEqual({ age: 58, bpl: true });
  });

  it("reports lost eligibility and the exact financial delta using the same engine", () => {
    const actual = { age: 58 };
    const hypo = applyHypothesis(actual, { age: 61 });
    const twin = compareProfiles(gated, actual, hypo, 12);
    expect(twin.actual.recommended.total).toBe(39_000); // A + C + D
    expect(twin.hypothetical.recommended.total).toBe(31_000); // C lost → A + D
    expect(twin.totalDelta).toBe(-8_000);
    expect(twin.noLongerEligible).toEqual(["synthetic-c"]);
    const diff = twin.schemeDiffs.find((d) => d.schemeId === "synthetic-c");
    expect(diff?.change).toBe("LOST");
    expect(diff?.changedCriteria[0]).toMatchObject({ before: "PASS", after: "FAIL" });
    expect(twin.changes).toEqual([{ fact: "age", before: 58, after: 61 }]);
  });

  it("reports gained eligibility when a hypothetical change satisfies a rule", () => {
    const twin = compareProfiles(gated, { age: 61 }, { age: 40 }, 12);
    expect(twin.newlyEligible).toEqual(["synthetic-c"]);
    expect(twin.totalDelta).toBe(8_000);
  });
});

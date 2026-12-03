import { describe, expect, it } from "vitest";
import {
  criteriaFromSchemeSummary,
  EligibilityCriterion,
  evaluateEligibility,
} from "../src/services/eligibilityEngine.js";
import { CitizenProfileSchema } from "../src/types/profile.js";
import { SchemeSummary } from "../src/types/scheme.js";

const criteria: EligibilityCriterion[] = [
  { id: "age", kind: "AGE_RANGE", min: 18, max: 40, label: "Age 18–40", provenance: "SYNTHETIC" },
  { id: "income", kind: "FAMILY_INCOME_MAX", max: 250_000, label: "Income ≤ ₹2.5L", provenance: "SYNTHETIC" },
  { id: "tax", kind: "FLAG", fact: "incomeTaxPayer", required: false, label: "Not an income-tax payer", provenance: "SYNTHETIC" },
];

describe("eligibility engine", () => {
  it("returns ELIGIBLE only when every criterion passes", () => {
    const r = evaluateEligibility({ age: 30, annualIncome: 200_000, incomeTaxPayer: false }, criteria);
    expect(r.status).toBe("ELIGIBLE");
    expect(r.checks.every((c) => c.outcome === "PASS")).toBe(true);
  });

  it("reports unknown facts as NEEDS_INFORMATION with the question to ask — never as pass or fail", () => {
    const r = evaluateEligibility({ age: 30 }, criteria);
    expect(r.status).toBe("NEEDS_INFORMATION");
    expect(r.missingFacts.map((m) => m.fact)).toEqual(["annualIncome", "incomeTaxPayer"]);
    expect(r.missingFacts[1].question).toMatch(/income tax/i);
  });

  it("distinguishes genuine ineligibility from resolvable requirements", () => {
    const withResolvable: EligibilityCriterion[] = [
      ...criteria,
      { id: "reg", kind: "FLAG", fact: "bpl", required: true, label: "Registered", nature: "RESOLVABLE", provenance: "SYNTHETIC" },
    ];
    const resolvable = evaluateEligibility(
      { age: 30, annualIncome: 100_000, incomeTaxPayer: false, bpl: false },
      withResolvable
    );
    expect(resolvable.status).toBe("RESOLVABLE");

    const structural = evaluateEligibility(
      { age: 55, annualIncome: 100_000, incomeTaxPayer: false, bpl: false },
      withResolvable
    );
    expect(structural.status).toBe("INELIGIBLE");
    expect(structural.failures.map((f) => f.criterionId)).toEqual(["age", "reg"]);
  });

  it("explains failures in plain language", () => {
    const r = evaluateEligibility({ age: 30, annualIncome: 900_000, incomeTaxPayer: false }, criteria);
    expect(r.status).toBe("INELIGIBLE");
    expect(r.failures[0].explanation).toBe("Family income ₹9,00,000 exceeds the ₹2,50,000 limit.");
  });

  it("maps directory scheme columns into criteria with provenance", () => {
    const scheme: SchemeSummary = {
      id: 1,
      slug: "x",
      name: "X",
      description: "",
      ministry: null,
      department: null,
      level: "State/ UT",
      state: "Gujarat",
      categories: [],
      beneficiaryTypes: [],
      applicationMode: "Online",
      benefitType: "Cash",
      occupationTags: ["Farmer"],
      isStudentScheme: false,
      applyUrl: null,
      officialUrl: "https://www.myscheme.gov.in/schemes/x",
      eligibilitySummary: {
        ageMin: 18,
        ageMax: null,
        gender: "all",
        caste: ["SC"],
        incomeMax: null,
        residence: "both",
        disability: false,
        bpl: true,
      },
    };
    const mapped = criteriaFromSchemeSummary(scheme, ["Gujarat"]);
    expect(mapped.map((c) => c.id)).toEqual(["age", "caste", "state", "bpl", "occupation"]);
    expect(mapped.find((c) => c.id === "occupation")?.provenance).toBe("DATASET_INFERRED");
    const r = evaluateEligibility({ age: 40, caste: "SC", state: "Gujarat", bpl: true, occupation: "Farmer" }, mapped);
    expect(r.status).toBe("ELIGIBLE");
    expect(evaluateEligibility({ age: 40, caste: "SC", state: "Kerala", bpl: true, occupation: "Farmer" }, mapped).status).toBe(
      "INELIGIBLE"
    );
  });

  it("validates the shared profile contract strictly", () => {
    expect(CitizenProfileSchema.safeParse({ age: 30, gender: "female" }).success).toBe(true);
    expect(CitizenProfileSchema.safeParse({ age: 300 }).success).toBe(false);
    expect(CitizenProfileSchema.safeParse({ unexpected: true }).success).toBe(false);
  });
});

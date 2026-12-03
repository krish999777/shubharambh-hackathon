import type { BenefitCatalogue, BenefitSchemeEntry } from "../types/benefit.js";

/**
 * SYNTHETIC TEST / DEMONSTRATION FIXTURES — NOT REAL GOVERNMENT SCHEMES.
 *
 * Used by the automated optimiser tests and by the clearly labelled
 * "Algorithm demo" mode in the UI. These entries are never merged with the
 * curated real-scheme catalogue: they live in a separate catalogue whose
 * `dataset` is "SYNTHETIC", and the API serves them only from the
 * `/api/benefitstack/demo` endpoint.
 *
 * Mandated fixture:
 *   Scheme A ₹25,000 · Scheme B ₹18,000 · Scheme C ₹8,000 · Scheme D ₹6,000
 *   A and B are mutually exclusive; all other combinations explicitly compatible.
 */

const SYNTHETIC_NOTE = "Synthetic test fixture — not a real government scheme.";

function syntheticScheme(id: string, letter: string, amount: number): BenefitSchemeEntry {
  return {
    id,
    name: `Synthetic Scheme ${letter}`,
    shortName: `Scheme ${letter}`,
    ministry: "Synthetic test fixture",
    dataset: "SYNTHETIC",
    myschemeSlug: null,
    officialUrl: "about:synthetic-fixture",
    applyUrl: null,
    summary: SYNTHETIC_NOTE,
    eligibility: [],
    benefit: {
      kind: "CASH_DBT",
      amount: { min: amount, max: amount },
      frequency: "ANNUAL",
      recipientScope: "INDIVIDUAL",
      certainty: "ENTITLEMENT",
      expenseCategory: "TEST_ONLY",
      centralShareOnly: false,
      verification: "VERIFIED",
      evidence: [],
      notes: [SYNTHETIC_NOTE],
    },
    tags: ["SYNTHETIC"],
    exclusionsExhaustive: { value: false, evidence: [] },
    excludesRecipientsOfTags: [],
    documents: [],
    lastVerifiedOn: "synthetic",
  };
}

const ids = ["synthetic-a", "synthetic-b", "synthetic-c", "synthetic-d"] as const;

function compatible(a: string, b: string) {
  return {
    type: "PAIR" as const,
    a,
    b,
    status: "VERIFIED_COMPATIBLE" as const,
    reason: "Synthetic fixture: explicitly compatible.",
    evidence: [],
  };
}

export const SYNTHETIC_BENEFIT_CATALOGUE: BenefitCatalogue = {
  dataset: "SYNTHETIC",
  version: "fixture-1",
  description:
    "Synthetic demonstration fixture for the BenefitStack optimiser. Not real schemes; amounts are illustrative test values.",
  entries: [
    syntheticScheme(ids[0], "A", 25_000),
    syntheticScheme(ids[1], "B", 18_000),
    syntheticScheme(ids[2], "C", 8_000),
    syntheticScheme(ids[3], "D", 6_000),
  ],
  rules: [
    {
      type: "PAIR",
      a: ids[0],
      b: ids[1],
      status: "VERIFIED_INCOMPATIBLE",
      reason: "Synthetic fixture: Scheme A and Scheme B are mutually exclusive.",
      evidence: [],
    },
    compatible(ids[0], ids[2]),
    compatible(ids[0], ids[3]),
    compatible(ids[1], ids[2]),
    compatible(ids[1], ids[3]),
    compatible(ids[2], ids[3]),
  ],
};

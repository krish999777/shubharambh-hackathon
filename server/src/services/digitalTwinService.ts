/**
 * Welfare Digital Twin.
 *
 * Runs the *same* eligibility engine and BenefitStack optimiser over two
 * profiles — the citizen's actual profile and a hypothetical one (actual +
 * changes) — and reports exactly what would change. Nothing is re-implemented
 * here: the twin is a comparison of two authoritative evaluations.
 */
import { computeBenefitStack, BenefitStackResult } from "./benefitStackService.js";
import { evaluateEligibility, EligibilityStatus } from "./eligibilityEngine.js";
import type { BenefitCatalogue } from "../types/benefit.js";
import type { CitizenProfile, CitizenProfileKey } from "../types/profile.js";

export type StatusChange = "GAINED" | "LOST" | "IMPROVED" | "WORSENED" | "UNCHANGED";

export interface TwinSchemeDiff {
  schemeId: string;
  name: string;
  before: EligibilityStatus;
  after: EligibilityStatus;
  change: StatusChange;
  /** Criteria whose outcome differs between the two profiles. */
  changedCriteria: Array<{ label: string; before: string; after: string; explanation: string }>;
}

export interface DigitalTwinResult {
  changes: Array<{ fact: CitizenProfileKey; before: unknown; after: unknown }>;
  actual: BenefitStackResult;
  hypothetical: BenefitStackResult;
  schemeDiffs: TwinSchemeDiff[];
  /** Hypothetical confirmed total minus actual confirmed total. */
  totalDelta: number;
  newlyEligible: string[];
  noLongerEligible: string[];
}

const RANK: Record<EligibilityStatus, number> = {
  INELIGIBLE: 0,
  RESOLVABLE: 1,
  NEEDS_INFORMATION: 2,
  LIKELY_ELIGIBLE: 3,
  ELIGIBLE: 4,
};

function classify(before: EligibilityStatus, after: EligibilityStatus): StatusChange {
  if (before === after) return "UNCHANGED";
  if (after === "ELIGIBLE" && before !== "ELIGIBLE") return "GAINED";
  if (before === "ELIGIBLE" && after !== "ELIGIBLE") return "LOST";
  return RANK[after] > RANK[before] ? "IMPROVED" : "WORSENED";
}

/** Apply a hypothetical patch; `null` values clear a fact (become unknown). */
export function applyHypothesis(
  actual: CitizenProfile,
  patch: Record<string, unknown>
): CitizenProfile {
  const next: Record<string, unknown> = { ...actual };
  for (const [k, v] of Object.entries(patch)) {
    if (v === null || v === undefined) delete next[k];
    else next[k] = v;
  }
  return next as CitizenProfile;
}

export function compareProfiles(
  catalogue: BenefitCatalogue,
  actualProfile: CitizenProfile,
  hypotheticalProfile: CitizenProfile,
  horizonMonths: number
): DigitalTwinResult {
  const actual = computeBenefitStack(catalogue, { profile: actualProfile, horizonMonths });
  const hypothetical = computeBenefitStack(catalogue, { profile: hypotheticalProfile, horizonMonths });

  const keys = new Set<CitizenProfileKey>([
    ...(Object.keys(actualProfile) as CitizenProfileKey[]),
    ...(Object.keys(hypotheticalProfile) as CitizenProfileKey[]),
  ]);
  const changes = Array.from(keys)
    .filter((k) => actualProfile[k] !== hypotheticalProfile[k])
    .map((fact) => ({ fact, before: actualProfile[fact], after: hypotheticalProfile[fact] }));

  const schemeDiffs: TwinSchemeDiff[] = catalogue.entries.map((entry) => {
    const a = evaluateEligibility(actualProfile, entry.eligibility);
    const h = evaluateEligibility(hypotheticalProfile, entry.eligibility);
    const changedCriteria = h.checks
      .map((hc, i) => ({ hc, ac: a.checks[i] }))
      .filter(({ hc, ac }) => hc.outcome !== ac.outcome)
      .map(({ hc, ac }) => ({
        label: hc.label,
        before: ac.outcome,
        after: hc.outcome,
        explanation: hc.explanation,
      }));
    return {
      schemeId: entry.id,
      name: entry.name,
      before: a.status,
      after: h.status,
      change: classify(a.status, h.status),
      changedCriteria,
    };
  });

  return {
    changes,
    actual,
    hypothetical,
    schemeDiffs,
    totalDelta: hypothetical.recommended.total - actual.recommended.total,
    newlyEligible: schemeDiffs.filter((d) => d.change === "GAINED").map((d) => d.schemeId),
    noLongerEligible: schemeDiffs.filter((d) => d.change === "LOST").map((d) => d.schemeId),
  };
}

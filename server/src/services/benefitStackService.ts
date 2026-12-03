/**
 * BenefitStack service — classifies catalogue schemes for a citizen profile
 * using the shared eligibility engine, resolves compatibility, and runs the
 * exact optimiser to find the most valuable compatible combination.
 *
 * Pure: the catalogue is passed in, and directory linkage (whether a scheme
 * slug exists in the `schemes` table) is applied by the route layer.
 */
import {
  CombinedCap,
  CompatibilityStatus,
  ExclusionReason,
  explainExclusions,
  GroupLimit,
  OptimizationProblem,
  optimizeBenefits,
  Optimality,
  PairRelation,
  SelectionViolation,
  evaluateSelection,
  CapReduction,
} from "./benefitOptimizer.js";
import {
  CriterionCheck,
  EligibilityStatus,
  evaluateEligibility,
  Evidence,
} from "./eligibilityEngine.js";
import type { CitizenProfile, CitizenProfileKey } from "../types/profile.js";
import {
  BenefitCatalogue,
  BenefitFrequency,
  BenefitSchemeEntry,
  CompatibilityRule,
  DIRECT_CASH_KINDS,
} from "../types/benefit.js";

export const HORIZON_OPTIONS = [12, 36, 60] as const;
export type HorizonMonths = (typeof HORIZON_OPTIONS)[number];

/**
 * Convert an amount paid at `frequency` into the value receivable over the
 * horizon. One-time payments are counted once (assumed receivable within the
 * horizon); recurring payments are scaled to the horizon length.
 */
export function normaliseAmount(
  amount: number,
  frequency: BenefitFrequency,
  horizonMonths: number
): number {
  switch (frequency) {
    case "ONE_TIME":
      return amount;
    case "MONTHLY":
      return amount * horizonMonths;
    case "ANNUAL":
      return (amount * horizonMonths) / 12;
  }
}

export type CompatibilityBasis =
  | "EXPLICIT_RULE"
  | "EXCLUSION_CLAUSE"
  | "EXHAUSTIVE_EXCLUSION_LISTS"
  | "NO_OFFICIAL_EVIDENCE";

export interface PairCompatibility {
  a: string;
  b: string;
  status: CompatibilityStatus;
  basis: CompatibilityBasis;
  reason: string;
  evidence: Evidence[];
}

/**
 * Resolve the compatibility of two schemes. Order of precedence:
 *  1. An explicit PAIR rule from official guidance.
 *  2. An exclusion clause on one scheme that names a tag the other carries.
 *  3. Both schemes' official exclusion lists are complete and neither names
 *     the other → compatible (basis disclosed as derived).
 *  4. Otherwise UNKNOWN — compatibility is never assumed.
 */
export function resolvePairCompatibility(
  a: BenefitSchemeEntry,
  b: BenefitSchemeEntry,
  rules: readonly CompatibilityRule[]
): PairCompatibility {
  for (const r of rules) {
    if (r.type === "PAIR" && ((r.a === a.id && r.b === b.id) || (r.a === b.id && r.b === a.id))) {
      return { a: a.id, b: b.id, status: r.status, basis: "EXPLICIT_RULE", reason: r.reason, evidence: r.evidence };
    }
  }
  for (const [x, y] of [
    [a, b],
    [b, a],
  ] as const) {
    const clause = x.excludesRecipientsOfTags.find((t) => y.tags.includes(t.tag));
    if (clause) {
      return {
        a: a.id,
        b: b.id,
        status: "VERIFIED_INCOMPATIBLE",
        basis: "EXCLUSION_CLAUSE",
        reason: `${x.shortName}: ${clause.reason}`,
        evidence: clause.evidence,
      };
    }
  }
  if (a.exclusionsExhaustive.value && b.exclusionsExhaustive.value) {
    return {
      a: a.id,
      b: b.id,
      status: "VERIFIED_COMPATIBLE",
      basis: "EXHAUSTIVE_EXCLUSION_LISTS",
      reason: `Neither ${a.shortName} nor ${b.shortName} lists the other (or its benefit type) among its official exclusion criteria.`,
      evidence: [...a.exclusionsExhaustive.evidence, ...b.exclusionsExhaustive.evidence],
    };
  }
  return {
    a: a.id,
    b: b.id,
    status: "UNKNOWN",
    basis: "NO_OFFICIAL_EVIDENCE",
    reason: `No official source confirms whether ${a.shortName} and ${b.shortName} can be received together.`,
    evidence: [],
  };
}

export interface SchemeBenefitView {
  id: string;
  name: string;
  shortName: string;
  ministry: string;
  dataset: BenefitSchemeEntry["dataset"];
  summary: string;
  officialUrl: string;
  applyUrl: string | null;
  myschemeSlug: string | null;
  /** Set by the route layer: true when the slug exists in the scheme directory. */
  inDirectory: boolean;
  kind: BenefitSchemeEntry["benefit"]["kind"];
  frequency: BenefitFrequency;
  amount: BenefitSchemeEntry["benefit"]["amount"];
  paymentNote?: string;
  nonCashDescription?: string;
  /** Conservative value over the horizon (uses amount.min). */
  horizonValue: number | null;
  /** Highest value over the horizon the rules allow (uses amount.max). */
  horizonValueMax: number | null;
  recipientScope: BenefitSchemeEntry["benefit"]["recipientScope"];
  certainty: BenefitSchemeEntry["benefit"]["certainty"];
  expenseCategory: BenefitSchemeEntry["benefit"]["expenseCategory"];
  centralShareOnly: boolean;
  verification: BenefitSchemeEntry["benefit"]["verification"];
  benefitEvidence: Evidence[];
  notes: string[];
  documents: string[];
  lastVerifiedOn: string;
  eligibility: {
    status: EligibilityStatus;
    checks: CriterionCheck[];
    /** Checks the citizen must confirm outside the profile. */
    manualChecks: Array<{ criterionId: string; label: string; note: string; blocking: boolean }>;
  };
}

export interface BenefitStackResult {
  dataset: BenefitCatalogue["dataset"];
  catalogueVersion: string;
  catalogueDescription: string;
  horizonMonths: number;
  objective: string;
  recommended: {
    schemeIds: string[];
    total: number;
    oneTimeTotal: number;
    recurringTotal: number;
    rawSum: number;
    capReductions: Array<CapReduction & { reason: string }>;
    optimality: Optimality;
    upperBound: number;
    nodesExplored: number;
    algorithm: string;
  };
  potentialIfVerified: null | {
    schemeIds: string[];
    total: number;
    additional: number;
    unverifiedPairs: PairCompatibility[];
  };
  manualSelection: null | {
    selectedIds: string[];
    ignored: Array<{ id: string; reason: string }>;
    status: "FEASIBLE_CONFIRMED" | "FEASIBLE_UNVERIFIED" | "INFEASIBLE";
    violations: SelectionViolation[];
    total: number;
    differenceFromRecommended: number;
  };
  /** Every scheme that can enter the confirmed optimisation (selectable in the UI). */
  candidates: Array<SchemeBenefitView & { inRecommended: boolean }>;
  excluded: Array<{ schemeId: string; reasons: ExclusionReason[] }>;
  conditionalOpportunities: Array<{ scheme: SchemeBenefitView; reason: string }>;
  requiresVerification: Array<{ scheme: SchemeBenefitView; reason: string }>;
  needsInformation: Array<{
    scheme: SchemeBenefitView;
    missingFacts: Array<{ fact: CitizenProfileKey; question: string }>;
  }>;
  nonCash: Array<{ scheme: SchemeBenefitView; reason: string }>;
  notEligible: Array<{ scheme: SchemeBenefitView; failures: CriterionCheck[]; resolvable: boolean }>;
  compatibility: PairCompatibility[];
  groupLimits: Array<{ id: string; memberIds: string[]; maxSelected: number; reason: string; evidence: Evidence[] }>;
  coverage: {
    catalogueSize: number;
    candidateCount: number;
    lastVerifiedOn: string[];
    notes: string[];
  };
}

export interface BenefitStackRequest {
  profile: CitizenProfile;
  horizonMonths: number;
  selectedIds?: string[];
}

const KIND_LABEL: Record<string, string> = {
  INSURANCE_COVER: "Insurance cover is a protection limit, not cash — it is never added to the cash total.",
  LOAN: "Loans must be repaid — principal is never counted as financial assistance.",
  IN_KIND: "In-kind support (goods/services) has no verified cash equivalent and is not summed.",
  CONTRIBUTORY_PENSION: "A contributory pension pays in the future after your own contributions — not counted as current assistance.",
};

function toView(entry: BenefitSchemeEntry, horizonMonths: number, evaluation: ReturnType<typeof evaluateEligibility>): SchemeBenefitView {
  const amt = entry.benefit.amount;
  const cashKind = DIRECT_CASH_KINDS.has(entry.benefit.kind);
  return {
    id: entry.id,
    name: entry.name,
    shortName: entry.shortName,
    ministry: entry.ministry,
    dataset: entry.dataset,
    summary: entry.summary,
    officialUrl: entry.officialUrl,
    applyUrl: entry.applyUrl,
    myschemeSlug: entry.myschemeSlug,
    inDirectory: false,
    kind: entry.benefit.kind,
    frequency: entry.benefit.frequency,
    amount: amt,
    paymentNote: entry.benefit.paymentNote,
    nonCashDescription: entry.benefit.nonCashDescription,
    horizonValue: amt && cashKind ? normaliseAmount(amt.min, entry.benefit.frequency, horizonMonths) : null,
    horizonValueMax: amt && cashKind ? normaliseAmount(amt.max, entry.benefit.frequency, horizonMonths) : null,
    recipientScope: entry.benefit.recipientScope,
    certainty: entry.benefit.certainty,
    expenseCategory: entry.benefit.expenseCategory,
    centralShareOnly: entry.benefit.centralShareOnly,
    verification: entry.benefit.verification,
    benefitEvidence: entry.benefit.evidence,
    notes: entry.benefit.notes,
    documents: entry.documents,
    lastVerifiedOn: entry.lastVerifiedOn,
    eligibility: {
      status: evaluation.status,
      checks: evaluation.checks,
      manualChecks: evaluation.manualChecks,
    },
  };
}

export class BenefitStackInputError extends Error {}

export function computeBenefitStack(
  catalogue: BenefitCatalogue,
  request: BenefitStackRequest
): BenefitStackResult {
  const { profile, horizonMonths } = request;
  if (!HORIZON_OPTIONS.includes(horizonMonths as HorizonMonths)) {
    throw new BenefitStackInputError(`horizonMonths must be one of ${HORIZON_OPTIONS.join(", ")}`);
  }

  const candidates: SchemeBenefitView[] = [];
  const candidateEntries: BenefitSchemeEntry[] = [];
  const conditionalOpportunities: BenefitStackResult["conditionalOpportunities"] = [];
  const requiresVerification: BenefitStackResult["requiresVerification"] = [];
  const needsInformation: BenefitStackResult["needsInformation"] = [];
  const nonCash: BenefitStackResult["nonCash"] = [];
  const notEligible: BenefitStackResult["notEligible"] = [];
  const nonCandidateReason = new Map<string, string>();

  for (const entry of catalogue.entries) {
    const evaluation = evaluateEligibility(profile, entry.eligibility);
    const view = toView(entry, horizonMonths, evaluation);

    if (evaluation.status === "INELIGIBLE" || evaluation.status === "RESOLVABLE") {
      notEligible.push({ scheme: view, failures: evaluation.failures, resolvable: evaluation.status === "RESOLVABLE" });
      nonCandidateReason.set(entry.id, "You do not currently meet this scheme's eligibility rules.");
      continue;
    }
    if (evaluation.status === "NEEDS_INFORMATION") {
      needsInformation.push({ scheme: view, missingFacts: evaluation.missingFacts });
      nonCandidateReason.set(entry.id, "Answer the pending eligibility questions first.");
      continue;
    }
    const pendingChecks = evaluation.manualChecks.filter((m) => m.blocking);
    if (!DIRECT_CASH_KINDS.has(entry.benefit.kind)) {
      const reason = KIND_LABEL[entry.benefit.kind] ?? "Not direct cash assistance.";
      nonCash.push({ scheme: view, reason });
      nonCandidateReason.set(entry.id, reason);
      continue;
    }
    if (evaluation.status === "LIKELY_ELIGIBLE") {
      const reason = `Likely eligible, but you must confirm: ${pendingChecks.map((m) => m.label).join("; ")}.`;
      conditionalOpportunities.push({ scheme: view, reason });
      nonCandidateReason.set(entry.id, reason);
      continue;
    }
    if (entry.benefit.amount === null || entry.benefit.verification !== "VERIFIED") {
      const reason =
        entry.benefit.amount === null
          ? "The benefit amount could not be verified from an official source."
          : "The benefit amount is only partially verified.";
      requiresVerification.push({ scheme: view, reason });
      nonCandidateReason.set(entry.id, reason);
      continue;
    }
    if (entry.benefit.certainty !== "ENTITLEMENT") {
      const reason =
        entry.benefit.certainty === "SELECTION_BASED"
          ? "Eligibility makes you a candidate, but beneficiaries are selected — the payment is not guaranteed."
          : entry.benefit.certainty === "REIMBURSEMENT"
            ? "Pays actual expenses up to a limit — the amount depends on what you spend."
            : "Payable in future after contributions.";
      conditionalOpportunities.push({ scheme: view, reason });
      nonCandidateReason.set(entry.id, reason);
      continue;
    }
    candidates.push(view);
    candidateEntries.push(entry);
  }

  // Pairwise compatibility among candidates.
  const compatibility: PairCompatibility[] = [];
  for (let i = 0; i < candidateEntries.length; i++) {
    for (let j = i + 1; j < candidateEntries.length; j++) {
      compatibility.push(resolvePairCompatibility(candidateEntries[i], candidateEntries[j], catalogue.rules));
    }
  }

  const candidateIds = new Set(candidateEntries.map((e) => e.id));
  const groupLimits: BenefitStackResult["groupLimits"] = [];
  const optimizerGroups: GroupLimit[] = [];
  const optimizerCaps: CombinedCap[] = [];
  const capReason = new Map<string, string>();

  for (const rule of catalogue.rules) {
    if (rule.type === "AT_MOST") {
      const memberIds = candidateEntries
        .filter(
          (e) =>
            (rule.members.ids?.includes(e.id) ?? false) ||
            (rule.members.tag !== undefined && e.tags.includes(rule.members.tag))
        )
        .map((e) => e.id);
      if (memberIds.length === 0) continue;
      groupLimits.push({ id: rule.id, memberIds, maxSelected: rule.maxSelected, reason: rule.reason, evidence: rule.evidence });
      optimizerGroups.push({ id: rule.id, members: memberIds, maxSelected: rule.maxSelected, reason: rule.reason });
    } else if (rule.type === "COMBINED_CAP") {
      const members = rule.members.filter((id) => candidateIds.has(id));
      if (members.length === 0) continue;
      optimizerCaps.push({
        id: rule.id,
        members,
        cap: normaliseAmount(rule.cap.amount, rule.cap.frequency, horizonMonths),
        reason: rule.reason,
      });
      capReason.set(rule.id, rule.reason);
    }
  }

  // UNKNOWN pairs are passed explicitly so their reasons reach the explanations.
  const pairs: PairRelation[] = compatibility.map((p) => ({
    a: p.a,
    b: p.b,
    status: p.status,
    reason: p.reason,
  }));

  const problem: OptimizationProblem = {
    items: candidates.map((c) => ({ id: c.id, value: c.horizonValue ?? 0 })),
    pairs,
    groupLimits: optimizerGroups,
    combinedCaps: optimizerCaps,
    allowUnknownPairs: false,
  };

  const best = optimizeBenefits(problem);
  const selectedSet = new Set(best.selected);
  const exclusions = explainExclusions(problem, best.selected);

  const byId = new Map(candidates.map((c) => [c.id, c]));
  let oneTimeTotal = 0;
  let recurringTotal = 0;
  for (const id of best.selected) {
    const v = byId.get(id)!;
    if (v.frequency === "ONE_TIME") oneTimeTotal += v.horizonValue ?? 0;
    else recurringTotal += v.horizonValue ?? 0;
  }
  // A cap reduction is shared pro rata by the selected members of that cap.
  for (const r of best.capReductions) {
    const members = (optimizerCaps.find((c) => c.id === r.capId)?.members ?? []).filter((id) =>
      selectedSet.has(id)
    );
    const capRaw = members.reduce((s, id) => s + (byId.get(id)?.horizonValue ?? 0), 0);
    if (capRaw <= 0) continue;
    for (const id of members) {
      const v = byId.get(id)!;
      const share = (r.reduction * (v.horizonValue ?? 0)) / capRaw;
      if (v.frequency === "ONE_TIME") oneTimeTotal -= share;
      else recurringTotal -= share;
    }
  }

  // "What if unverified compatibilities were confirmed?" — reported separately, never merged.
  let potentialIfVerified: BenefitStackResult["potentialIfVerified"] = null;
  if (compatibility.some((p) => p.status === "UNKNOWN")) {
    const optimistic = optimizeBenefits({ ...problem, allowUnknownPairs: true });
    if (optimistic.total > best.total) {
      const sel = new Set(optimistic.selected);
      potentialIfVerified = {
        schemeIds: optimistic.selected,
        total: optimistic.total,
        additional: optimistic.total - best.total,
        unverifiedPairs: compatibility.filter((p) => p.status === "UNKNOWN" && sel.has(p.a) && sel.has(p.b)),
      };
    }
  }

  let manualSelection: BenefitStackResult["manualSelection"] = null;
  if (request.selectedIds !== undefined) {
    const ignored: Array<{ id: string; reason: string }> = [];
    const valid: string[] = [];
    for (const id of Array.from(new Set(request.selectedIds))) {
      if (candidateIds.has(id)) valid.push(id);
      else
        ignored.push({
          id,
          reason: nonCandidateReason.get(id) ?? "Unknown scheme id for this catalogue.",
        });
    }
    const evaluation = evaluateSelection(problem, valid);
    manualSelection = {
      selectedIds: evaluation.selected,
      ignored,
      status: evaluation.status,
      violations: evaluation.violations,
      total: evaluation.total,
      differenceFromRecommended: evaluation.total - best.total,
    };
  }

  const lastVerified = Array.from(new Set(catalogue.entries.map((e) => e.lastVerifiedOn))).sort();

  return {
    dataset: catalogue.dataset,
    catalogueVersion: catalogue.version,
    catalogueDescription: catalogue.description,
    horizonMonths,
    objective: `Maximise verified, guaranteed direct financial assistance receivable over ${horizonMonths} months (recurring benefits scaled to the horizon, one-time benefits counted once, conservative minimum amounts). Insurance cover, loans, in-kind support, selection-based and reimbursement benefits are reported separately and never added.`,
    recommended: {
      schemeIds: best.selected,
      total: best.total,
      oneTimeTotal: Math.round(oneTimeTotal),
      recurringTotal: Math.round(recurringTotal),
      rawSum: best.rawSum,
      capReductions: best.capReductions.map((r) => ({ ...r, reason: capReason.get(r.capId) ?? "" })),
      optimality: best.optimality,
      upperBound: best.upperBound,
      nodesExplored: best.nodesExplored,
      algorithm: best.algorithm,
    },
    potentialIfVerified,
    manualSelection,
    candidates: candidates.map((c) => ({ ...c, inRecommended: selectedSet.has(c.id) })),
    excluded: Array.from(exclusions, ([schemeId, reasons]) => ({ schemeId, reasons })),
    conditionalOpportunities,
    requiresVerification,
    needsInformation,
    nonCash,
    notEligible,
    compatibility,
    groupLimits,
    coverage: {
      catalogueSize: catalogue.entries.length,
      candidateCount: candidates.length,
      lastVerifiedOn: lastVerified,
      notes:
        catalogue.dataset === "SYNTHETIC"
          ? ["Synthetic demonstration data — these are not real government schemes."]
          : [
              `BenefitStack optimises over a curated, evidence-backed subset of ${catalogue.entries.length} Central schemes whose amounts and rules were checked against official sources. The full scheme directory is not affected.`,
              "Amounts marked 'Central share' may be increased by your State/UT — check your State portal.",
              "Always confirm the final amount and eligibility with the official portal before applying.",
            ],
    },
  };
}

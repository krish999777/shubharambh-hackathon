/**
 * Deterministic, explainable eligibility engine.
 *
 * Pure (no I/O). Evaluates a CitizenProfile against a list of typed criteria
 * and classifies every criterion as PASS / FAIL / UNKNOWN with a reason.
 *
 * This is the single rule evaluator used for per-scheme explainable decisions
 * (BenefitStack today; Digital Twin, Adaptive Questionnaire and Navigator
 * build on the same function). The SQL matcher in `eligibilityService.ts`
 * stays as the high-volume directory pre-filter; `criteriaFromSchemeSummary`
 * maps those same database columns into criteria so both paths share one
 * definition of each rule's meaning.
 *
 * Semantics:
 *  - A fact the citizen has not provided yields UNKNOWN, never PASS or FAIL.
 *  - Any FAIL → INELIGIBLE, unless every failing criterion is RESOLVABLE
 *    (something the citizen can obtain or change), which yields RESOLVABLE.
 *  - No FAIL but some UNKNOWN that a profile answer can settle → NEEDS_INFORMATION.
 *  - No FAIL, every profile fact known, but blocking MANUAL checks remain
 *    (rules that depend on facts outside the profile, e.g. holding a specific
 *    card) → LIKELY_ELIGIBLE.
 *  - All PASS → ELIGIBLE.
 *
 * Rule kinds ANY_OF (any one route qualifies) and MANUAL (a rule the profile
 * cannot represent) let official "any one of the following" lists be encoded
 * faithfully instead of being narrowed to the routes we can model.
 */
import {
  BooleanFactKey,
  CitizenProfile,
  CitizenProfileKey,
  EducationLevel,
  NumericFactKey,
  PROFILE_FACT_QUESTIONS,
} from "../types/profile.js";
import { SchemeSummary } from "../types/scheme.js";

export interface Evidence {
  /** Short verbatim excerpt from the official source. */
  quote: string;
  /** Official URL the excerpt was taken from. */
  sourceUrl: string;
}

/** Where a criterion's rule came from — establishes how far it can be trusted. */
export type CriterionProvenance =
  /** Curated by hand from an official government source (quote + URL recorded). */
  | "CURATED_OFFICIAL"
  /** Structured column supplied by the scheme dataset (not independently verified). */
  | "DATASET_STRUCTURED"
  /** Derived heuristically from dataset prose during ingestion. */
  | "DATASET_INFERRED"
  /** Synthetic test / demo fixture — never presented as a real rule. */
  | "SYNTHETIC";

/**
 * STRUCTURAL: an inherent circumstance (age, caste, income tax status).
 * RESOLVABLE: a requirement the citizen can act on (registration, enrolment, a certificate).
 */
export type CriterionNature = "STRUCTURAL" | "RESOLVABLE";

type CriterionRule =
  | { kind: "AGE_RANGE"; min?: number; max?: number }
  | { kind: "GENDER"; allowed: Array<"male" | "female" | "transgender"> }
  | { kind: "CASTE"; allowed: Array<"General" | "OBC" | "SC" | "ST"> }
  | { kind: "FAMILY_INCOME_MAX"; max: number }
  | { kind: "RESIDENCE"; allowed: Array<"rural" | "urban"> }
  | { kind: "STATE"; allowed: string[] }
  | { kind: "FLAG"; fact: BooleanFactKey; required: boolean }
  | { kind: "NUMBER_MIN"; fact: NumericFactKey; min: number }
  | { kind: "NUMBER_MAX"; fact: NumericFactKey; max: number }
  | { kind: "NUMBER_EQUALS"; fact: NumericFactKey; value: number }
  | { kind: "EDUCATION_LEVEL"; allowed: EducationLevel[] }
  | { kind: "OCCUPATION"; allowed: string[] }
  /** Satisfied when any option is satisfied; FAIL only when every option fails. */
  | { kind: "ANY_OF"; options: CriterionRule[] }
  /**
   * A rule that depends on something outside the profile. Always UNKNOWN.
   * Non-blocking checks are shown to the citizen but never change the status.
   */
  | { kind: "MANUAL"; note: string; blocking?: boolean };

export type EligibilityCriterion = CriterionRule & {
  /** Stable identifier, unique within one scheme. */
  id: string;
  /** Citizen-facing description of the rule. */
  label: string;
  nature?: CriterionNature;
  provenance: CriterionProvenance;
  evidence?: Evidence[];
};

export type CriterionOutcome = "PASS" | "FAIL" | "UNKNOWN";

export interface CriterionCheck {
  criterionId: string;
  label: string;
  outcome: CriterionOutcome;
  nature: CriterionNature;
  provenance: CriterionProvenance;
  /** Plain-language explanation of the outcome for this citizen. */
  explanation: string;
  /** Profile fact consulted by this rule (null for rules with no single fact). */
  fact: CitizenProfileKey | null;
  /** Profile facts whose answers would settle an UNKNOWN outcome. */
  unknownFacts: CitizenProfileKey[];
  /** Question to ask when the outcome is UNKNOWN. */
  question?: string;
  /** True for MANUAL checks that must be confirmed outside the profile. */
  manual: boolean;
  /** Whether an unresolved manual check blocks a definite status. */
  blocking: boolean;
  evidence: Evidence[];
}

export type EligibilityStatus =
  | "ELIGIBLE"
  | "LIKELY_ELIGIBLE"
  | "NEEDS_INFORMATION"
  | "RESOLVABLE"
  | "INELIGIBLE";

export interface EligibilityEvaluation {
  status: EligibilityStatus;
  checks: CriterionCheck[];
  /** Facts the citizen has not provided that would decide this scheme. */
  missingFacts: Array<{ fact: CitizenProfileKey; question: string }>;
  /** Checks the citizen must confirm outside the profile (blocking and informational). */
  manualChecks: Array<{ criterionId: string; label: string; note: string; blocking: boolean }>;
  /** Criteria the citizen fails. */
  failures: CriterionCheck[];
}

const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

function factOf(rule: CriterionRule): CitizenProfileKey | null {
  switch (rule.kind) {
    case "ANY_OF":
      return null;
    case "MANUAL":
      return null;
    case "AGE_RANGE":
      return "age";
    case "GENDER":
      return "gender";
    case "CASTE":
      return "caste";
    case "FAMILY_INCOME_MAX":
      return "annualIncome";
    case "RESIDENCE":
      return "residence";
    case "STATE":
      return "state";
    case "EDUCATION_LEVEL":
      return "educationLevel";
    case "OCCUPATION":
      return "occupation";
    case "FLAG":
    case "NUMBER_MIN":
    case "NUMBER_MAX":
    case "NUMBER_EQUALS":
      return rule.fact;
  }
}

interface Judgement {
  outcome: CriterionOutcome;
  explanation: string;
  unknownFacts: CitizenProfileKey[];
}

function judge(profile: CitizenProfile, rule: CriterionRule): Judgement {
  if (rule.kind === "MANUAL") {
    return { outcome: "UNKNOWN", explanation: rule.note, unknownFacts: [] };
  }
  if (rule.kind === "ANY_OF") {
    const results = rule.options.map((o) => judge(profile, o));
    const passed = results.find((r) => r.outcome === "PASS");
    if (passed) return { outcome: "PASS", explanation: passed.explanation, unknownFacts: [] };
    const unknownFacts = Array.from(new Set(results.flatMap((r) => r.unknownFacts)));
    if (results.every((r) => r.outcome === "FAIL")) {
      return {
        outcome: "FAIL",
        explanation: `None of the qualifying routes apply: ${results.map((r) => r.explanation).join(" ")}`,
        unknownFacts: [],
      };
    }
    return {
      outcome: "UNKNOWN",
      explanation: `Any one of these qualifies: ${results.map((r) => r.explanation).join(" ")}`,
      unknownFacts,
    };
  }
  const base = judgeLeaf(profile, rule);
  const fact = factOf(rule);
  return { ...base, unknownFacts: base.outcome === "UNKNOWN" && fact ? [fact] : [] };
}

function judgeLeaf(
  profile: CitizenProfile,
  rule: Exclude<CriterionRule, { kind: "ANY_OF" } | { kind: "MANUAL" }>
): { outcome: CriterionOutcome; explanation: string } {
  switch (rule.kind) {
    case "AGE_RANGE": {
      const age = profile.age;
      const range =
        rule.min !== undefined && rule.max !== undefined
          ? `${rule.min}–${rule.max} years`
          : rule.min !== undefined
            ? `${rule.min} years or older`
            : `${rule.max} years or younger`;
      if (age === undefined) return { outcome: "UNKNOWN", explanation: `Requires age ${range}.` };
      const ok =
        (rule.min === undefined || age >= rule.min) && (rule.max === undefined || age <= rule.max);
      return {
        outcome: ok ? "PASS" : "FAIL",
        explanation: ok ? `Age ${age} is within ${range}.` : `Age ${age} is outside ${range}.`,
      };
    }
    case "GENDER": {
      if (!profile.gender) {
        return { outcome: "UNKNOWN", explanation: `Open to: ${rule.allowed.join(", ")}.` };
      }
      const ok = rule.allowed.includes(profile.gender);
      return {
        outcome: ok ? "PASS" : "FAIL",
        explanation: ok
          ? `Open to ${profile.gender} applicants.`
          : `Only open to ${rule.allowed.join(", ")} applicants.`,
      };
    }
    case "CASTE": {
      if (!profile.caste) {
        return { outcome: "UNKNOWN", explanation: `Reserved for ${rule.allowed.join(" / ")}.` };
      }
      const ok = rule.allowed.includes(profile.caste);
      return {
        outcome: ok ? "PASS" : "FAIL",
        explanation: ok
          ? `${profile.caste} category is covered.`
          : `Reserved for ${rule.allowed.join(" / ")}; you indicated ${profile.caste}.`,
      };
    }
    case "FAMILY_INCOME_MAX": {
      const inc = profile.annualIncome;
      if (inc === undefined) {
        return { outcome: "UNKNOWN", explanation: `Family income must not exceed ${inr(rule.max)} per year.` };
      }
      const ok = inc <= rule.max;
      return {
        outcome: ok ? "PASS" : "FAIL",
        explanation: ok
          ? `Family income ${inr(inc)} is within the ${inr(rule.max)} limit.`
          : `Family income ${inr(inc)} exceeds the ${inr(rule.max)} limit.`,
      };
    }
    case "RESIDENCE": {
      if (!profile.residence) {
        return { outcome: "UNKNOWN", explanation: `Only for ${rule.allowed.join(" / ")} residents.` };
      }
      const ok = rule.allowed.includes(profile.residence);
      return {
        outcome: ok ? "PASS" : "FAIL",
        explanation: ok
          ? `${profile.residence} residence is covered.`
          : `Only for ${rule.allowed.join(" / ")} residents.`,
      };
    }
    case "STATE": {
      if (rule.allowed.length === 0 || rule.allowed.includes("All")) {
        return { outcome: "PASS", explanation: "Available across India." };
      }
      if (!profile.state) {
        return { outcome: "UNKNOWN", explanation: `Only for residents of ${rule.allowed.join(", ")}.` };
      }
      const ok = rule.allowed.some((s) => s.toLowerCase() === profile.state!.toLowerCase());
      return {
        outcome: ok ? "PASS" : "FAIL",
        explanation: ok
          ? `Available in ${profile.state}.`
          : `Only for residents of ${rule.allowed.join(", ")}.`,
      };
    }
    case "FLAG": {
      const value = profile[rule.fact];
      if (value === undefined) {
        return { outcome: "UNKNOWN", explanation: "Not answered yet." };
      }
      const ok = value === rule.required;
      return { outcome: ok ? "PASS" : "FAIL", explanation: ok ? "Satisfied." : "Not satisfied." };
    }
    case "NUMBER_MIN":
    case "NUMBER_MAX":
    case "NUMBER_EQUALS": {
      const value = profile[rule.fact];
      if (value === undefined) {
        return { outcome: "UNKNOWN", explanation: "Not answered yet." };
      }
      const ok =
        rule.kind === "NUMBER_MIN"
          ? value >= rule.min
          : rule.kind === "NUMBER_MAX"
            ? value <= rule.max
            : value === rule.value;
      return { outcome: ok ? "PASS" : "FAIL", explanation: ok ? "Satisfied." : "Not satisfied." };
    }
    case "EDUCATION_LEVEL": {
      if (!profile.educationLevel) {
        return { outcome: "UNKNOWN", explanation: "Depends on your current class / course." };
      }
      const ok = rule.allowed.includes(profile.educationLevel);
      return {
        outcome: ok ? "PASS" : "FAIL",
        explanation: ok ? "Your course level is covered." : "Your course level is not covered.",
      };
    }
    case "OCCUPATION": {
      if (!profile.occupation) {
        return { outcome: "UNKNOWN", explanation: `Targeted at: ${rule.allowed.join(", ")}.` };
      }
      const ok = rule.allowed.some((o) => o.toLowerCase() === profile.occupation!.toLowerCase());
      return {
        outcome: ok ? "PASS" : "FAIL",
        explanation: ok
          ? `Targeted at ${profile.occupation}.`
          : `Targeted at ${rule.allowed.join(", ")}.`,
      };
    }
  }
}

export function evaluateCriterion(
  profile: CitizenProfile,
  criterion: EligibilityCriterion
): CriterionCheck {
  const fact = factOf(criterion);
  const { outcome, explanation, unknownFacts } = judge(profile, criterion);
  const firstUnknown = unknownFacts[0];
  return {
    criterionId: criterion.id,
    label: criterion.label,
    outcome,
    nature: criterion.nature ?? "STRUCTURAL",
    provenance: criterion.provenance,
    explanation,
    fact,
    unknownFacts,
    question: firstUnknown ? PROFILE_FACT_QUESTIONS[firstUnknown] : undefined,
    manual: criterion.kind === "MANUAL",
    blocking: criterion.kind === "MANUAL" ? criterion.blocking !== false : true,
    evidence: criterion.evidence ?? [],
  };
}

export function evaluateEligibility(
  profile: CitizenProfile,
  criteria: readonly EligibilityCriterion[]
): EligibilityEvaluation {
  const checks = criteria.map((c) => evaluateCriterion(profile, c));
  const failures = checks.filter((c) => c.outcome === "FAIL");
  const unknown = checks.filter((c) => c.outcome === "UNKNOWN");

  const missing = new Map<CitizenProfileKey, string>();
  for (const c of unknown) {
    for (const f of c.unknownFacts) {
      if (!missing.has(f)) missing.set(f, PROFILE_FACT_QUESTIONS[f]);
    }
  }
  // Unknown outcomes no profile answer can settle are manual checks. A criterion that
  // mixes answerable facts with a manual route stays NEEDS_INFORMATION until answered.
  const manualUnknown = unknown.filter((c) => c.unknownFacts.length === 0);
  const manualChecks = manualUnknown.map((c) => ({
    criterionId: c.criterionId,
    label: c.label,
    note: c.explanation,
    blocking: c.blocking,
  }));
  const answerable = unknown.filter((c) => c.unknownFacts.length > 0);

  let status: EligibilityStatus;
  if (failures.length > 0) {
    status = failures.every((f) => f.nature === "RESOLVABLE") ? "RESOLVABLE" : "INELIGIBLE";
  } else if (answerable.length > 0) {
    status = "NEEDS_INFORMATION";
  } else if (manualChecks.some((m) => m.blocking)) {
    status = "LIKELY_ELIGIBLE";
  } else {
    status = "ELIGIBLE";
  }

  return {
    status,
    checks,
    missingFacts: Array.from(missing, ([fact, question]) => ({ fact, question })),
    manualChecks,
    failures,
  };
}

/**
 * Map the structured eligibility columns of a directory scheme into criteria
 * so the same engine can explain directory matches. Columns derived from
 * prose during ingestion (student flag, occupation tags) are marked
 * DATASET_INFERRED; the rest are DATASET_STRUCTURED.
 */
export function criteriaFromSchemeSummary(
  scheme: SchemeSummary,
  eligibilityStates: string[] = []
): EligibilityCriterion[] {
  const out: EligibilityCriterion[] = [];
  const e = scheme.eligibilitySummary;

  if (e.ageMin !== null || e.ageMax !== null) {
    out.push({
      id: "age",
      kind: "AGE_RANGE",
      min: e.ageMin ?? undefined,
      max: e.ageMax ?? undefined,
      label: "Age limit",
      provenance: "DATASET_STRUCTURED",
    });
  }
  const g = e.gender.toLowerCase();
  if (g === "male" || g === "female" || g === "transgender") {
    out.push({ id: "gender", kind: "GENDER", allowed: [g], label: "Gender", provenance: "DATASET_STRUCTURED" });
  }
  const castes = e.caste.filter(
    (c): c is "General" | "OBC" | "SC" | "ST" =>
      c === "General" || c === "OBC" || c === "SC" || c === "ST"
  );
  if (castes.length > 0) {
    out.push({ id: "caste", kind: "CASTE", allowed: castes, label: "Social category", provenance: "DATASET_STRUCTURED" });
  }
  if (e.incomeMax !== null) {
    out.push({
      id: "income",
      kind: "FAMILY_INCOME_MAX",
      max: e.incomeMax,
      label: "Family income limit",
      provenance: "DATASET_STRUCTURED",
    });
  }
  const r = e.residence.toLowerCase();
  if (r === "rural" || r === "urban") {
    out.push({ id: "residence", kind: "RESIDENCE", allowed: [r], label: "Area of residence", provenance: "DATASET_STRUCTURED" });
  }
  const states = eligibilityStates.length > 0 ? eligibilityStates : scheme.level === "Central" ? ["All"] : [scheme.state];
  if (!states.includes("All")) {
    out.push({ id: "state", kind: "STATE", allowed: states, label: "State / UT", provenance: "DATASET_STRUCTURED" });
  }
  if (e.disability) {
    out.push({ id: "disability", kind: "FLAG", fact: "disability", required: true, label: "Persons with disability", provenance: "DATASET_STRUCTURED" });
  }
  if (e.bpl) {
    out.push({ id: "bpl", kind: "FLAG", fact: "bpl", required: true, label: "BPL household", provenance: "DATASET_STRUCTURED" });
  }
  if (scheme.isStudentScheme) {
    out.push({ id: "student", kind: "FLAG", fact: "isStudent", required: true, label: "Currently a student", provenance: "DATASET_INFERRED" });
  }
  if (scheme.occupationTags.length > 0) {
    out.push({
      id: "occupation",
      kind: "OCCUPATION",
      allowed: scheme.occupationTags,
      label: "Target occupation",
      provenance: "DATASET_INFERRED",
    });
  }
  return out;
}

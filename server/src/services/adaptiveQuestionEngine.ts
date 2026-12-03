/**
 * Adaptive questionnaire engine.
 *
 * Pure. Given the citizen's current profile and the schemes being evaluated,
 * pick the next question that resolves the most uncertainty — instead of
 * asking a fixed form top to bottom.
 *
 * For every unanswered profile fact we count the schemes whose status is
 * currently NEEDS_INFORMATION and that consult that fact. The ranking is
 * deterministic:
 *   1. facts that gate the most undecided schemes first,
 *   2. weighted by the benefit value those schemes could unlock,
 *   3. ties broken by fact name.
 *
 * A fact is never asked again once answered, and a fact that cannot change
 * any scheme's status (all dependent schemes already INELIGIBLE) is skipped —
 * so the questionnaire gets shorter as the profile gets more decisive.
 */
import { evaluateEligibility, EligibilityCriterion } from "./eligibilityEngine.js";
import { CitizenProfile, CitizenProfileKey, PROFILE_FACT_QUESTIONS } from "../types/profile.js";

export interface QuestionnaireScheme {
  id: string;
  name: string;
  criteria: readonly EligibilityCriterion[];
  /** Annual-equivalent INR value used only to weight question priority. */
  weight?: number;
}

export interface NextQuestion {
  fact: CitizenProfileKey;
  question: string;
  /** Schemes whose status is still undecided and depends on this fact. */
  resolvesSchemes: Array<{ id: string; name: string }>;
  priorityScore: number;
}

export interface QuestionnaireState {
  next: NextQuestion | null;
  remaining: NextQuestion[];
  /** Number of schemes still undecided (NEEDS_INFORMATION). */
  undecidedSchemes: number;
  totalSchemes: number;
  /** 0–100: share of schemes with a definite status. */
  completeness: number;
}

export function nextQuestions(
  profile: CitizenProfile,
  schemes: readonly QuestionnaireScheme[],
  options: { skip?: readonly CitizenProfileKey[] } = {}
): QuestionnaireState {
  const skip = new Set(options.skip ?? []);
  const byFact = new Map<CitizenProfileKey, Map<string, { id: string; name: string; weight: number }>>();
  let undecided = 0;

  for (const scheme of schemes) {
    const evaluation = evaluateEligibility(profile, scheme.criteria);
    if (evaluation.status !== "NEEDS_INFORMATION") continue;
    undecided += 1;
    for (const m of evaluation.missingFacts) {
      if (skip.has(m.fact)) continue;
      const bucket = byFact.get(m.fact) ?? new Map();
      bucket.set(scheme.id, { id: scheme.id, name: scheme.name, weight: scheme.weight ?? 1 });
      byFact.set(m.fact, bucket);
    }
  }

  const ranked: NextQuestion[] = Array.from(byFact, ([fact, bucket]) => {
    const list = Array.from(bucket.values());
    const weight = list.reduce((s, x) => s + x.weight, 0);
    return {
      fact,
      question: PROFILE_FACT_QUESTIONS[fact],
      resolvesSchemes: list.map(({ id, name }) => ({ id, name })),
      priorityScore: list.length * 1_000_000 + weight,
    };
  }).sort((a, b) => b.priorityScore - a.priorityScore || (a.fact < b.fact ? -1 : 1));

  const total = schemes.length;
  return {
    next: ranked[0] ?? null,
    remaining: ranked.slice(1),
    undecidedSchemes: undecided,
    totalSchemes: total,
    completeness: total === 0 ? 100 : Math.round(((total - undecided) / total) * 100),
  };
}

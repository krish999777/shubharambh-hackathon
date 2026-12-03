import type { EligibilityCriterion, Evidence } from "../services/eligibilityEngine.js";

/**
 * BenefitStack catalogue domain types.
 *
 * A catalogue entry overlays verified, structured benefit facts on top of a
 * scheme. The scheme directory (`schemes` table) remains the source for
 * descriptive scheme records; the catalogue holds the facts that the directory
 * dataset does not provide in structured form (amounts, frequency, certainty,
 * compatibility rules) together with the official evidence for each.
 */

export type BenefitKind =
  | "CASH_DBT"
  | "SCHOLARSHIP"
  | "PENSION"
  | "HOUSING_GRANT"
  | "INSURANCE_COVER"
  | "LOAN"
  | "IN_KIND"
  | "CONTRIBUTORY_PENSION";

/** Kinds that are direct financial assistance and may be summed. */
export const DIRECT_CASH_KINDS: ReadonlySet<BenefitKind> = new Set<BenefitKind>([
  "CASH_DBT",
  "SCHOLARSHIP",
  "PENSION",
  "HOUSING_GRANT",
]);

export type BenefitFrequency = "ONE_TIME" | "MONTHLY" | "ANNUAL";

/**
 * ENTITLEMENT: fixed amount payable once eligibility (and listed procedural
 *   steps such as registration) are satisfied.
 * SELECTION_BASED: eligibility makes you a candidate, but beneficiaries are
 *   selected (priority lists, merit, quotas) — not guaranteed.
 * REIMBURSEMENT: pays actual expenses up to a limit — depends on spend.
 * FUTURE_CONTRIBUTORY: payable in future after the citizen contributes.
 */
export type BenefitCertainty =
  | "ENTITLEMENT"
  | "SELECTION_BASED"
  | "REIMBURSEMENT"
  | "FUTURE_CONTRIBUTORY";

export type RecipientScope = "INDIVIDUAL" | "HOUSEHOLD";

export type VerificationStatus = "VERIFIED" | "PARTIALLY_VERIFIED" | "UNVERIFIED";

export type CatalogueDataset = "CURATED" | "SYNTHETIC";

export interface BenefitAmount {
  /** INR per payment period (conservative / guaranteed figure). */
  min: number;
  /** INR per payment period (highest figure the rules allow). */
  max: number;
}

export interface BenefitFacts {
  kind: BenefitKind;
  /** `null` when the amount could not be verified. */
  amount: BenefitAmount | null;
  frequency: BenefitFrequency;
  /** e.g. "Paid in three instalments of ₹2,000". */
  paymentNote?: string;
  recipientScope: RecipientScope;
  certainty: BenefitCertainty;
  /** Expense / need the benefit addresses (used to explain overlaps). */
  expenseCategory:
    | "INCOME_SUPPORT"
    | "EDUCATION"
    | "MATERNITY"
    | "OLD_AGE"
    | "WIDOW_SUPPORT"
    | "DISABILITY_SUPPORT"
    | "HOUSING"
    | "HEALTH"
    | "COOKING_FUEL"
    | "TEST_ONLY";
  /** Amount is the Central share only; States/UTs may add a top-up. */
  centralShareOnly: boolean;
  /** For non-cash kinds: what is provided (e.g. "₹5 lakh hospital cover per family per year"). */
  nonCashDescription?: string;
  verification: VerificationStatus;
  evidence: Evidence[];
  notes: string[];
}

export interface TagExclusion {
  /** Recipients of any scheme carrying this tag are excluded from this scheme. */
  tag: string;
  reason: string;
  evidence: Evidence[];
}

export interface BenefitSchemeEntry {
  id: string;
  name: string;
  shortName: string;
  ministry: string;
  dataset: CatalogueDataset;
  /** Slug in the myScheme-derived `schemes` table, when known. */
  myschemeSlug: string | null;
  /** Official programme portal / guideline URL that the facts were taken from. */
  officialUrl: string;
  applyUrl: string | null;
  summary: string;
  eligibility: EligibilityCriterion[];
  benefit: BenefitFacts;
  /** Classification tags used by group / exclusion rules (e.g. "SCHOLARSHIP"). */
  tags: string[];
  /**
   * Whether the official guidelines present the exclusion criteria as a
   * complete list. Two schemes whose exclusion lists are both complete and do
   * not exclude each other are treated as compatible (basis disclosed).
   */
  exclusionsExhaustive: { value: boolean; evidence: Evidence[] };
  excludesRecipientsOfTags: TagExclusion[];
  documents: string[];
  lastVerifiedOn: string;
}

export type CompatibilityRule =
  | {
      type: "PAIR";
      a: string;
      b: string;
      status: "VERIFIED_COMPATIBLE" | "VERIFIED_INCOMPATIBLE";
      reason: string;
      evidence: Evidence[];
    }
  | {
      type: "AT_MOST";
      id: string;
      members: { ids?: string[]; tag?: string };
      maxSelected: number;
      reason: string;
      evidence: Evidence[];
    }
  | {
      type: "COMBINED_CAP";
      id: string;
      members: string[];
      cap: { amount: number; frequency: BenefitFrequency };
      reason: string;
      evidence: Evidence[];
    };

export interface BenefitCatalogue {
  dataset: CatalogueDataset;
  version: string;
  description: string;
  entries: BenefitSchemeEntry[];
  rules: CompatibilityRule[];
}

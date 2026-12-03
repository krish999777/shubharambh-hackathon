/**
 * Client mirror of the shared CitizenProfile contract and BenefitStack API
 * response (server: src/types/profile.ts, src/services/benefitStackService.ts).
 * The client only renders backend decisions — no eligibility or optimisation
 * logic lives here.
 */

export type EducationLevel =
  | "not_studying"
  | "class_1_8"
  | "class_9_10"
  | "class_11_12"
  | "diploma_iti"
  | "undergraduate"
  | "postgraduate"
  | "doctoral";

export interface CitizenProfile {
  age?: number;
  gender?: "male" | "female" | "transgender";
  state?: string;
  residence?: "rural" | "urban";
  caste?: "General" | "OBC" | "SC" | "ST";
  disability?: boolean;
  bpl?: boolean;
  isStudent?: boolean;
  occupation?: string;
  annualIncome?: number;
  monthlyIncome?: number;
  disabilityPercent?: number;
  educationLevel?: EducationLevel;
  landholdingFarmerFamily?: boolean;
  familyIncomeTaxPayer?: boolean;
  incomeTaxPayer?: boolean;
  governmentEmployee?: boolean;
  familyGovernmentEmployee?: boolean;
  familyPensionerAbove10k?: boolean;
  familyRegisteredProfessional?: boolean;
  familyConstitutionalPostHolder?: boolean;
  pregnantOrLactating?: boolean;
  childBirthOrder?: number;
  secondChildIsGirl?: boolean;
  widow?: boolean;
  socialSecurityMember?: boolean;
  houselessOrKutchaHouse?: boolean;
}

export type CitizenProfileKey = keyof CitizenProfile;

export interface Evidence {
  quote: string;
  sourceUrl: string;
}

export type CriterionOutcome = "PASS" | "FAIL" | "UNKNOWN";
export type EligibilityStatus =
  | "ELIGIBLE"
  | "LIKELY_ELIGIBLE"
  | "NEEDS_INFORMATION"
  | "RESOLVABLE"
  | "INELIGIBLE";

export interface ManualCheck {
  criterionId: string;
  label: string;
  note: string;
  blocking: boolean;
}

export interface CriterionCheck {
  criterionId: string;
  label: string;
  outcome: CriterionOutcome;
  nature: "STRUCTURAL" | "RESOLVABLE";
  provenance: string;
  explanation: string;
  fact: CitizenProfileKey | null;
  unknownFacts: CitizenProfileKey[];
  question?: string;
  manual: boolean;
  blocking: boolean;
  evidence: Evidence[];
}

export type BenefitKind =
  | "CASH_DBT"
  | "SCHOLARSHIP"
  | "PENSION"
  | "HOUSING_GRANT"
  | "INSURANCE_COVER"
  | "LOAN"
  | "IN_KIND"
  | "CONTRIBUTORY_PENSION";

export type BenefitFrequency = "ONE_TIME" | "MONTHLY" | "ANNUAL";
export type CompatibilityStatus = "VERIFIED_COMPATIBLE" | "VERIFIED_INCOMPATIBLE" | "UNKNOWN";

export interface SchemeBenefitView {
  id: string;
  name: string;
  shortName: string;
  ministry: string;
  dataset: "CURATED" | "SYNTHETIC";
  summary: string;
  officialUrl: string;
  applyUrl: string | null;
  myschemeSlug: string | null;
  inDirectory: boolean;
  kind: BenefitKind;
  frequency: BenefitFrequency;
  amount: { min: number; max: number } | null;
  paymentNote?: string;
  nonCashDescription?: string;
  horizonValue: number | null;
  horizonValueMax: number | null;
  recipientScope: "INDIVIDUAL" | "HOUSEHOLD";
  certainty: "ENTITLEMENT" | "SELECTION_BASED" | "REIMBURSEMENT" | "FUTURE_CONTRIBUTORY";
  expenseCategory: string;
  centralShareOnly: boolean;
  verification: "VERIFIED" | "PARTIALLY_VERIFIED" | "UNVERIFIED";
  benefitEvidence: Evidence[];
  notes: string[];
  documents: string[];
  lastVerifiedOn: string;
  eligibility: { status: EligibilityStatus; checks: CriterionCheck[]; manualChecks: ManualCheck[] };
}

export interface PairCompatibility {
  a: string;
  b: string;
  status: CompatibilityStatus;
  basis: "EXPLICIT_RULE" | "EXCLUSION_CLAUSE" | "EXHAUSTIVE_EXCLUSION_LISTS" | "NO_OFFICIAL_EVIDENCE";
  reason: string;
  evidence: Evidence[];
}

export interface ExclusionReason {
  type:
    | "INCOMPATIBLE_WITH_SELECTED"
    | "UNKNOWN_COMPATIBILITY_WITH_SELECTED"
    | "GROUP_LIMIT_REACHED"
    | "COMBINED_CAP_REACHED"
    | "NO_ADDITIONAL_VALUE";
  relatedIds: string[];
  message: string;
}

export interface SelectionViolation {
  type: "INCOMPATIBLE_PAIR" | "UNKNOWN_PAIR" | "GROUP_LIMIT_EXCEEDED";
  ids: string[];
  message: string;
}

export interface BenefitStackResult {
  dataset: "CURATED" | "SYNTHETIC";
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
    capReductions: Array<{ capId: string; reduction: number; reason: string }>;
    optimality: "PROVEN_OPTIMAL" | "BEST_FOUND_WITHIN_BUDGET";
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
  horizonMonths: 12 | 36 | 60;
  selectedIds?: string[];
}

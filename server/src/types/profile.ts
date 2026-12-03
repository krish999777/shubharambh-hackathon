import { z } from "zod";

/**
 * Shared Citizen Profile contract.
 *
 * One profile shape powers every welfare-intelligence feature (eligibility,
 * BenefitStack, and the future Digital Twin / Impact Simulator / Navigator).
 *
 * Every field is optional and tri-state for booleans:
 *   - `true` / `false` → the citizen has told us the fact.
 *   - `undefined`      → unknown. The eligibility engine reports UNKNOWN and
 *                        never silently treats an unknown fact as pass or fail.
 *
 * The first block mirrors the existing `EligibilityInputSchema` fields so the
 * established `/api/eligibility/match` form maps onto this contract 1:1.
 */

export const GENDERS = ["male", "female", "transgender"] as const;
export const CASTES = ["General", "OBC", "SC", "ST"] as const;
export const RESIDENCES = ["rural", "urban"] as const;

export const EDUCATION_LEVELS = [
  "not_studying",
  "class_1_8",
  "class_9_10",
  "class_11_12",
  "diploma_iti",
  "undergraduate",
  "postgraduate",
  "doctoral",
] as const;
export type EducationLevel = (typeof EDUCATION_LEVELS)[number];

const optionalBool = z.boolean().optional();

export const CitizenProfileSchema = z
  .object({
    // ── Core demographic facts (same semantics as EligibilityInputSchema) ──
    age: z.coerce.number().int().min(0).max(120).optional(),
    gender: z.enum(GENDERS).optional(),
    state: z.string().trim().min(1).max(100).optional(),
    residence: z.enum(RESIDENCES).optional(),
    caste: z.enum(CASTES).optional(),
    disability: optionalBool,
    bpl: optionalBool,
    isStudent: optionalBool,
    occupation: z.string().trim().max(80).optional(),
    /** Annual FAMILY income in INR. */
    annualIncome: z.coerce.number().min(0).max(100_000_000).optional(),

    // ── Extended facts used by curated scheme rules ──
    /** Citizen's own monthly income in INR (some schemes test individual income). */
    monthlyIncome: z.coerce.number().min(0).max(10_000_000).optional(),
    /** Percentage disability as certified (0–100). */
    disabilityPercent: z.coerce.number().min(0).max(100).optional(),
    educationLevel: z.enum(EDUCATION_LEVELS).optional(),
    /** Family owns cultivable land recorded in a member's name. */
    landholdingFarmerFamily: optionalBool,
    /** Any family member paid income tax in the last assessment year. */
    familyIncomeTaxPayer: optionalBool,
    /** Citizen personally paid income tax in the last assessment year. */
    incomeTaxPayer: optionalBool,
    /** The citizen personally holds a regular Central/State government or PSU job. */
    governmentEmployee: optionalBool,
    /** Any member of the family (husband, wife, minor children) is a serving or retired Central/State government, PSU or local-body employee (excluding MTS / Class IV / Group D). */
    familyGovernmentEmployee: optionalBool,
    /** A family member receives a monthly pension of ₹10,000 or more (excl. MTS / Class IV / Group D). */
    familyPensionerAbove10k: optionalBool,
    /** A family member is a registered professional (doctor, engineer, lawyer, CA, architect) in practice. */
    familyRegisteredProfessional: optionalBool,
    /** A family member holds/held a constitutional post, or is/was a minister, MP, MLA, mayor or district panchayat chair. */
    familyConstitutionalPostHolder: optionalBool,
    pregnantOrLactating: optionalBool,
    /** Birth order of the child for which maternity benefit is sought (1 = first child). */
    childBirthOrder: z.coerce.number().int().min(1).max(10).optional(),
    /** For a second-child maternity claim: the second child is a girl. */
    secondChildIsGirl: optionalBool,
    widow: optionalBool,
    /** Member of EPFO / NPS / ESIC. */
    socialSecurityMember: optionalBool,
    /** Household lives in a kutcha / dilapidated house and owns no pucca house. */
    houselessOrKutchaHouse: optionalBool,
  })
  .strict();

export type CitizenProfile = z.infer<typeof CitizenProfileSchema>;
export type CitizenProfileKey = keyof CitizenProfile;

/** Keys of boolean facts in the profile (used by FLAG criteria). */
export type BooleanFactKey = {
  [K in CitizenProfileKey]-?: NonNullable<CitizenProfile[K]> extends boolean ? K : never;
}[CitizenProfileKey];

/** Keys of numeric facts in the profile (used by NUMBER_* criteria). */
export type NumericFactKey = {
  [K in CitizenProfileKey]-?: NonNullable<CitizenProfile[K]> extends number ? K : never;
}[CitizenProfileKey];

/**
 * Human-readable questions for each profile fact. Shared by the eligibility
 * engine (to explain UNKNOWN outcomes) and the UI (to collect the answer).
 */
export const PROFILE_FACT_QUESTIONS: Record<CitizenProfileKey, string> = {
  age: "What is your age?",
  gender: "What is your gender?",
  state: "Which State / UT do you live in?",
  residence: "Do you live in a rural or urban area?",
  caste: "What is your social category (General / OBC / SC / ST)?",
  disability: "Do you have a disability?",
  bpl: "Is your household listed as Below Poverty Line (BPL)?",
  isStudent: "Are you currently a student?",
  occupation: "What is your primary occupation?",
  annualIncome: "What is your annual family income (₹)?",
  monthlyIncome: "What is your own monthly income (₹)?",
  disabilityPercent: "What percentage of disability is certified?",
  educationLevel: "What class / course are you currently studying in?",
  landholdingFarmerFamily: "Does your family own cultivable land recorded in a member's name?",
  familyIncomeTaxPayer: "Did any member of your family pay income tax in the last assessment year?",
  incomeTaxPayer: "Did you pay income tax in the last assessment year?",
  governmentEmployee: "Do you personally hold a regular Central/State government or PSU job?",
  familyGovernmentEmployee:
    "Is any member of your family (spouse or minor children) a serving or retired Central/State government, PSU or local-body employee (other than MTS / Class IV / Group D)?",
  familyPensionerAbove10k:
    "Does any family member receive a monthly pension of ₹10,000 or more (other than MTS / Class IV / Group D retirees)?",
  familyRegisteredProfessional:
    "Is any family member a registered doctor, engineer, lawyer, chartered accountant or architect in practice?",
  familyConstitutionalPostHolder:
    "Does any family member hold or previously hold a constitutional post, or serve as minister, MP, MLA, mayor or district panchayat chairperson?",
  pregnantOrLactating: "Are you currently pregnant or a lactating mother?",
  childBirthOrder: "Is this your first child, second child, or later?",
  secondChildIsGirl: "Is your second child a girl?",
  widow: "Are you a widow?",
  socialSecurityMember: "Are you a member of EPFO, NPS or ESIC?",
  houselessOrKutchaHouse: "Is your household houseless or living in a kutcha / dilapidated house (no pucca house)?",
};

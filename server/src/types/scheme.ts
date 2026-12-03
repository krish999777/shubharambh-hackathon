import { z } from "zod";

export const SupportedLanguageSchema = z.enum(["en", "hi", "mr"]);
export type SupportedLanguage = z.infer<typeof SupportedLanguageSchema>;

export const SchemeListQuerySchema = z.object({
  q: z.string().trim().max(200).optional(),
  level: z.enum(["Central", "State/ UT"]).optional(),
  state: z.string().trim().max(100).optional(),
  includeCentral: z
    .union([z.literal("true"), z.literal("false"), z.boolean()])
    .optional()
    .transform((v) => v === true || v === "true"),
  category: z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((v) => {
      if (!v) return [];
      const arr = Array.isArray(v) ? v : [v];
      return arr.map((s) => s.trim()).filter(Boolean);
    }),
  ministry: z.string().trim().max(200).optional(),
  gender: z.enum(["all", "male", "female", "transgender"]).optional(),
  caste: z.string().trim().max(50).optional(),
  residence: z.enum(["both", "rural", "urban"]).optional(),
  applicationMode: z.string().trim().max(80).optional(),
  benefitType: z.string().trim().max(80).optional(),
  occupation: z.string().trim().max(80).optional(),
  disability: z
    .union([z.literal("true"), z.literal("false"), z.boolean()])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === true || v === "true")),
  bpl: z
    .union([z.literal("true"), z.literal("false"), z.boolean()])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === true || v === "true")),
  student: z
    .union([z.literal("true"), z.literal("false"), z.boolean()])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === true || v === "true")),
  sort: z.enum(["relevance", "name_asc", "name_desc"]).default("relevance"),
  lang: SupportedLanguageSchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

export type SchemeListQuery = z.infer<typeof SchemeListQuerySchema>;

export const EligibilityInputSchema = z.object({
  age: z.coerce.number().int().min(0).max(120).optional(),
  gender: z.enum(["male", "female", "transgender"]).optional(),
  state: z.string().trim().min(1).max(100).optional(),
  includeCentral: z.boolean().default(true),
  residence: z.enum(["rural", "urban"]).optional(),
  caste: z.enum(["General", "OBC", "SC", "ST", "PVTG", "DNT"]).optional(),
  minority: z.boolean().optional(),
  maritalStatus: z
    .enum(["Never Married", "Married", "Widowed", "Divorced", "Separated"])
    .optional(),
  disability: z.boolean().optional(),
  disabilityPct: z.coerce.number().int().min(0).max(100).optional(),
  bpl: z.boolean().optional(),
  economicDistress: z.boolean().optional(),
  isStudent: z.boolean().optional(),
  isGovEmployee: z.boolean().optional(),
  employmentStatus: z
    .enum(["Employed", "Unemployed", "Self-Employed / Entrepreneur"])
    .optional(),
  occupation: z.string().trim().max(80).optional(),
  annualIncome: z.coerce.number().min(0).max(100_000_000).optional(),
  category: z.string().trim().max(120).optional(),
  level: z.enum(["Central", "State/ UT"]).optional(),
  applicationMode: z.string().trim().max(80).optional(),
  keyword: z.string().trim().max(150).optional(),
  onlyTailored: z.boolean().default(false),
  lang: SupportedLanguageSchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

export type EligibilityInput = z.infer<typeof EligibilityInputSchema>;

export interface SchemeRow {
  id: number;
  slug: string;
  name: string;
  description: string;
  ministry: string | null;
  department: string | null;
  level: string;
  state: string;
  categories: string[];
  beneficiary_types: string[];
  application_mode: string;
  benefit_type: string;
  occupation_tags: string[];
  is_student_scheme: boolean;
  benefits: string;
  eligibility_text: string;
  application_process: string;
  documents_required: string[];
  documents_required_raw: string;
  apply_url: string | null;
  official_url: string;
  eligibility_age_min: number | null;
  eligibility_age_max: number | null;
  eligibility_gender: string;
  eligibility_caste: string[];
  eligibility_income_max: string | null;
  eligibility_residence: string;
  eligibility_states: string[];
  eligibility_disability: boolean;
  eligibility_bpl: boolean;
  scraped_at: string | null;
}

export interface SchemeSummary {
  id: number;
  slug: string;
  name: string;
  description: string;
  ministry: string | null;
  department: string | null;
  level: string;
  state: string;
  categories: string[];
  beneficiaryTypes: string[];
  applicationMode: string;
  benefitType: string;
  occupationTags: string[];
  isStudentScheme: boolean;
  isTranslated?: boolean;
  applyUrl: string | null;
  officialUrl: string;
  eligibilitySummary: {
    ageMin: number | null;
    ageMax: number | null;
    gender: string;
    caste: string[];
    incomeMax: number | null;
    residence: string;
    disability: boolean;
    bpl: boolean;
  };
  documentComparison?: {
    totalRequired: number;
    haveCount: number;
    missingCount: number;
    inYourList: Array<{ requiredDoc: string; matchedUserDoc: string }>;
    notInYourList: string[];
  };
}

export interface SchemeDetail extends SchemeSummary {
  benefits: string;
  eligibilityText: string;
  applicationProcess: string;
  documentsRequired: string[];
  documentsRequiredRaw: string;
  eligibilityStates: string[];
  scrapedAt: string | null;
  relatedSchemes: SchemeSummary[];
}

export function mapSchemeRowToSummary(row: SchemeRow): SchemeSummary {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    ministry: row.ministry,
    department: row.department,
    level: row.level,
    state: row.state,
    categories: row.categories ?? [],
    beneficiaryTypes: row.beneficiary_types ?? [],
    applicationMode: row.application_mode,
    benefitType: row.benefit_type,
    occupationTags: row.occupation_tags ?? [],
    isStudentScheme: row.is_student_scheme,
    applyUrl: row.apply_url,
    officialUrl: row.official_url,
    eligibilitySummary: {
      ageMin: row.eligibility_age_min,
      ageMax: row.eligibility_age_max,
      gender: row.eligibility_gender,
      caste: row.eligibility_caste ?? [],
      incomeMax:
        row.eligibility_income_max !== null ? Number(row.eligibility_income_max) : null,
      residence: row.eligibility_residence,
      disability: row.eligibility_disability,
      bpl: row.eligibility_bpl,
    },
  };
}

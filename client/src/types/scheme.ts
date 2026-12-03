export type AppLanguage = "en" | "hi" | "mr";

export interface EligibilitySummary {
  ageMin: number | null;
  ageMax: number | null;
  gender: string;
  caste: string[];
  incomeMax: number | null;
  residence: string;
  disability: boolean;
  bpl: boolean;
}

export interface SchemeDocumentComparison {
  totalRequired: number;
  haveCount: number;
  missingCount: number;
  inYourList: Array<{ requiredDoc: string; matchedUserDoc: string }>;
  notInYourList: string[];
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
  eligibilitySummary: EligibilitySummary;
  documentComparison?: SchemeDocumentComparison;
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

export interface FacetBucket {
  value: string;
  count: number;
}

export interface FacetsResponse {
  totals: {
    all: number;
    central: number;
    state: number;
    statesCovered: number;
    ministriesCovered: number;
    categoriesCovered: number;
    lastSyncedAt: string | null;
  };
  categories: FacetBucket[];
  states: FacetBucket[];
  ministries: FacetBucket[];
  applicationModes: FacetBucket[];
  benefitTypes: FacetBucket[];
  occupations: FacetBucket[];
  castes: FacetBucket[];
  genders: FacetBucket[];
  residences: FacetBucket[];
  special: {
    disability: number;
    bpl: number;
    student: number;
  };
}

export interface SchemeListResponse {
  items: SchemeSummary[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface SchemeListParams {
  q?: string;
  level?: string;
  state?: string;
  includeCentral?: boolean;
  category?: string[];
  ministry?: string;
  gender?: string;
  caste?: string;
  residence?: string;
  applicationMode?: string;
  benefitType?: string;
  occupation?: string;
  disability?: boolean;
  bpl?: boolean;
  student?: boolean;
  sort?: "relevance" | "name_asc" | "name_desc";
  lang?: AppLanguage;
  page?: number;
  limit?: number;
}

export interface EligibilityInput {
  age?: number;
  gender?: "male" | "female" | "transgender";
  state?: string;
  includeCentral: boolean;
  residence?: "rural" | "urban";
  caste?: "General" | "OBC" | "SC" | "ST" | "PVTG" | "DNT";
  minority?: boolean;
  maritalStatus?: "Never Married" | "Married" | "Widowed" | "Divorced" | "Separated";
  disability?: boolean;
  disabilityPct?: number;
  bpl?: boolean;
  economicDistress?: boolean;
  isStudent?: boolean;
  isGovEmployee?: boolean;
  employmentStatus?: "Employed" | "Unemployed" | "Self-Employed / Entrepreneur";
  occupation?: string;
  annualIncome?: number;
  category?: string;
  level?: "Central" | "State/ UT";
  applicationMode?: string;
  keyword?: string;
  onlyTailored: boolean;
  lang?: AppLanguage;
  page: number;
  limit: number;
}

export interface TranslatedSchemeDetail {
  slug: string;
  lang: "hi" | "mr";
  name: string;
  description: string;
  ministry: string | null;
  department: string | null;
  benefits: string;
  eligibilityText: string;
  applicationProcess: string;
  documentsRequired: string[];
  documentsRequiredRaw: string;
}

export interface TranslatedSummaryItem {
  slug: string;
  name: string;
  description: string;
  ministry: string | null;
}

export interface MatchedSchemeItem extends SchemeSummary {
  matchScore: number;
  isTailored: boolean;
  matchReasons: string[];
  eligibilityPreview: string;
  documentComparison?: SchemeDocumentComparison;
}

export interface EligibilityResponse {
  items: MatchedSchemeItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  userDocumentsCount: number | null;
  breakdown: {
    central: number;
    state: number;
    categories: FacetBucket[];
  };
}

export interface AuthUser {
  id: number;
  email: string;
  fullName: string;
  createdAt: string;
}

export interface UserDocumentItem {
  id: number;
  docKey: string;
  docLabel: string;
  isCustom: boolean;
  createdAt: string;
}

export interface CatalogDocumentItem {
  docKey: string;
  label: string;
  category: string;
  description: string;
  schemesCount: number;
  isCanonical: boolean;
}

export interface DocumentCatalogResponse {
  canonical: CatalogDocumentItem[];
  schemeDocuments: CatalogDocumentItem[];
  categories: string[];
}

export interface AuthSessionPayload {
  token?: string;
  user: AuthUser;
  documents: UserDocumentItem[];
  savedProfile: Partial<EligibilityInput> | null;
}

export interface ChatTurnMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ChatProfileState {
  age?: number;
  gender?: "male" | "female" | "transgender";
  state?: string;
  includeCentral?: boolean;
  residence?: "rural" | "urban";
  caste?: "General" | "OBC" | "SC" | "ST";
  disability?: boolean;
  bpl?: boolean;
  isStudent?: boolean;
  occupation?: string;
  annualIncome?: number;
}

export interface JevQueryRouting {
  enabled: boolean;
  model: string | null;
  latencyMs: number;
  intent: string;
  intentConfidence: number;
  mentionsProfileAttributesProb: number;
  isEnglishProb: number;
  specificityLevel: string | null;
  fallbackUsed: boolean;
}

export interface JevGroundingResult {
  enabled: boolean;
  groundedProb: number | null;
  latencyMs: number;
}

export interface StructuredChatOutput {
  summaryMessage: string;
  shouldShowAllEligibleButton: boolean;
  totalEligibleCount: number;
  clarifyingQuestions: string[];
  highlightedSchemes: Array<{
    slug: string;
    name: string;
    whyRecommended: string;
  }>;
}

export interface ChatResponsePayload {
  reply: string;
  structuredOutput: StructuredChatOutput;
  updatedProfile: ChatProfileState;
  recommendedSchemes: Array<
    SchemeSummary & {
      matchReasons?: string[];
      benefitsPreview?: string;
      whyRecommended?: string;
    }
  >;
  jevRouting: JevQueryRouting;
  jevGrounding: JevGroundingResult;
  toolsUsed: string[];
  modelUsed: string;
}

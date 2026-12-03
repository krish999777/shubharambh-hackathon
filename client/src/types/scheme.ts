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
  applyUrl: string | null;
  officialUrl: string;
  eligibilitySummary: EligibilitySummary;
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
  page?: number;
  limit?: number;
}

export interface EligibilityInput {
  age?: number;
  gender?: "male" | "female" | "transgender";
  state?: string;
  includeCentral: boolean;
  residence?: "rural" | "urban";
  caste?: "General" | "OBC" | "SC" | "ST";
  disability?: boolean;
  bpl?: boolean;
  isStudent?: boolean;
  occupation?: string;
  annualIncome?: number;
  category?: string;
  level?: "Central" | "State/ UT";
  applicationMode?: string;
  keyword?: string;
  onlyTailored: boolean;
  page: number;
  limit: number;
}

export interface MatchedSchemeItem extends SchemeSummary {
  matchScore: number;
  isTailored: boolean;
  matchReasons: string[];
  eligibilityPreview: string;
}

export interface EligibilityResponse {
  items: MatchedSchemeItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  breakdown: {
    central: number;
    state: number;
    categories: FacetBucket[];
  };
}

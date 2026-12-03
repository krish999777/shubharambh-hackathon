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

export interface SchemeDocumentReadiness {
  totalChecked: number;
  readyCount: number;
  readyDocs: string[];
  missingDocs: string[];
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
  verifiedDocTypes?: string[];
  page: number;
  limit: number;
}

export interface MatchedSchemeItem extends SchemeSummary {
  matchScore: number;
  isTailored: boolean;
  matchReasons: string[];
  eligibilityPreview: string;
  documentReadiness?: SchemeDocumentReadiness;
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
  verifiedDocTypes?: string[];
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

export interface ChatResponsePayload {
  reply: string;
  updatedProfile: ChatProfileState;
  recommendedSchemes: Array<
    SchemeSummary & {
      matchReasons?: string[];
      benefitsPreview?: string;
    }
  >;
  jevRouting: JevQueryRouting;
  jevGrounding: JevGroundingResult;
  toolsUsed: string[];
  modelUsed: string;
}

export interface DigiLockerStatusResponse {
  mode: "official" | "simulator" | "upload";
  officialConfigured: boolean;
  authorizeUrl: string;
  redirectUri: string;
  officialStatusNote: string;
  simulatorPersonas: Array<{
    id: string;
    title: string;
    subtitle: string;
  }>;
}

export interface ParsedDocumentSummary {
  fileName: string;
  docType: string;
  label: string;
  extractedFields: string[];
  issueDate?: string | null;
  warning?: string | null;
}

export interface DigiLockerExtractionResult {
  extractedProfile: {
    age?: number;
    gender?: "male" | "female" | "transgender";
    state?: string;
    residence?: "rural" | "urban";
    caste?: "General" | "OBC" | "SC" | "ST";
    annualIncome?: number;
    disability?: boolean;
    bpl?: boolean;
    isStudent?: boolean;
  };
  verifiedDocTypes: string[];
  documents: ParsedDocumentSummary[];
  warnings: string[];
  missingSuggestedFields: string[];
  fieldSources: Record<string, string>;
}

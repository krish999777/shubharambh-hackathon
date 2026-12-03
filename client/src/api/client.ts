import {
  AppLanguage,
  AuthSessionPayload,
  ChatProfileState,
  ChatResponsePayload,
  ChatTurnMessage,
  DocumentCatalogResponse,
  EligibilityInput,
  EligibilityResponse,
  FacetsResponse,
  SchemeDetail,
  SchemeListParams,
  SchemeListResponse,
  TranslatedSchemeDetail,
  TranslatedSummaryItem,
  UserDocumentItem,
} from "../types/scheme";
import type { BenefitStackRequest, BenefitStackResult } from "../types/benefitStack";

const API_BASE = "/api";
export const AUTH_TOKEN_KEY = "myscheme_auth_token_v1";

function getAuthHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = { ...(extra ?? {}) };
  try {
    const token = localStorage.getItem(AUTH_TOKEN_KEY);
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  } catch {
    // ignore storage errors
  }
  return headers;
}

async function handleJson<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const err = (await res.json()) as { error?: string };
      if (err.error) message = err.error;
    } catch {
      // ignore parse failure
    }
    throw new Error(message);
  }
  return (await res.json()) as T;
}

export async function fetchFacets(): Promise<FacetsResponse> {
  const res = await fetch(`${API_BASE}/facets`);
  return handleJson<FacetsResponse>(res);
}

export async function fetchSchemes(params: SchemeListParams): Promise<SchemeListResponse> {
  const sp = new URLSearchParams();
  if (params.q) sp.set("q", params.q);
  if (params.level) sp.set("level", params.level);
  if (params.state) sp.set("state", params.state);
  if (params.includeCentral !== undefined) {
    sp.set("includeCentral", String(params.includeCentral));
  }
  if (params.category && params.category.length > 0) {
    for (const cat of params.category) {
      sp.append("category", cat);
    }
  }
  if (params.ministry) sp.set("ministry", params.ministry);
  if (params.gender) sp.set("gender", params.gender);
  if (params.caste) sp.set("caste", params.caste);
  if (params.residence) sp.set("residence", params.residence);
  if (params.applicationMode) sp.set("applicationMode", params.applicationMode);
  if (params.benefitType) sp.set("benefitType", params.benefitType);
  if (params.occupation) sp.set("occupation", params.occupation);
  if (params.disability) sp.set("disability", "true");
  if (params.bpl) sp.set("bpl", "true");
  if (params.student) sp.set("student", "true");
  if (params.sort) sp.set("sort", params.sort);
  if (params.lang && params.lang !== "en") sp.set("lang", params.lang);
  if (params.page) sp.set("page", String(params.page));
  if (params.limit) sp.set("limit", String(params.limit));

  const res = await fetch(`${API_BASE}/schemes?${sp.toString()}`, {
    headers: getAuthHeaders(),
  });
  return handleJson<SchemeListResponse>(res);
}

export async function fetchSchemeBySlug(
  slug: string,
  lang?: AppLanguage
): Promise<SchemeDetail> {
  const qs = lang && lang !== "en" ? `?lang=${encodeURIComponent(lang)}` : "";
  const res = await fetch(`${API_BASE}/schemes/${encodeURIComponent(slug)}${qs}`, {
    headers: getAuthHeaders(),
  });
  return handleJson<SchemeDetail>(res);
}

export async function fetchSchemeTranslation(
  slug: string,
  lang: "hi" | "mr"
): Promise<TranslatedSchemeDetail> {
  const res = await fetch(
    `${API_BASE}/schemes/${encodeURIComponent(slug)}/translate?lang=${encodeURIComponent(lang)}`,
    { headers: getAuthHeaders() }
  );
  return handleJson<TranslatedSchemeDetail>(res);
}

export async function translateSchemeSummaries(
  slugs: string[],
  lang: "hi" | "mr"
): Promise<Record<string, TranslatedSummaryItem>> {
  const res = await fetch(`${API_BASE}/schemes/translate-batch`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ slugs, lang }),
  });
  const data = await handleJson<{ translations: Record<string, TranslatedSummaryItem> }>(res);
  return data.translations ?? {};
}

export async function matchEligibility(
  payload: EligibilityInput
): Promise<EligibilityResponse> {
  const res = await fetch(`${API_BASE}/eligibility/match`, {
    method: "POST",
    headers: getAuthHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  return handleJson<EligibilityResponse>(res);
}

export async function sendChatMessage(
  messages: ChatTurnMessage[],
  profile: ChatProfileState,
  language: AppLanguage = "en"
): Promise<ChatResponsePayload> {
  const res = await fetch(`${API_BASE}/chat`, {
    method: "POST",
    headers: getAuthHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ messages, profile, language }),
  });
  return handleJson<ChatResponsePayload>(res);
}

export async function evaluateBenefitStack(
  payload: BenefitStackRequest,
  signal?: AbortSignal
): Promise<BenefitStackResult> {
  const res = await fetch(`${API_BASE}/benefitstack/evaluate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal,
  });
  return handleJson<BenefitStackResult>(res);
}

/** Synthetic algorithm demonstration — never mixed with real scheme results. */
export async function runBenefitStackDemo(
  payload: Omit<BenefitStackRequest, "profile">,
  signal?: AbortSignal
): Promise<BenefitStackResult> {
  const res = await fetch(`${API_BASE}/benefitstack/demo`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal,
  });
  return handleJson<BenefitStackResult>(res);
}

export async function registerAccount(payload: {
  email: string;
  password: string;
  fullName?: string;
}): Promise<AuthSessionPayload> {
  const res = await fetch(`${API_BASE}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return handleJson<AuthSessionPayload>(res);
}

export async function loginAccount(payload: {
  email: string;
  password: string;
}): Promise<AuthSessionPayload> {
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return handleJson<AuthSessionPayload>(res);
}

export async function logoutAccount(): Promise<void> {
  await fetch(`${API_BASE}/auth/logout`, {
    method: "POST",
    headers: getAuthHeaders(),
  });
}

export async function fetchCurrentUser(): Promise<AuthSessionPayload> {
  const res = await fetch(`${API_BASE}/auth/me`, {
    headers: getAuthHeaders(),
  });
  return handleJson<AuthSessionPayload>(res);
}

export async function fetchDocumentCatalog(opts?: {
  q?: string;
  category?: string;
}): Promise<DocumentCatalogResponse> {
  const sp = new URLSearchParams();
  if (opts?.q) sp.set("q", opts.q);
  if (opts?.category) sp.set("category", opts.category);
  const res = await fetch(`${API_BASE}/documents/catalog?${sp.toString()}`);
  return handleJson<DocumentCatalogResponse>(res);
}

export async function addMyDocuments(
  documents: Array<{ docKey: string; docLabel: string; isCustom?: boolean }>
): Promise<{ documents: UserDocumentItem[] }> {
  const res = await fetch(`${API_BASE}/documents/my`, {
    method: "POST",
    headers: getAuthHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ documents }),
  });
  return handleJson<{ documents: UserDocumentItem[] }>(res);
}

export async function removeMyDocument(
  docKey: string
): Promise<{ documents: UserDocumentItem[] }> {
  const res = await fetch(`${API_BASE}/documents/my/${encodeURIComponent(docKey)}`, {
    method: "DELETE",
    headers: getAuthHeaders(),
  });
  return handleJson<{ documents: UserDocumentItem[] }>(res);
}

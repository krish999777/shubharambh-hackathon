import {
  EligibilityInput,
  EligibilityResponse,
  FacetsResponse,
  SchemeDetail,
  SchemeListParams,
  SchemeListResponse,
} from "../types/scheme";

const API_BASE = "/api";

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
  if (params.page) sp.set("page", String(params.page));
  if (params.limit) sp.set("limit", String(params.limit));

  const res = await fetch(`${API_BASE}/schemes?${sp.toString()}`);
  return handleJson<SchemeListResponse>(res);
}

export async function fetchSchemeBySlug(slug: string): Promise<SchemeDetail> {
  const res = await fetch(`${API_BASE}/schemes/${encodeURIComponent(slug)}`);
  return handleJson<SchemeDetail>(res);
}

export async function matchEligibility(
  payload: EligibilityInput
): Promise<EligibilityResponse> {
  const res = await fetch(`${API_BASE}/eligibility/match`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return handleJson<EligibilityResponse>(res);
}

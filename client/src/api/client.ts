import {
  ChatProfileState,
  ChatResponsePayload,
  ChatTurnMessage,
  DigiLockerExtractionResult,
  DigiLockerStatusResponse,
  EligibilityInput,
  EligibilityResponse,
  FacetsResponse,
  SchemeDetail,
  SchemeListParams,
  SchemeListResponse,
} from "../types/scheme";
import type { BenefitStackRequest, BenefitStackResult } from "../types/benefitStack";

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

export async function sendChatMessage(
  messages: ChatTurnMessage[],
  profile: ChatProfileState
): Promise<ChatResponsePayload> {
  const res = await fetch(`${API_BASE}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages, profile }),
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

export async function fetchDigiLockerStatus(): Promise<DigiLockerStatusResponse> {
  const res = await fetch(`${API_BASE}/digilocker/status`);
  return handleJson<DigiLockerStatusResponse>(res);
}

export async function startOfficialDigiLockerOAuth(): Promise<{
  configured: boolean;
  authorizeRedirectUrl?: string;
  error?: string;
}> {
  const res = await fetch(`${API_BASE}/digilocker/authorize`);
  const data = (await res.json()) as {
    configured: boolean;
    authorizeRedirectUrl?: string;
    error?: string;
  };
  return data;
}

export async function uploadDigiLockerDocuments(
  files: File[]
): Promise<DigiLockerExtractionResult> {
  const fd = new FormData();
  for (const file of files) {
    fd.append("documents", file);
  }
  const res = await fetch(`${API_BASE}/digilocker/parse-upload`, {
    method: "POST",
    body: fd,
  });
  return handleJson<DigiLockerExtractionResult>(res);
}

export async function simulateDigiLocker(
  personaId: string
): Promise<DigiLockerExtractionResult> {
  const res = await fetch(`${API_BASE}/digilocker/simulate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ personaId }),
  });
  return handleJson<DigiLockerExtractionResult>(res);
}

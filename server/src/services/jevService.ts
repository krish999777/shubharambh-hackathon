import { env } from "../config/env.js";

const OPENROUTER_DECISIONS_URL = "https://openrouter.ai/api/alpha/decisions";

export type JevQuestion =
  | {
      type: "noul";
      instructions: string;
    }
  | {
      type: "choice";
      instructions: string;
      criteria: Record<string, string>;
    }
  | {
      type: "score";
      instructions: string;
      criteria: string[];
    };

export interface JevNoulAnswer {
  type: "noul";
  noul: number;
}

export interface JevChoiceAnswer {
  type: "choice";
  choice: string;
  probabilities: Record<string, number>;
  confidence: number;
}

export interface JevScoreAnswer {
  type: "score";
  score: number | string;
  probabilities?: Record<string, number>;
  confidence?: number;
}

export type JevAnswer = JevNoulAnswer | JevChoiceAnswer | JevScoreAnswer;

export interface JevRawResponse {
  model: string;
  answers: Record<string, JevAnswer>;
  usage?: {
    input_tokens?: number;
    output_tokens?: number;
    cost?: number;
  };
}

export interface JevQueryRouting {
  enabled: boolean;
  model: string | null;
  latencyMs: number;
  intent:
    | "eligibility_check"
    | "scheme_search"
    | "scheme_details"
    | "document_help"
    | "general_guidance";
  intentConfidence: number;
  mentionsProfileAttributesProb: number;
  isEnglishProb: number;
  specificityLevel: string | null;
  fallbackUsed: boolean;
}

export interface JevSchemeEnrichment {
  model: string;
  evaluatedAt: string;
  requiresStudentProb: number;
  requiresLandOrFarmerProb: number;
  requiresIncomeCertProb: number;
  isFinancialDbtProb: number;
  primaryAudience: string;
  primaryAudienceConfidence: number;
}

export interface JevGroundingResult {
  enabled: boolean;
  groundedProb: number | null;
  latencyMs: number;
}

export async function callJevDecisions(
  state: unknown,
  questions: Record<string, JevQuestion>,
  timeoutMs = 5000
): Promise<{ data: JevRawResponse; latencyMs: number }> {
  if (!env.OPENROUTER_API_KEY) {
    throw new Error("OPENROUTER_API_KEY is not configured");
  }

  const started = Date.now();
  const res = await fetch(OPENROUTER_DECISIONS_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
    },
    body: JSON.stringify({
      model: env.JEV_MODEL,
      state,
      questions,
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`OpenRouter Jev API error (${res.status}): ${errText.slice(0, 200)}`);
  }

  const data = (await res.json()) as JevRawResponse;
  return { data, latencyMs: Date.now() - started };
}

/**
 * Fast System One routing decision via OpenRouter TypeSafe Jev (~100-400ms).
 * Classifies citizen chat intent and detects profile disclosure before Gemini Hydrogen runs.
 */
export async function classifyCitizenQueryWithJev(
  message: string,
  profileSummary: Record<string, unknown>
): Promise<JevQueryRouting> {
  if (!env.OPENROUTER_API_KEY) {
    return {
      enabled: false,
      model: null,
      latencyMs: 0,
      intent: "scheme_search",
      intentConfidence: 0,
      mentionsProfileAttributesProb: 0,
      isEnglishProb: 1,
      specificityLevel: null,
      fallbackUsed: true,
    };
  }

  try {
    const { data, latencyMs } = await callJevDecisions(
      {
        citizen_message: message.slice(0, 1200),
        known_profile_fields: profileSummary,
      },
      {
        intent: {
          type: "choice",
          instructions: "Classify the primary intent of this citizen message about Indian government welfare schemes.",
          criteria: {
            eligibility_check:
              "User provides personal traits (age, caste, income, state, occupation) or asks which schemes they personally qualify for.",
            scheme_search:
              "User searches by topic, sector, keyword, or state without asking about one single named scheme's application steps.",
            scheme_details:
              "User asks specific follow-up details (benefits, documents, deadline, apply link) about a particular named or previously listed scheme.",
            document_help:
              "User asks about required documents, certificates (income, caste, domicile, Aadhaar), or DigiLocker verification.",
            general_guidance:
              "Greeting, thanks, or general portal navigation question.",
          },
        },
        mentions_profile_attributes: {
          type: "noul",
          instructions:
            "Does the message state personal eligibility attributes such as age, gender, state, caste category, income, student status, disability, BPL, or occupation?",
        },
        is_english_query: {
          type: "noul",
          instructions: "Is the message predominantly written in English (Latin script)?",
        },
        specificity: {
          type: "score",
          instructions: "How specific is the user's request?",
          criteria: [
            "Broad: Very open greeting or vague query with no topic or criteria.",
            "Topical: Names a sector, state, or scheme name without personal profile details.",
            "Actionable: Gives concrete personal constraints (age/state/income/category) or asks exact follow-up questions.",
          ],
        },
      }
    );

    const intentAns = data.answers.intent as JevChoiceAnswer | undefined;
    const profAns = data.answers.mentions_profile_attributes as JevNoulAnswer | undefined;
    const engAns = data.answers.is_english_query as JevNoulAnswer | undefined;
    const specAns = data.answers.specificity as JevScoreAnswer | undefined;

    const validIntents = new Set<JevQueryRouting["intent"]>([
      "eligibility_check",
      "scheme_search",
      "scheme_details",
      "document_help",
      "general_guidance",
    ]);
    const intent =
      intentAns && validIntents.has(intentAns.choice as JevQueryRouting["intent"])
        ? (intentAns.choice as JevQueryRouting["intent"])
        : "scheme_search";

    return {
      enabled: true,
      model: data.model,
      latencyMs,
      intent,
      intentConfidence: intentAns?.confidence ?? 0,
      mentionsProfileAttributesProb: profAns?.noul ?? 0,
      isEnglishProb: engAns?.noul ?? 1,
      specificityLevel: specAns ? String(specAns.score) : null,
      fallbackUsed: false,
    };
  } catch (err) {
    console.warn("Jev routing fallback triggered:", err instanceof Error ? err.message : err);
    return {
      enabled: true,
      model: env.JEV_MODEL,
      latencyMs: 0,
      intent: "scheme_search",
      intentConfidence: 0,
      mentionsProfileAttributesProb: 0,
      isEnglishProb: 1,
      specificityLevel: null,
      fallbackUsed: true,
    };
  }
}

/**
 * Evaluates raw scheme text with Jev System One primitives for structured tagging.
 */
export async function evaluateSchemeWithJev(scheme: {
  name: string;
  description: string;
  benefits: string;
  eligibilityText: string;
}): Promise<JevSchemeEnrichment> {
  const { data } = await callJevDecisions(
    {
      name: scheme.name,
      description: scheme.description.slice(0, 800),
      benefits: scheme.benefits.slice(0, 800),
      eligibility: scheme.eligibilityText.slice(0, 1200),
    },
    {
      requires_student_enrollment: {
        type: "noul",
        instructions:
          "Does eligibility explicitly require the beneficiary to be a currently enrolled student or researcher?",
      },
      requires_land_or_farmer_proof: {
        type: "noul",
        instructions:
          "Does this scheme require agricultural land ownership, cultivable land, or active farmer registration?",
      },
      requires_income_certificate: {
        type: "noul",
        instructions:
          "Does eligibility enforce an annual family/individual income ceiling or require an income/BPL certificate?",
      },
      is_financial_dbt_or_cash: {
        type: "noul",
        instructions:
          "Does the scheme provide direct money, cash grant, pension, scholarship stipend, or financial subsidy?",
      },
      primary_audience: {
        type: "choice",
        instructions: "Select the single best-matching primary beneficiary group.",
        criteria: {
          "Students & Youth": "School, college, vocational, or research learners.",
          "Farmers & Rural": "Agriculturists, dairy/fishery workers, or rural households.",
          "Women & Child": "Girls, mothers, widows, women entrepreneurs, or children.",
          "Entrepreneurs & Workers": "MSMEs, startups, artisans, construction/unorganized workers.",
          "Senior Citizens & PwD": "Elderly pensioners or differently abled citizens.",
          "General Citizens": "Broad population, healthcare, housing, or civic infrastructure.",
        },
      },
    },
    8000
  );

  const studentAns = data.answers.requires_student_enrollment as JevNoulAnswer | undefined;
  const farmerAns = data.answers.requires_land_or_farmer_proof as JevNoulAnswer | undefined;
  const incomeAns = data.answers.requires_income_certificate as JevNoulAnswer | undefined;
  const cashAns = data.answers.is_financial_dbt_or_cash as JevNoulAnswer | undefined;
  const audAns = data.answers.primary_audience as JevChoiceAnswer | undefined;

  return {
    model: data.model,
    evaluatedAt: new Date().toISOString(),
    requiresStudentProb: Number((studentAns?.noul ?? 0).toFixed(3)),
    requiresLandOrFarmerProb: Number((farmerAns?.noul ?? 0).toFixed(3)),
    requiresIncomeCertProb: Number((incomeAns?.noul ?? 0).toFixed(3)),
    isFinancialDbtProb: Number((cashAns?.noul ?? 0).toFixed(3)),
    primaryAudience: audAns?.choice ?? "General Citizens",
    primaryAudienceConfidence: Number((audAns?.confidence ?? 0).toFixed(3)),
  };
}

/**
 * Calibrated grounding verification guardrail via Jev for English responses.
 */
export async function verifyAnswerGroundingWithJev(
  userQuery: string,
  assistantReply: string,
  retrievedSchemeNames: string[]
): Promise<JevGroundingResult> {
  if (!env.OPENROUTER_API_KEY || retrievedSchemeNames.length === 0) {
    return { enabled: false, groundedProb: null, latencyMs: 0 };
  }

  try {
    const { data, latencyMs } = await callJevDecisions(
      {
        citizen_question: userQuery.slice(0, 600),
        retrieved_schemes: retrievedSchemeNames.slice(0, 15),
        assistant_response: assistantReply.slice(0, 1500),
      },
      {
        is_grounded_and_safe: {
          type: "noul",
          instructions:
            "Does the assistant response reference only schemes or guidance consistent with the retrieved_schemes list without fabricating official scheme names or false guarantees?",
        },
      },
      4000
    );

    const ans = data.answers.is_grounded_and_safe as JevNoulAnswer | undefined;
    return {
      enabled: true,
      groundedProb: ans ? Number(ans.noul.toFixed(3)) : null,
      latencyMs,
    };
  } catch {
    return { enabled: true, groundedProb: null, latencyMs: 0 };
  }
}

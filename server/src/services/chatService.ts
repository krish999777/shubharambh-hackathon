import { Content, FunctionDeclaration, GoogleGenAI, Part, ThinkingLevel, Type } from "@google/genai";
import { env } from "../config/env.js";
import { matchEligibility } from "./eligibilityService.js";
import {
  classifyCitizenQueryWithJev,
  JevGroundingResult,
  JevQueryRouting,
  verifyAnswerGroundingWithJev,
} from "./jevService.js";
import { getSchemeBySlug } from "./schemeService.js";
import { hybridSearchSchemes } from "./vectorSearchService.js";
import { EligibilityInput, SchemeSummary } from "../types/scheme.js";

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

let aiClient: GoogleGenAI | null = null;
function getAi(): GoogleGenAI {
  if (!env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is not configured in .env");
  }
  if (!aiClient) {
    aiClient = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  }
  return aiClient;
}

const CHAT_TOOLS: FunctionDeclaration[] = [
  {
    name: "update_user_profile",
    description:
      "Save or update demographic and socioeconomic profile attributes mentioned by the citizen (age, gender, state, residence, caste, disability, BPL, student status, occupation, annual income).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        age: { type: Type.INTEGER, description: "Citizen age in years (0-120)" },
        gender: {
          type: Type.STRING,
          enum: ["male", "female", "transgender"],
          description: "Gender",
        },
        state: {
          type: Type.STRING,
          description: "Full Indian State or Union Territory name, e.g. Maharashtra, Uttar Pradesh, Karnataka",
        },
        residence: {
          type: Type.STRING,
          enum: ["rural", "urban"],
          description: "Rural or urban residence area",
        },
        caste: {
          type: Type.STRING,
          enum: ["General", "OBC", "SC", "ST"],
          description: "Social caste category",
        },
        disability: { type: Type.BOOLEAN, description: "Whether differently abled (PwD)" },
        bpl: { type: Type.BOOLEAN, description: "Whether Below Poverty Line (BPL) card holder" },
        isStudent: { type: Type.BOOLEAN, description: "Whether currently a student" },
        occupation: {
          type: Type.STRING,
          description:
            "Occupation or target group, e.g. Student, Farmer, Fisherman, Artisan / Weaver, Entrepreneur / Self-Employed, Worker / Labourer, Unemployed, Senior Citizen / Pensioner, Women / Girl Child",
        },
        annualIncome: {
          type: Type.INTEGER,
          description: "Annual family income in INR (e.g. 180000 for 1.8 lakh)",
        },
      },
    },
  },
  {
    name: "find_eligible_schemes",
    description:
      "Query the deterministic PostgreSQL eligibility engine using the current citizen profile to find verified eligible Central and State schemes.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        category: {
          type: Type.STRING,
          description:
            "Optional category filter like Education & Learning, Agriculture, Rural & Environment, Health & Wellness, Business & Entrepreneurship, Social Welfare & Empowerment, Women and Child",
        },
        level: {
          type: Type.STRING,
          enum: ["Central", "State/ UT"],
          description: "Optional filter for Central vs State/UT schemes",
        },
        keyword: {
          type: Type.STRING,
          description: "Optional keyword like scholarship, tractor, housing, loan, pension",
        },
        onlyTailored: {
          type: Type.BOOLEAN,
          description: "Set true to prioritize schemes tailored specifically to user traits",
        },
        limit: {
          type: Type.INTEGER,
          description: "Maximum number of schemes to return (default 6, max 10)",
        },
      },
    },
  },
  {
    name: "search_scheme_knowledge",
    description:
      "Run hybrid semantic + keyword search across all 4,693 schemes for topical queries, scheme names, benefits, or general questions.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: "Search query text" },
        state: { type: Type.STRING, description: "Optional State/UT filter" },
        category: { type: Type.STRING, description: "Optional category filter" },
        limit: { type: Type.INTEGER, description: "Max hits (default 5, max 10)" },
      },
      required: ["query"],
    },
  },
  {
    name: "get_scheme_details",
    description:
      "Fetch complete benefits, eligibility rules, application steps, documents required, and official portal URL for a specific scheme slug.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        slug: { type: Type.STRING, description: "Unique scheme slug" },
      },
      required: ["slug"],
    },
  },
];

function buildSystemInstruction(profile: ChatProfileState, jevHint: JevQueryRouting): string {
  return `You are myScheme Sahayak, a helpful, zero-login Indian Government Welfare Scheme Assistant built on verified data from myscheme.gov.in (4,693+ Central & State/UT schemes).

STRICT RULES:
1. NEVER invent or guess scheme names, benefit amounts, eligibility caps, or official URLs. ONLY state facts returned by your database tools (find_eligible_schemes, search_scheme_knowledge, get_scheme_details).
2. Whenever the user shares personal details (age, gender, state, caste, income, occupation, student/disability/BPL status), call \`update_user_profile\` AND \`find_eligible_schemes\` right away (in the same turn when possible) to minimize latency.
3. If the user asks about a specific scheme (benefits, required documents, how to apply), call \`get_scheme_details\` or \`search_scheme_knowledge\` first.
4. Keep replies clear, warm, concise, and structured with bullet points. Mention each recommended scheme's exact name, state/level, why it matches, and remind them to verify full details on the scheme card link.
5. Support English, Hindi, or Hinglish naturally matching the language the citizen uses.
6. If key eligibility attributes (like State, Age, or Category) are still missing and would meaningfully narrow results, gently ask 1–2 short clarifying questions at the end.

Current known citizen profile: ${JSON.stringify(profile)}
Jev System-One routing hint: intent=${jevHint.intent} (confidence=${jevHint.intentConfidence.toFixed(2)}), mentionsProfileProb=${jevHint.mentionsProfileAttributesProb.toFixed(2)}.`;
}

export async function runCitizenChat(params: {
  messages: ChatTurnMessage[];
  profile: ChatProfileState;
}): Promise<ChatResponsePayload> {
  const ai = getAi();
  const workingProfile: ChatProfileState = {
    includeCentral: true,
    ...params.profile,
  };

  const latestUserMsg =
    [...params.messages].reverse().find((m) => m.role === "user")?.content ?? "";

  // 1. Fast OpenRouter Jev System One routing (~100-400ms)
  const jevRouting = await classifyCitizenQueryWithJev(latestUserMsg, {
    ...workingProfile,
  });

  const contents: Content[] = params.messages.slice(-12).map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));

  const toolsUsed: string[] = [];
  const recommendedMap = new Map<
    string,
    SchemeSummary & { matchReasons?: string[]; benefitsPreview?: string }
  >();

  let finalReply = "";
  const MAX_ROUNDS = 5;

  for (let round = 0; round < MAX_ROUNDS; round += 1) {
    const response = await ai.models.generateContent({
      model: env.GEMINI_MODEL,
      contents,
      config: {
        systemInstruction: buildSystemInstruction(workingProfile, jevRouting),
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        tools: [{ functionDeclarations: CHAT_TOOLS }],
      },
    });

    const candidate = response.candidates?.[0];
    if (candidate?.content) {
      // Preserve exact model Content including thoughtSignature for thinking models
      contents.push(candidate.content);
    }

    const calls = response.functionCalls ?? [];
    if (calls.length === 0) {
      finalReply =
        response.text?.trim() ||
        "I found relevant schemes for you—please check the scheme cards below or share your age, state, and category for tighter matching.";
      break;
    }

    const responseParts: Part[] = [];

    for (const call of calls) {
      const fnName = call.name ?? "";
      const args = (call.args ?? {}) as Record<string, unknown>;
      toolsUsed.push(fnName);

      let toolResult: Record<string, unknown> = {};

      try {
        if (fnName === "update_user_profile") {
          if (typeof args.age === "number") workingProfile.age = Math.trunc(args.age);
          if (
            args.gender === "male" ||
            args.gender === "female" ||
            args.gender === "transgender"
          ) {
            workingProfile.gender = args.gender;
          }
          if (typeof args.state === "string" && args.state.trim()) {
            workingProfile.state = args.state.trim();
          }
          if (args.residence === "rural" || args.residence === "urban") {
            workingProfile.residence = args.residence;
          }
          if (
            args.caste === "General" ||
            args.caste === "OBC" ||
            args.caste === "SC" ||
            args.caste === "ST"
          ) {
            workingProfile.caste = args.caste;
          }
          if (typeof args.disability === "boolean") {
            workingProfile.disability = args.disability;
          }
          if (typeof args.bpl === "boolean") workingProfile.bpl = args.bpl;
          if (typeof args.isStudent === "boolean") {
            workingProfile.isStudent = args.isStudent;
          }
          if (typeof args.occupation === "string" && args.occupation.trim()) {
            workingProfile.occupation = args.occupation.trim();
          }
          if (typeof args.annualIncome === "number") {
            workingProfile.annualIncome = Math.max(0, Math.trunc(args.annualIncome));
          }
          toolResult = { status: "updated", profile: workingProfile };
        } else if (fnName === "find_eligible_schemes") {
          const limit = Math.min(
            Math.max(typeof args.limit === "number" ? Math.trunc(args.limit) : 6, 1),
            10
          );
          const input: EligibilityInput = {
            age: workingProfile.age,
            gender: workingProfile.gender,
            state: workingProfile.state,
            includeCentral: workingProfile.includeCentral ?? true,
            residence: workingProfile.residence,
            caste: workingProfile.caste,
            disability: workingProfile.disability,
            bpl: workingProfile.bpl,
            isStudent: workingProfile.isStudent,
            occupation: workingProfile.occupation,
            annualIncome: workingProfile.annualIncome,
            verifiedDocTypes: workingProfile.verifiedDocTypes,
            category: typeof args.category === "string" ? args.category : undefined,
            level:
              args.level === "Central" || args.level === "State/ UT"
                ? args.level
                : undefined,
            keyword: typeof args.keyword === "string" ? args.keyword : undefined,
            onlyTailored: Boolean(args.onlyTailored),
            page: 1,
            limit,
          };

          const matched = await matchEligibility(input);
          for (const item of matched.items) {
            recommendedMap.set(item.slug, {
              ...item,
              matchReasons: item.matchReasons,
              benefitsPreview: item.eligibilityPreview,
            });
          }

          toolResult = {
            totalMatched: matched.total,
            breakdown: {
              central: matched.breakdown.central,
              state: matched.breakdown.state,
            },
            schemes: matched.items.map((item) => ({
              slug: item.slug,
              name: item.name,
              level: item.level,
              state: item.state,
              benefitType: item.benefitType,
              applicationMode: item.applicationMode,
              matchReasons: item.matchReasons,
              eligibilityPreview: item.eligibilityPreview,
              officialUrl: item.officialUrl,
              applyUrl: item.applyUrl,
            })),
          };
        } else if (fnName === "search_scheme_knowledge") {
          const queryText = typeof args.query === "string" ? args.query : latestUserMsg;
          const hits = await hybridSearchSchemes({
            query: queryText,
            state:
              typeof args.state === "string" ? args.state : workingProfile.state,
            category:
              typeof args.category === "string" ? args.category : undefined,
            limit: typeof args.limit === "number" ? args.limit : 5,
          });

          for (const hit of hits) {
            if (!recommendedMap.has(hit.slug)) {
              recommendedMap.set(hit.slug, hit);
            }
          }

          toolResult = {
            count: hits.length,
            schemes: hits.map((h) => ({
              slug: h.slug,
              name: h.name,
              level: h.level,
              state: h.state,
              categories: h.categories,
              benefitType: h.benefitType,
              benefitsPreview: h.benefitsPreview,
              eligibilityPreview: h.eligibilityPreview,
              officialUrl: h.officialUrl,
              applyUrl: h.applyUrl,
            })),
          };
        } else if (fnName === "get_scheme_details") {
          const slug = typeof args.slug === "string" ? args.slug : "";
          const detail = await getSchemeBySlug(slug);
          if (!detail) {
            toolResult = { found: false, slug };
          } else {
            recommendedMap.set(detail.slug, {
              ...detail,
              benefitsPreview: detail.benefits.slice(0, 320),
            });
            toolResult = {
              found: true,
              slug: detail.slug,
              name: detail.name,
              level: detail.level,
              state: detail.state,
              ministry: detail.ministry,
              department: detail.department,
              benefits: detail.benefits.slice(0, 1200),
              eligibilityText: detail.eligibilityText.slice(0, 1200),
              applicationMode: detail.applicationMode,
              applicationProcess: detail.applicationProcess.slice(0, 1200),
              documentsRequired: detail.documentsRequired,
              applyUrl: detail.applyUrl,
              officialUrl: detail.officialUrl,
            };
          }
        }
      } catch (err) {
        toolResult = {
          error: err instanceof Error ? err.message : "Tool execution failed",
        };
      }

      responseParts.push({
        functionResponse: {
          name: fnName,
          response: toolResult,
        },
      });
    }

    contents.push({ role: "user", parts: responseParts });
  }

  const recommendedSchemes = Array.from(recommendedMap.values()).slice(0, 6);

  // 2. Fast Jev grounding check on English replies when schemes were cited
  const jevGrounding =
    jevRouting.isEnglishProb >= 0.5
      ? await verifyAnswerGroundingWithJev(
          latestUserMsg,
          finalReply,
          recommendedSchemes.map((s) => s.name)
        )
      : { enabled: false, groundedProb: null, latencyMs: 0 };

  return {
    reply: finalReply,
    updatedProfile: workingProfile,
    recommendedSchemes,
    jevRouting,
    jevGrounding,
    toolsUsed: Array.from(new Set(toolsUsed)),
    modelUsed: env.GEMINI_MODEL,
  };
}

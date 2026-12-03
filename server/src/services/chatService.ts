import {
  Content,
  FunctionDeclaration,
  GoogleGenAI,
  Part,
  Schema,
  ThinkingLevel,
  Type,
} from "@google/genai";
import { env } from "../config/env.js";
import { matchEligibility } from "./eligibilityService.js";
import {
  classifyCitizenQueryWithJev,
  JevGroundingResult,
  JevQueryRouting,
  verifyAnswerGroundingWithJev,
} from "./jevService.js";
import { getSchemeBySlug } from "./schemeService.js";
import {
  isTranslatableLanguage,
  translateSchemeSummariesBatch,
} from "./translationService.js";
import { hybridSearchSchemes } from "./vectorSearchService.js";
import { EligibilityInput, SchemeSummary, SupportedLanguage } from "../types/scheme.js";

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

interface RawStructuredModelOutput {
  summaryMessage?: string;
  shouldShowAllEligibleButton?: boolean;
  totalEligibleCount?: number;
  clarifyingQuestions?: string[];
  highlightedSchemes?: Array<{
    slug?: string;
    whyRecommended?: string;
  }>;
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
          description:
            "Full Indian State or Union Territory name, e.g. Maharashtra, Uttar Pradesh, Karnataka",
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
      "Query the deterministic PostgreSQL eligibility engine using the current citizen profile to find verified eligible Central and State schemes and exact totalEligibleCount.",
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
          description: "Maximum number of schemes to return (default 8, max 12)",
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
        limit: { type: Type.INTEGER, description: "Max hits (default 6, max 10)" },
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

const CHAT_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    summaryMessage: {
      type: Type.STRING,
      description:
        "Clear, concise citizen-friendly response grounded strictly in tool results. Do not invent scheme names or amounts.",
    },
    shouldShowAllEligibleButton: {
      type: Type.BOOLEAN,
      description:
        "Set true whenever eligible schemes were found so the user gets a button to open all eligible schemes.",
    },
    totalEligibleCount: {
      type: Type.INTEGER,
      description: "Exact totalMatched count returned by find_eligible_schemes, or 0 if not applicable.",
    },
    highlightedSchemes: {
      type: Type.ARRAY,
      description:
        "Top recommended schemes using ONLY exact slug values returned by the tools.",
      items: {
        type: Type.OBJECT,
        properties: {
          slug: { type: Type.STRING },
          whyRecommended: { type: Type.STRING },
        },
        required: ["slug", "whyRecommended"],
      },
    },
    clarifyingQuestions: {
      type: Type.ARRAY,
      description: "0 to 2 short follow-up questions to help narrow eligibility further.",
      items: { type: Type.STRING },
    },
  },
  required: [
    "summaryMessage",
    "shouldShowAllEligibleButton",
    "totalEligibleCount",
    "highlightedSchemes",
    "clarifyingQuestions",
  ],
};

const RESPONSE_LANGUAGE_DIRECTIVES: Record<SupportedLanguage, string> = {
  en: "English (or clear Hinglish only if the citizen specifically wrote in Hinglish)",
  hi: "Hindi (हिन्दी in Devanagari script — e.g. 'आपके लिए कुल ... पात्र योजनाएं मिली हैं'). Write `summaryMessage`, `highlightedSchemes[].whyRecommended`, and `clarifyingQuestions` strictly in natural, easy-to-read Hindi.",
  mr: "Marathi (मराठी in Devanagari script — e.g. 'तुमच्यासाठी एकूण ... पात्र योजना सापडल्या आहेत'). Write `summaryMessage`, `highlightedSchemes[].whyRecommended`, and `clarifyingQuestions` strictly in natural, easy-to-read Marathi.",
};

function buildSystemInstruction(
  profile: ChatProfileState,
  jevHint: JevQueryRouting,
  language: SupportedLanguage
): string {
  const languageDirective = RESPONSE_LANGUAGE_DIRECTIVES[language];
  return `You are myScheme Sahayak, a helpful Indian Government Welfare Scheme Assistant built on verified data from myscheme.gov.in (4,693+ Central & State/UT schemes).

STRICT RULES:
1. NEVER invent or guess scheme names, slugs, benefit amounts, or eligibility caps. ONLY include exact \`slug\` values returned by your database tools (\`find_eligible_schemes\`, \`search_scheme_knowledge\`, \`get_scheme_details\`).
2. Whenever the user shares personal details (age, gender, state, caste, income, occupation, student/disability/BPL status), call \`update_user_profile\` AND \`find_eligible_schemes\` right away (in the same turn when possible). Remember to pass English attribute values (like "Maharashtra", "Farmer", "Student") to tool arguments even when the user speaks Hindi or Marathi.
3. If the user asks about a specific scheme's benefits, documents, or application steps, call \`get_scheme_details\` or \`search_scheme_knowledge\` first.
4. PREFERRED UI LANGUAGE: ${languageDirective}
5. Your final answer MUST strictly conform to the JSON schema provided:
   - \`summaryMessage\`: warm, concise summary strictly in the preferred UI language above.
   - \`shouldShowAllEligibleButton\`: \`true\` if \`find_eligible_schemes\` found matching schemes or the user has profile criteria to view all eligible schemes.
   - \`totalEligibleCount\`: the exact \`totalMatched\` number returned by \`find_eligible_schemes\`.
   - \`highlightedSchemes\`: up to 8 best-matching schemes with their exact DB \`slug\` and a short 1-sentence \`whyRecommended\` written in the preferred UI language.
   - \`clarifyingQuestions\`: 0–2 short helpful follow-up questions in the preferred UI language if key criteria (state, age, caste, income) are still missing.

Current known citizen profile: ${JSON.stringify(profile)}
Jev System-One routing hint: intent=${jevHint.intent} (confidence=${jevHint.intentConfidence.toFixed(2)}), mentionsProfileProb=${jevHint.mentionsProfileAttributesProb.toFixed(2)}.`;
}

export async function runCitizenChat(params: {
  messages: ChatTurnMessage[];
  profile: ChatProfileState;
  language?: SupportedLanguage;
  userId?: number | null;
}): Promise<ChatResponsePayload> {
  const ai = getAi();
  const language: SupportedLanguage = params.language ?? "en";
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
  let latestTotalEligible = 0;
  let eligibilityToolCalled = false;

  let rawJsonText = "";
  const MAX_ROUNDS = 5;

  for (let round = 0; round < MAX_ROUNDS; round += 1) {
    const response = await ai.models.generateContent({
      model: env.GEMINI_MODEL,
      contents,
      config: {
        systemInstruction: buildSystemInstruction(workingProfile, jevRouting, language),
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        tools: [{ functionDeclarations: CHAT_TOOLS }],
        responseMimeType: "application/json",
        responseSchema: CHAT_RESPONSE_SCHEMA,
      },
    });

    const candidate = response.candidates?.[0];
    if (candidate?.content) {
      // Preserve exact model Content including thoughtSignature for thinking models
      contents.push(candidate.content);
    }

    const calls = response.functionCalls ?? [];
    if (calls.length === 0) {
      rawJsonText = response.text?.trim() ?? "";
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
            Math.max(typeof args.limit === "number" ? Math.trunc(args.limit) : 8, 1),
            12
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
            category: typeof args.category === "string" ? args.category : undefined,
            level:
              args.level === "Central" || args.level === "State/ UT"
                ? args.level
                : undefined,
            keyword: typeof args.keyword === "string" ? args.keyword : undefined,
            onlyTailored: Boolean(args.onlyTailored),
            lang: language,
            page: 1,
            limit,
          };

          const matched = await matchEligibility(input, params.userId);
          eligibilityToolCalled = true;
          latestTotalEligible = matched.total;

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
            limit: typeof args.limit === "number" ? args.limit : 6,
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
          const detail = await getSchemeBySlug(slug, params.userId, language);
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

  // Parse structured JSON returned by Gemini 4 Hydrogen
  let parsedModel: RawStructuredModelOutput = {};
  if (rawJsonText) {
    try {
      parsedModel = JSON.parse(rawJsonText) as RawStructuredModelOutput;
    } catch {
      parsedModel = { summaryMessage: rawJsonText };
    }
  }

  // Ensure exact totalEligibleCount if profile attributes exist even if only search was called
  const hasProfileTraits = Boolean(
    workingProfile.age !== undefined ||
      workingProfile.gender ||
      workingProfile.state ||
      workingProfile.caste ||
      workingProfile.occupation ||
      workingProfile.annualIncome !== undefined ||
      workingProfile.isStudent ||
      workingProfile.disability ||
      workingProfile.bpl
  );

  if (!eligibilityToolCalled && hasProfileTraits) {
    const fallbackMatched = await matchEligibility(
      {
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
        onlyTailored: false,
        lang: language,
        page: 1,
        limit: 8,
      },
      params.userId
    );
    latestTotalEligible = fallbackMatched.total;
    for (const item of fallbackMatched.items) {
      if (!recommendedMap.has(item.slug)) {
        recommendedMap.set(item.slug, {
          ...item,
          matchReasons: item.matchReasons,
          benefitsPreview: item.eligibilityPreview,
        });
      }
    }
  }

  // Hydrate LLM-highlighted slugs strictly against DB records (never trust unverified slugs)
  const whyBySlug = new Map<string, string>();
  const highlightedSchemes: StructuredChatOutput["highlightedSchemes"] = [];

  for (const h of parsedModel.highlightedSchemes ?? []) {
    if (!h.slug) continue;
    let dbRecord = recommendedMap.get(h.slug);
    if (!dbRecord) {
      const fetched = await getSchemeBySlug(h.slug, params.userId, language);
      if (fetched) {
        dbRecord = {
          ...fetched,
          benefitsPreview: fetched.benefits.slice(0, 320),
        };
        recommendedMap.set(fetched.slug, dbRecord);
      }
    }
    if (dbRecord) {
      const reason =
        h.whyRecommended ||
        (language === "hi"
          ? "आपकी पात्रता के अनुसार उपयुक्त योजना"
          : language === "mr"
            ? "तुमच्या पात्रतेनुसार योग्य योजना"
            : "Matches your eligibility criteria");
      whyBySlug.set(dbRecord.slug, reason);
      if (!highlightedSchemes.some((x) => x.slug === dbRecord!.slug)) {
        highlightedSchemes.push({
          slug: dbRecord.slug,
          name: dbRecord.name,
          whyRecommended: reason,
        });
      }
    }
  }

  // Build final ordered list of hydrated Scheme cards (highlighted first, then top tool hits)
  const orderedSlugs = [
    ...highlightedSchemes.map((s) => s.slug),
    ...Array.from(recommendedMap.keys()),
  ];
  const seen = new Set<string>();
  const recommendedSchemes: ChatResponsePayload["recommendedSchemes"] = [];

  for (const slug of orderedSlugs) {
    if (seen.has(slug)) continue;
    seen.add(slug);
    const rec = recommendedMap.get(slug);
    if (!rec) continue;
    recommendedSchemes.push({
      ...rec,
      whyRecommended: whyBySlug.get(slug),
    });
    if (recommendedSchemes.length >= 8) break;
  }

  // Translate recommended card summaries when citizen selected Hindi or Marathi
  if (isTranslatableLanguage(language) && recommendedSchemes.length > 0) {
    const translatedCards = await translateSchemeSummariesBatch(
      recommendedSchemes.map((s) => s.slug),
      language
    );
    for (const rec of recommendedSchemes) {
      const t = translatedCards[rec.slug];
      if (t) {
        rec.name = t.name;
        rec.description = t.description || rec.description;
        rec.ministry = t.ministry ?? rec.ministry;
        rec.isTranslated = true;
      }
    }
    for (const hs of highlightedSchemes) {
      const t = translatedCards[hs.slug];
      if (t) hs.name = t.name;
    }
  }

  // Populate highlightedSchemes if LLM omitted them despite returning recommendedSchemes
  if (highlightedSchemes.length === 0) {
    for (const rec of recommendedSchemes.slice(0, 6)) {
      highlightedSchemes.push({
        slug: rec.slug,
        name: rec.name,
        whyRecommended: rec.matchReasons?.join(" · ") || rec.benefitType,
      });
    }
  }

  const totalCount =
    latestTotalEligible > 0
      ? latestTotalEligible
      : recommendedSchemes.length;

  const fallbackSummary =
    language === "hi"
      ? `आपकी प्रोफ़ाइल के अनुसार ${totalCount.toLocaleString("en-IN")} पात्र योजनाएं मिली हैं। किसी भी योजना का पूरा विवरण देखने के लिए नीचे क्लिक करें या सभी पात्र योजनाएं एक साथ देखें।`
      : language === "mr"
        ? `तुमच्या प्रोफाइलनुसार ${totalCount.toLocaleString("en-IN")} पात्र योजना सापडल्या आहेत. कोणत्याही योजनेची संपूर्ण माहिती पाहण्यासाठी खाली क्लिक करा किंवा सर्व पात्र योजना एकत्र पहा.`
        : `I found ${totalCount.toLocaleString()} matching schemes for your profile. Click any scheme below to view its full details, or view all eligible schemes together.`;

  const summaryMessage = parsedModel.summaryMessage?.trim() || fallbackSummary;

  const structuredOutput: StructuredChatOutput = {
    summaryMessage,
    shouldShowAllEligibleButton:
      Boolean(parsedModel.shouldShowAllEligibleButton) || totalCount > 0,
    totalEligibleCount: totalCount,
    clarifyingQuestions: (parsedModel.clarifyingQuestions ?? []).slice(0, 2),
    highlightedSchemes,
  };

  // 2. Fast Jev grounding check on English replies when schemes were cited
  const jevGrounding =
    language === "en" && jevRouting.isEnglishProb >= 0.5
      ? await verifyAnswerGroundingWithJev(
          latestUserMsg,
          summaryMessage,
          recommendedSchemes.map((s) => s.name)
        )
      : { enabled: false, groundedProb: null, latencyMs: 0 };

  return {
    reply: summaryMessage,
    structuredOutput,
    updatedProfile: workingProfile,
    recommendedSchemes,
    jevRouting,
    jevGrounding,
    toolsUsed: Array.from(new Set(toolsUsed)),
    modelUsed: env.GEMINI_MODEL,
  };
}

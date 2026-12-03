import { GoogleGenAI, Schema, ThinkingLevel, Type } from "@google/genai";
import { env } from "../config/env.js";
import { pool } from "../db/pool.js";
import { SchemeRow, SupportedLanguage } from "../types/scheme.js";

export type TranslationLanguage = "hi" | "mr";

export interface CachedTranslationRow {
  scheme_id: number;
  lang: TranslationLanguage;
  name: string;
  description: string;
  ministry: string | null;
  department: string | null;
  benefits: string;
  eligibility_text: string;
  application_process: string;
  documents_required: string[];
  documents_required_raw: string;
  is_full: boolean;
}

export interface TranslatedSchemeDetailPayload {
  slug: string;
  lang: TranslationLanguage;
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

export interface TranslatedSummaryPayload {
  slug: string;
  name: string;
  description: string;
  ministry: string | null;
}

const LANGUAGE_DISPLAY_NAMES: Record<TranslationLanguage, string> = {
  hi: "Hindi (हिन्दी, Devanagari script)",
  mr: "Marathi (मराठी, Devanagari script)",
};

const DEVANAGARI_RE = /[\u0900-\u097F]/;

// Instant dictionary for common Hindi & Marathi welfare search keywords
const SEARCH_KEYWORD_MAP: Array<[RegExp, string]> = [
  [/किसान|कृषि|खेत|शेतकरी|शेती/g, "farmer agriculture"],
  [/छात्रवृत्ति|शिष्यवृत्ती|स्कॉलरशिप/g, "scholarship"],
  [/आवास|घरकुल|मकान|घर/g, "housing"],
  [/पेंशन|पेन्शन|निवृत्तिवेतन/g, "pension"],
  [/महिला|नारी|लड़की|मुलगी|बेटी|कन्या/g, "women girl"],
  [/रोजगार|नौकरी|कामगार|मजदूर/g, "employment worker"],
  [/स्वास्थ्य|आरोग्य|चिकित्सा|अस्पताल/g, "health medical"],
  [/शिक्षा|शिक्षण|पढ़ाई|विद्यार्थी|छात्र/g, "education student"],
  [/ऋण|लोन|कर्ज/g, "loan credit"],
  [/दिव्यांग|विकलांग|अपंग/g, "disability"],
  [/व्यापार|व्यवसाय|उद्योग|उद्यम/g, "business entrepreneur msme"],
  [/आधार/g, "aadhaar"],
  [/आय|उत्पन्न/g, "income"],
  [/जाति|जात/g, "caste"],
  [/राशन|रेशन/g, "ration"],
  [/भूमि|जमीन/g, "land"],
  [/बैंक|बँक/g, "bank"],
  [/विवाह|शादी|लग्न/g, "marriage"],
  [/वृद्ध|बुजुर्ग|ज्येष्ठ/g, "senior citizen"],
];

const searchTranslationCache = new Map<string, string>();
const inFlightDetailTranslations = new Map<string, Promise<TranslatedSchemeDetailPayload | null>>();
const inFlightBatchTranslations = new Map<string, Promise<Record<string, TranslatedSummaryPayload>>>();

let aiClient: GoogleGenAI | null = null;
function getAi(): GoogleGenAI | null {
  if (!env.GEMINI_API_KEY) return null;
  if (!aiClient) {
    aiClient = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  }
  return aiClient;
}

export function isTranslatableLanguage(lang?: string | null): lang is TranslationLanguage {
  return lang === "hi" || lang === "mr";
}

export function normalizeLanguage(lang?: unknown): SupportedLanguage {
  return lang === "hi" || lang === "mr" ? lang : "en";
}

/**
 * Resolves Hindi / Marathi Devanagari search input into searchable English terms
 * so PostgreSQL full-text search finds all matching welfare schemes.
 */
export async function resolveEnglishSearchQuery(rawQuery: string): Promise<string> {
  const trimmed = rawQuery.trim();
  if (!trimmed || !DEVANAGARI_RE.test(trimmed)) return trimmed;

  const cached = searchTranslationCache.get(trimmed);
  if (cached) return cached;

  // Apply fast rule-based dictionary first
  let mapped = trimmed;
  for (const [pattern, english] of SEARCH_KEYWORD_MAP) {
    mapped = mapped.replace(pattern, ` ${english} `);
  }
  const stripped = mapped.replace(/[\u0900-\u097F]+/g, " ").replace(/\s+/g, " ").trim();

  const ai = getAi();
  if (ai && (stripped.length < 3 || DEVANAGARI_RE.test(mapped))) {
    try {
      const response = await ai.models.generateContent({
        model: env.GEMINI_MODEL,
        contents: `Translate this Indian government welfare search query into concise English search keywords (2 to 5 words max, no punctuation or explanation): "${trimmed}"`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: { englishQuery: { type: Type.STRING } },
            required: ["englishQuery"],
          },
        },
      });
      const parsed = JSON.parse(response.text || "{}") as { englishQuery?: string };
      const english = parsed.englishQuery?.trim();
      if (english) {
        searchTranslationCache.set(trimmed, english);
        return english;
      }
    } catch (err) {
      console.warn("Search query translation fallback failed:", err);
    }
  }

  const finalResult = stripped || trimmed;
  searchTranslationCache.set(trimmed, finalResult);
  return finalResult;
}

export async function getCachedTranslationsForIds(
  schemeIds: number[],
  lang: TranslationLanguage
): Promise<Map<number, CachedTranslationRow>> {
  const map = new Map<number, CachedTranslationRow>();
  if (schemeIds.length === 0) return map;

  const { rows } = await pool.query<CachedTranslationRow>(
    `SELECT scheme_id, lang, name, description, ministry, department,
            benefits, eligibility_text, application_process,
            documents_required, documents_required_raw, is_full
     FROM scheme_translations
     WHERE lang = $1 AND scheme_id = ANY($2::int[])`,
    [lang, schemeIds]
  );

  for (const row of rows) {
    map.set(row.scheme_id, row);
  }
  return map;
}

const DETAIL_TRANSLATION_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    name: { type: Type.STRING },
    description: { type: Type.STRING },
    ministry: { type: Type.STRING },
    department: { type: Type.STRING },
    benefits: { type: Type.STRING },
    eligibilityText: { type: Type.STRING },
    applicationProcess: { type: Type.STRING },
    documentsRequired: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    documentsRequiredRaw: { type: Type.STRING },
  },
  required: [
    "name",
    "description",
    "benefits",
    "eligibilityText",
    "applicationProcess",
    "documentsRequired",
  ],
};

/**
 * Fetches cached full translation or translates a scheme completely into Hindi / Marathi
 * via Gemini 4 Hydrogen Structured Output and caches it in PostgreSQL.
 */
export async function getOrTranslateSchemeDetail(
  slug: string,
  lang: TranslationLanguage
): Promise<TranslatedSchemeDetailPayload | null> {
  const existingRes = await pool.query<SchemeRow>(
    `SELECT * FROM schemes WHERE slug = $1 LIMIT 1`,
    [slug]
  );
  const row = existingRes.rows[0];
  if (!row) return null;

  const cachedRes = await pool.query<CachedTranslationRow>(
    `SELECT scheme_id, lang, name, description, ministry, department,
            benefits, eligibility_text, application_process,
            documents_required, documents_required_raw, is_full
     FROM scheme_translations
     WHERE scheme_id = $1 AND lang = $2 AND is_full = TRUE
     LIMIT 1`,
    [row.id, lang]
  );

  const cached = cachedRes.rows[0];
  if (cached) {
    return {
      slug: row.slug,
      lang,
      name: cached.name,
      description: cached.description,
      ministry: cached.ministry,
      department: cached.department,
      benefits: cached.benefits,
      eligibilityText: cached.eligibility_text,
      applicationProcess: cached.application_process,
      documentsRequired: cached.documents_required ?? [],
      documentsRequiredRaw: cached.documents_required_raw,
    };
  }

  const dedupeKey = `${slug}:${lang}`;
  const existingFlight = inFlightDetailTranslations.get(dedupeKey);
  if (existingFlight) return existingFlight;

  const job = (async (): Promise<TranslatedSchemeDetailPayload | null> => {
    const ai = getAi();
    if (!ai) return null;

    const targetLanguage = LANGUAGE_DISPLAY_NAMES[lang];
    const sourcePayload = {
      name: row.name,
      description: row.description,
      ministry: row.ministry ?? "",
      department: row.department ?? "",
      benefits: row.benefits.slice(0, 6000),
      eligibilityText: row.eligibility_text.slice(0, 6000),
      applicationProcess: row.application_process.slice(0, 6000),
      documentsRequired: (row.documents_required ?? []).slice(0, 40),
      documentsRequiredRaw: row.documents_required_raw.slice(0, 3000),
    };

    const response = await ai.models.generateContent({
      model: env.GEMINI_MODEL,
      contents: `Translate this Indian Government Welfare Scheme into natural, official, citizen-friendly ${targetLanguage}.

RULES:
- Translate every field faithfully without omitting facts, numbers, ₹ amounts, percentages, or age/income limits.
- Keep official acronyms like SC, ST, OBC, EWS, BPL, Aadhaar, PM-KISAN clear (e.g. अनुसूचित जाती (SC) / अनुसूचित जाति (SC)).
- Keep official URLs unchanged.
- Translate each item in \`documentsRequired\` one-for-one in the same order.

Source JSON:
${JSON.stringify(sourcePayload)}`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: "application/json",
        responseSchema: DETAIL_TRANSLATION_SCHEMA,
      },
    });

    const parsed = JSON.parse(response.text || "{}") as Partial<TranslatedSchemeDetailPayload>;
    const translated: TranslatedSchemeDetailPayload = {
      slug: row.slug,
      lang,
      name: parsed.name?.trim() || row.name,
      description: parsed.description?.trim() || row.description,
      ministry: parsed.ministry?.trim() || row.ministry,
      department: parsed.department?.trim() || row.department,
      benefits: parsed.benefits?.trim() || row.benefits,
      eligibilityText: parsed.eligibilityText?.trim() || row.eligibility_text,
      applicationProcess: parsed.applicationProcess?.trim() || row.application_process,
      documentsRequired:
        Array.isArray(parsed.documentsRequired) && parsed.documentsRequired.length > 0
          ? parsed.documentsRequired
          : row.documents_required ?? [],
      documentsRequiredRaw: parsed.documentsRequiredRaw?.trim() || row.documents_required_raw,
    };

    await pool.query(
      `INSERT INTO scheme_translations (
         scheme_id, lang, name, description, ministry, department,
         benefits, eligibility_text, application_process,
         documents_required, documents_required_raw, is_full, updated_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, TRUE, NOW())
       ON CONFLICT (scheme_id, lang) DO UPDATE SET
         name = EXCLUDED.name,
         description = EXCLUDED.description,
         ministry = EXCLUDED.ministry,
         department = EXCLUDED.department,
         benefits = EXCLUDED.benefits,
         eligibility_text = EXCLUDED.eligibility_text,
         application_process = EXCLUDED.application_process,
         documents_required = EXCLUDED.documents_required,
         documents_required_raw = EXCLUDED.documents_required_raw,
         is_full = TRUE,
         updated_at = NOW()`,
      [
        row.id,
        lang,
        translated.name,
        translated.description,
        translated.ministry,
        translated.department,
        translated.benefits,
        translated.eligibilityText,
        translated.applicationProcess,
        translated.documentsRequired,
        translated.documentsRequiredRaw,
      ]
    );

    return translated;
  })().finally(() => {
    inFlightDetailTranslations.delete(dedupeKey);
  });

  inFlightDetailTranslations.set(dedupeKey, job);
  return job;
}

const BATCH_SUMMARY_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    items: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          slug: { type: Type.STRING },
          name: { type: Type.STRING },
          description: { type: Type.STRING },
          ministry: { type: Type.STRING },
        },
        required: ["slug", "name", "description"],
      },
    },
  },
  required: ["items"],
};

/**
 * Translates up to 12 scheme card summaries in one batched Gemini 4 Hydrogen call
 * and persists them into `scheme_translations` without overwriting existing full records.
 */
export async function translateSchemeSummariesBatch(
  slugs: string[],
  lang: TranslationLanguage
): Promise<Record<string, TranslatedSummaryPayload>> {
  const uniqueSlugs = Array.from(new Set(slugs.map((s) => s.trim()).filter(Boolean))).slice(0, 12);
  if (uniqueSlugs.length === 0) return {};

  const { rows } = await pool.query<{
    id: number;
    slug: string;
    name: string;
    description: string;
    ministry: string | null;
    department: string | null;
    t_name: string | null;
    t_description: string | null;
    t_ministry: string | null;
  }>(
    `SELECT s.id, s.slug, s.name, s.description, s.ministry, s.department,
            st.name AS t_name, st.description AS t_description, st.ministry AS t_ministry
     FROM schemes s
     LEFT JOIN scheme_translations st ON st.scheme_id = s.id AND st.lang = $2
     WHERE s.slug = ANY($1::text[])`,
    [uniqueSlugs, lang]
  );

  const result: Record<string, TranslatedSummaryPayload> = {};
  const missing: Array<{
    id: number;
    slug: string;
    name: string;
    description: string;
    ministry: string;
  }> = [];

  for (const r of rows) {
    if (r.t_name && r.t_description) {
      result[r.slug] = {
        slug: r.slug,
        name: r.t_name,
        description: r.t_description,
        ministry: r.t_ministry ?? r.ministry ?? r.department,
      };
    } else {
      missing.push({
        id: r.id,
        slug: r.slug,
        name: r.name,
        description: r.description.slice(0, 400),
        ministry: (r.ministry || r.department || "").slice(0, 160),
      });
    }
  }

  if (missing.length === 0) return result;

  const flightKey = `${lang}:${missing.map((m) => m.slug).sort().join(",")}`;
  const inFlight = inFlightBatchTranslations.get(flightKey);
  if (inFlight) {
    const rest = await inFlight;
    return { ...result, ...rest };
  }

  const job = (async (): Promise<Record<string, TranslatedSummaryPayload>> => {
    const ai = getAi();
    const out: Record<string, TranslatedSummaryPayload> = {};
    if (!ai) return out;

    const idBySlug = new Map(missing.map((m) => [m.slug, m.id]));
    const targetLanguage = LANGUAGE_DISPLAY_NAMES[lang];

    const response = await ai.models.generateContent({
      model: env.GEMINI_MODEL,
      contents: `Translate these Indian welfare scheme titles, short descriptions, and ministry names into natural ${targetLanguage}. Keep each exact \`slug\` unchanged.

Items JSON:
${JSON.stringify(missing.map(({ slug, name, description, ministry }) => ({ slug, name, description, ministry })))}`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: "application/json",
        responseSchema: BATCH_SUMMARY_SCHEMA,
      },
    });

    const parsed = JSON.parse(response.text || "{}") as {
      items?: Array<{
        slug?: string;
        name?: string;
        description?: string;
        ministry?: string;
      }>;
    };

    for (const item of parsed.items ?? []) {
      const slug = item.slug?.trim();
      if (!slug) continue;
      const schemeId = idBySlug.get(slug);
      if (!schemeId || !item.name?.trim()) continue;

      const translatedItem: TranslatedSummaryPayload = {
        slug,
        name: item.name.trim(),
        description: item.description?.trim() || "",
        ministry: item.ministry?.trim() || null,
      };
      out[slug] = translatedItem;

      await pool.query(
        `INSERT INTO scheme_translations (scheme_id, lang, name, description, ministry, is_full, updated_at)
         VALUES ($1, $2, $3, $4, $5, FALSE, NOW())
         ON CONFLICT (scheme_id, lang) DO UPDATE SET
           name = CASE WHEN scheme_translations.is_full THEN scheme_translations.name ELSE EXCLUDED.name END,
           description = CASE WHEN scheme_translations.is_full THEN scheme_translations.description ELSE EXCLUDED.description END,
           ministry = CASE WHEN scheme_translations.is_full THEN scheme_translations.ministry ELSE EXCLUDED.ministry END,
           updated_at = NOW()`,
        [schemeId, lang, translatedItem.name, translatedItem.description, translatedItem.ministry]
      );
    }

    return out;
  })().finally(() => {
    inFlightBatchTranslations.delete(flightKey);
  });

  inFlightBatchTranslations.set(flightKey, job);
  try {
    const batchOut = await job;
    return { ...result, ...batchOut };
  } catch (err) {
    console.warn("Batch scheme summary translation failed:", err);
    return result;
  }
}

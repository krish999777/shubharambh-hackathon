import { GoogleGenAI } from "@google/genai";
import { env } from "../config/env.js";
import { pool } from "../db/pool.js";
import { mapSchemeRowToSummary, SchemeRow, SchemeSummary } from "../types/scheme.js";

const EMBEDDING_DIMS = 768;

let genAiClient: GoogleGenAI | null = null;
function getGenAi(): GoogleGenAI | null {
  if (!env.GEMINI_API_KEY) return null;
  if (!genAiClient) {
    genAiClient = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  }
  return genAiClient;
}

interface CachedEmbeddingRow {
  id: number;
  slug: string;
  vec: Float32Array;
  norm: number;
}

let vectorCache: CachedEmbeddingRow[] | null = null;

export function invalidateVectorCache() {
  vectorCache = null;
}

async function getVectorCache(): Promise<CachedEmbeddingRow[]> {
  if (vectorCache) return vectorCache;

  const res = await pool.query<{ id: number; slug: string; embedding: number[] }>(
    `SELECT id, slug, embedding
     FROM schemes
     WHERE embedding IS NOT NULL AND array_length(embedding, 1) > 0`
  );

  vectorCache = res.rows.map((r) => {
    const vec = Float32Array.from(r.embedding);
    let sumSq = 0;
    for (let i = 0; i < vec.length; i += 1) {
      sumSq += vec[i] * vec[i];
    }
    return {
      id: r.id,
      slug: r.slug,
      vec,
      norm: Math.sqrt(sumSq) || 1,
    };
  });

  return vectorCache;
}

export async function embedTextsBatch(texts: string[]): Promise<number[][]> {
  const ai = getGenAi();
  if (!ai) {
    throw new Error("GEMINI_API_KEY is required to generate embeddings");
  }

  const response = await ai.models.embedContent({
    model: env.GEMINI_EMBED_MODEL,
    contents: texts,
    config: {
      outputDimensionality: EMBEDDING_DIMS,
    },
  });

  const embeddings = response.embeddings ?? [];
  return embeddings.map((e) => e.values ?? []);
}

function cosineSimilarity(a: Float32Array, aNorm: number, b: Float32Array, bNorm: number): number {
  const len = Math.min(a.length, b.length);
  let dot = 0;
  for (let i = 0; i < len; i += 1) {
    dot += a[i] * b[i];
  }
  return dot / (aNorm * bNorm);
}

export interface SemanticHit extends SchemeSummary {
  benefitsPreview: string;
  eligibilityPreview: string;
  relevanceScore: number;
}

/**
 * Hybrid RAG search combining PostgreSQL FTS/trigram candidates with Gemini semantic cosine similarity.
 */
export async function hybridSearchSchemes(opts: {
  query: string;
  state?: string;
  category?: string;
  limit?: number;
}): Promise<SemanticHit[]> {
  const limit = Math.min(Math.max(opts.limit ?? 6, 1), 15);
  const conditions: string[] = [];
  const values: unknown[] = [];

  const pushVal = (v: unknown) => {
    values.push(v);
    return `$${values.length}`;
  };

  const qParam = pushVal(opts.query);

  if (opts.state) {
    const sParam = pushVal(opts.state);
    conditions.push(`(state = ${sParam} OR state = 'Central' OR 'All' = ANY(eligibility_states))`);
  }
  if (opts.category) {
    conditions.push(`${pushVal(opts.category)} = ANY(categories)`);
  }

  const extraWhere = conditions.length > 0 ? `AND ${conditions.join(" AND ")}` : "";

  // 1. Fetch lexical FTS + trigram candidates from PostgreSQL
  const ftsPromise = pool.query<SchemeRow & { lex_score: number }>(
    `SELECT id, slug, name, description, ministry, department, level, state,
            categories, beneficiary_types, application_mode, benefit_type,
            occupation_tags, is_student_scheme, benefits, eligibility_text,
            apply_url, official_url,
            eligibility_age_min, eligibility_age_max, eligibility_gender,
            eligibility_caste, eligibility_income_max, eligibility_residence,
            eligibility_disability, eligibility_bpl,
            (
              COALESCE(ts_rank_cd(search_vector, websearch_to_tsquery('english', ${qParam})), 0) * 10.0
              + COALESCE(similarity(name, ${qParam}), 0) * 5.0
              + CASE WHEN name ILIKE '%' || ${qParam} || '%' THEN 6.0 ELSE 0.0 END
            ) AS lex_score
     FROM schemes
     WHERE (
       search_vector @@ websearch_to_tsquery('english', ${qParam})
       OR name ILIKE '%' || ${qParam} || '%'
       OR similarity(name, ${qParam}) > 0.16
     ) ${extraWhere}
     ORDER BY lex_score DESC, name ASC
     LIMIT 25`,
    values
  );

  // 2. Compute semantic similarity if embeddings are populated and GEMINI_API_KEY exists
  const vecMap = new Map<number, number>();
  try {
    const cache = await getVectorCache();
    if (cache.length > 0 && env.GEMINI_API_KEY) {
      const [queryVecRaw] = await embedTextsBatch([opts.query]);
      if (queryVecRaw && queryVecRaw.length > 0) {
        const qVec = Float32Array.from(queryVecRaw);
        let qNorm = 0;
        for (let i = 0; i < qVec.length; i += 1) qNorm += qVec[i] * qVec[i];
        qNorm = Math.sqrt(qNorm) || 1;

        for (const item of cache) {
          const sim = cosineSimilarity(qVec, qNorm, item.vec, item.norm);
          if (sim > 0.45) {
            vecMap.set(item.id, sim);
          }
        }
      }
    }
  } catch (err) {
    console.warn("Vector search fallback to FTS:", err instanceof Error ? err.message : err);
  }

  const ftsRes = await ftsPromise;
  const ftsById = new Map<number, SchemeRow & { lex_score: number }>();
  for (const row of ftsRes.rows) {
    ftsById.set(row.id, row);
  }

  // Pull top vector IDs that might not have matched lexical keywords
  const topVecIds = Array.from(vecMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 20)
    .map(([id]) => id)
    .filter((id) => !ftsById.has(id));

  let extraRows: Array<SchemeRow & { lex_score?: number }> = [];
  if (topVecIds.length > 0) {
    const vecConds: string[] = [`id = ANY($1::int[])`];
    const vecVals: unknown[] = [topVecIds];
    if (opts.state) {
      vecVals.push(opts.state);
      vecConds.push(
        `(state = $${vecVals.length} OR state = 'Central' OR 'All' = ANY(eligibility_states))`
      );
    }
    if (opts.category) {
      vecVals.push(opts.category);
      vecConds.push(`$${vecVals.length} = ANY(categories)`);
    }

    const extraRes = await pool.query<SchemeRow>(
      `SELECT id, slug, name, description, ministry, department, level, state,
              categories, beneficiary_types, application_mode, benefit_type,
              occupation_tags, is_student_scheme, benefits, eligibility_text,
              apply_url, official_url,
              eligibility_age_min, eligibility_age_max, eligibility_gender,
              eligibility_caste, eligibility_income_max, eligibility_residence,
              eligibility_disability, eligibility_bpl
       FROM schemes
       WHERE ${vecConds.join(" AND ")}`,
      vecVals
    );
    extraRows = extraRes.rows;
  }

  const allCandidates = [...ftsRes.rows, ...extraRows];
  const scored: SemanticHit[] = allCandidates.map((row) => {
    const summary = mapSchemeRowToSummary(row);
    const lex = "lex_score" in row && typeof row.lex_score === "number" ? row.lex_score : 0;
    const vec = vecMap.get(row.id) ?? 0;
    const combined = lex + vec * 15;

    return {
      ...summary,
      benefitsPreview: (row.benefits || "").replace(/\s+/g, " ").trim().slice(0, 320),
      eligibilityPreview: (row.eligibility_text || "").replace(/\s+/g, " ").trim().slice(0, 320),
      relevanceScore: Number(combined.toFixed(3)),
    };
  });

  return scored
    .sort((a, b) => b.relevanceScore - a.relevanceScore)
    .slice(0, limit);
}

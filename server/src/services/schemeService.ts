import { pool } from "../db/pool.js";
import { compareSchemeDocuments, getUserDocuments } from "./documentService.js";
import {
  getCachedTranslationsForIds,
  isTranslatableLanguage,
  resolveEnglishSearchQuery,
} from "./translationService.js";
import {
  mapSchemeRowToSummary,
  SchemeDetail,
  SchemeListQuery,
  SchemeRow,
  SchemeSummary,
  SupportedLanguage,
} from "../types/scheme.js";

const SUMMARY_COLUMNS = `
  id, slug, name, description, ministry, department, level, state,
  categories, beneficiary_types, application_mode, benefit_type,
  occupation_tags, is_student_scheme, documents_required, apply_url, official_url,
  eligibility_age_min, eligibility_age_max, eligibility_gender,
  eligibility_caste, eligibility_income_max, eligibility_residence,
  eligibility_disability, eligibility_bpl
`;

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

export async function listSchemes(
  params: SchemeListQuery,
  userId?: number | null
): Promise<{
  items: SchemeSummary[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}> {
  const conditions: string[] = [];
  const values: unknown[] = [];

  const pushVal = (val: unknown): string => {
    values.push(val);
    return `$${values.length}`;
  };

  let searchRankExpr = "0::real";
  const rawQuery = params.q?.trim() ?? "";
  const resolvedQuery = rawQuery ? await resolveEnglishSearchQuery(rawQuery) : "";
  if (resolvedQuery.length > 0) {
    const qParam = pushVal(resolvedQuery);
    const rawParam = pushVal(rawQuery);
    conditions.push(`(
      search_vector @@ websearch_to_tsquery('english', ${qParam})
      OR name ILIKE '%' || ${qParam} || '%'
      OR similarity(name, ${qParam}) > 0.16
      OR EXISTS (
        SELECT 1 FROM scheme_translations st_q
        WHERE st_q.scheme_id = schemes.id
          AND (st_q.name ILIKE '%' || ${rawParam} || '%' OR st_q.description ILIKE '%' || ${rawParam} || '%')
      )
    )`);
    searchRankExpr = `(
      CASE WHEN LOWER(name) = LOWER(${qParam}) THEN 100.0
           WHEN LOWER(name) LIKE LOWER(${qParam}) || '%' THEN 25.0
           WHEN name ILIKE '%' || ${qParam} || '%' THEN 8.0
           ELSE 0.0 END
      + COALESCE(ts_rank_cd(search_vector, websearch_to_tsquery('english', ${qParam})), 0) * 10.0
      + COALESCE(similarity(name, ${qParam}), 0) * 5.0
    )`;
  }

  if (params.level) {
    conditions.push(`level = ${pushVal(params.level)}`);
  }

  if (params.state && params.state !== "All") {
    const stateParam = pushVal(params.state);
    if (params.includeCentral) {
      conditions.push(`(state = ${stateParam} OR state = 'Central' OR 'All' = ANY(eligibility_states))`);
    } else {
      conditions.push(`state = ${stateParam}`);
    }
  }

  if (params.category.length > 0) {
    conditions.push(`categories && ${pushVal(params.category)}::text[]`);
  }

  if (params.ministry) {
    const mParam = pushVal(params.ministry);
    conditions.push(`COALESCE(ministry, department) = ${mParam}`);
  }

  if (params.gender && params.gender !== "all") {
    const gParam = pushVal(params.gender);
    conditions.push(`eligibility_gender = ${gParam}`);
  }

  if (params.caste && params.caste !== "All") {
    const cParam = pushVal(params.caste);
    conditions.push(`${cParam} = ANY(eligibility_caste)`);
  }

  if (params.residence && params.residence !== "both") {
    const rParam = pushVal(params.residence);
    conditions.push(`eligibility_residence = ${rParam}`);
  }

  if (params.applicationMode) {
    conditions.push(`application_mode = ${pushVal(params.applicationMode)}`);
  }

  if (params.benefitType) {
    conditions.push(`benefit_type = ${pushVal(params.benefitType)}`);
  }

  if (params.occupation) {
    conditions.push(`${pushVal(params.occupation)} = ANY(occupation_tags)`);
  }

  if (params.disability === true) {
    conditions.push(`eligibility_disability = TRUE`);
  }

  if (params.bpl === true) {
    conditions.push(`eligibility_bpl = TRUE`);
  }

  if (params.student === true) {
    conditions.push(`is_student_scheme = TRUE`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  let orderBy = "name ASC";
  if (params.sort === "name_desc") {
    orderBy = "name DESC";
  } else if (params.sort === "relevance" && params.q) {
    orderBy = `rank_score DESC, name ASC`;
  }

  const offset = (params.page - 1) * params.limit;
  const limitParam = pushVal(params.limit);
  const offsetParam = pushVal(offset);

  const countValues = values.slice(0, values.length - 2);

  const userDocsPromise = userId ? getUserDocuments(userId) : Promise.resolve(null);

  const [countRes, rowsRes, userDocs] = await Promise.all([
    pool.query<{ total: string }>(
      `SELECT COUNT(*)::text AS total FROM schemes ${whereClause}`,
      countValues
    ),
    pool.query<SchemeRow & { rank_score: number }>(
      `SELECT ${SUMMARY_COLUMNS}, ${searchRankExpr} AS rank_score
       FROM schemes
       ${whereClause}
       ORDER BY ${orderBy}
       LIMIT ${limitParam} OFFSET ${offsetParam}`,
      values
    ),
    userDocsPromise,
  ]);

  const total = Number.parseInt(countRes.rows[0]?.total ?? "0", 10);
  const totalPages = Math.max(1, Math.ceil(total / params.limit));

  const translations = isTranslatableLanguage(params.lang)
    ? await getCachedTranslationsForIds(
        rowsRes.rows.map((r) => r.id),
        params.lang
      )
    : null;

  return {
    items: rowsRes.rows.map((row) => {
      const base = mapSchemeRowToSummary(row);
      const t = translations?.get(row.id);
      return {
        ...base,
        name: t?.name || base.name,
        description: t?.description || base.description,
        ministry: t?.ministry ?? base.ministry,
        isTranslated: Boolean(t?.name),
        documentComparison: userDocs
          ? compareSchemeDocuments(row.documents_required ?? [], userDocs)
          : undefined,
      };
    }),
    total,
    page: params.page,
    limit: params.limit,
    totalPages,
  };
}

export async function getSchemeBySlug(
  slug: string,
  userId?: number | null,
  lang: SupportedLanguage = "en"
): Promise<SchemeDetail | null> {
  const [res, userDocs] = await Promise.all([
    pool.query<SchemeRow>(`SELECT * FROM schemes WHERE slug = $1 LIMIT 1`, [slug]),
    userId ? getUserDocuments(userId) : Promise.resolve(null),
  ]);

  const row = res.rows[0];
  if (!row) return null;

  const relatedRes = await pool.query<SchemeRow>(
    `SELECT ${SUMMARY_COLUMNS}
     FROM schemes
     WHERE slug <> $1
       AND (
         categories && $2::text[]
         OR state = $3
       )
     ORDER BY
       (CASE WHEN state = $3 THEN 1 ELSE 0 END) DESC,
       (CASE WHEN categories && $2::text[] THEN 1 ELSE 0 END) DESC,
       name ASC
     LIMIT 4`,
    [row.slug, row.categories ?? [], row.state]
  );

  const translations = isTranslatableLanguage(lang)
    ? await getCachedTranslationsForIds(
        [row.id, ...relatedRes.rows.map((r) => r.id)],
        lang
      )
    : null;

  const tMain = translations?.get(row.id);
  const summary = mapSchemeRowToSummary(row);

  return {
    ...summary,
    name: tMain?.name || summary.name,
    description: tMain?.description || summary.description,
    ministry: tMain?.ministry ?? summary.ministry,
    department: tMain?.department ?? summary.department,
    benefits: tMain?.is_full && tMain.benefits ? tMain.benefits : row.benefits,
    eligibilityText:
      tMain?.is_full && tMain.eligibility_text ? tMain.eligibility_text : row.eligibility_text,
    applicationProcess:
      tMain?.is_full && tMain.application_process
        ? tMain.application_process
        : row.application_process,
    documentsRequired:
      tMain?.is_full && (tMain.documents_required?.length ?? 0) > 0
        ? tMain.documents_required
        : row.documents_required ?? [],
    documentsRequiredRaw:
      tMain?.is_full && tMain.documents_required_raw
        ? tMain.documents_required_raw
        : row.documents_required_raw,
    isTranslated: Boolean(tMain?.is_full),
    eligibilityStates: row.eligibility_states ?? [],
    scrapedAt: row.scraped_at,
    documentComparison: userDocs
      ? compareSchemeDocuments(row.documents_required ?? [], userDocs)
      : undefined,
    relatedSchemes: relatedRes.rows.map((relRow) => {
      const relBase = mapSchemeRowToSummary(relRow);
      const tRel = translations?.get(relRow.id);
      return {
        ...relBase,
        name: tRel?.name || relBase.name,
        description: tRel?.description || relBase.description,
        ministry: tRel?.ministry ?? relBase.ministry,
        isTranslated: Boolean(tRel?.name),
      };
    }),
  };
}

export async function getFacets(): Promise<FacetsResponse> {
  const [
    totalsRes,
    syncRes,
    categoriesRes,
    statesRes,
    ministriesRes,
    modesRes,
    benefitTypesRes,
    occupationsRes,
    castesRes,
    gendersRes,
    residencesRes,
    specialRes,
  ] = await Promise.all([
    pool.query<{
      all_count: string;
      central_count: string;
      state_count: string;
      states_covered: string;
      ministries_covered: string;
    }>(`
      SELECT
        COUNT(*)::text AS all_count,
        COUNT(*) FILTER (WHERE level = 'Central')::text AS central_count,
        COUNT(*) FILTER (WHERE level = 'State/ UT')::text AS state_count,
        COUNT(DISTINCT state) FILTER (WHERE state <> 'Central')::text AS states_covered,
        COUNT(DISTINCT COALESCE(ministry, department))::text AS ministries_covered
      FROM schemes
    `),
    pool.query<{ finished_at: string | null }>(
      `SELECT finished_at FROM sync_runs WHERE status = 'completed' ORDER BY finished_at DESC LIMIT 1`
    ),
    pool.query<{ value: string; count: string }>(`
      SELECT cat AS value, COUNT(*)::text AS count
      FROM schemes, UNNEST(categories) AS cat
      GROUP BY cat
      ORDER BY COUNT(*) DESC, cat ASC
    `),
    pool.query<{ value: string; count: string }>(`
      SELECT state AS value, COUNT(*)::text AS count
      FROM schemes
      WHERE state <> 'Central'
      GROUP BY state
      ORDER BY COUNT(*) DESC, state ASC
    `),
    pool.query<{ value: string; count: string }>(`
      SELECT COALESCE(ministry, department) AS value, COUNT(*)::text AS count
      FROM schemes
      WHERE COALESCE(ministry, department) IS NOT NULL
      GROUP BY COALESCE(ministry, department)
      ORDER BY COUNT(*) DESC, value ASC
      LIMIT 60
    `),
    pool.query<{ value: string; count: string }>(`
      SELECT application_mode AS value, COUNT(*)::text AS count
      FROM schemes
      GROUP BY application_mode
      ORDER BY COUNT(*) DESC
    `),
    pool.query<{ value: string; count: string }>(`
      SELECT benefit_type AS value, COUNT(*)::text AS count
      FROM schemes
      GROUP BY benefit_type
      ORDER BY COUNT(*) DESC
    `),
    pool.query<{ value: string; count: string }>(`
      SELECT tag AS value, COUNT(*)::text AS count
      FROM schemes, UNNEST(occupation_tags) AS tag
      GROUP BY tag
      ORDER BY COUNT(*) DESC, tag ASC
    `),
    pool.query<{ value: string; count: string }>(`
      SELECT c AS value, COUNT(*)::text AS count
      FROM schemes, UNNEST(eligibility_caste) AS c
      GROUP BY c
      ORDER BY COUNT(*) DESC, c ASC
    `),
    pool.query<{ value: string; count: string }>(`
      SELECT eligibility_gender AS value, COUNT(*)::text AS count
      FROM schemes
      GROUP BY eligibility_gender
      ORDER BY COUNT(*) DESC
    `),
    pool.query<{ value: string; count: string }>(`
      SELECT eligibility_residence AS value, COUNT(*)::text AS count
      FROM schemes
      GROUP BY eligibility_residence
      ORDER BY COUNT(*) DESC
    `),
    pool.query<{ disability: string; bpl: string; student: string }>(`
      SELECT
        COUNT(*) FILTER (WHERE eligibility_disability = TRUE)::text AS disability,
        COUNT(*) FILTER (WHERE eligibility_bpl = TRUE)::text AS bpl,
        COUNT(*) FILTER (WHERE is_student_scheme = TRUE)::text AS student
      FROM schemes
    `),
  ]);

  const toBuckets = (rows: Array<{ value: string; count: string }>): FacetBucket[] =>
    rows.map((r) => ({ value: r.value, count: Number.parseInt(r.count, 10) }));

  const t = totalsRes.rows[0];
  const sp = specialRes.rows[0];

  return {
    totals: {
      all: Number.parseInt(t?.all_count ?? "0", 10),
      central: Number.parseInt(t?.central_count ?? "0", 10),
      state: Number.parseInt(t?.state_count ?? "0", 10),
      statesCovered: Number.parseInt(t?.states_covered ?? "0", 10),
      ministriesCovered: Number.parseInt(t?.ministries_covered ?? "0", 10),
      categoriesCovered: categoriesRes.rows.length,
      lastSyncedAt: syncRes.rows[0]?.finished_at ?? null,
    },
    categories: toBuckets(categoriesRes.rows),
    states: toBuckets(statesRes.rows),
    ministries: toBuckets(ministriesRes.rows),
    applicationModes: toBuckets(modesRes.rows),
    benefitTypes: toBuckets(benefitTypesRes.rows),
    occupations: toBuckets(occupationsRes.rows),
    castes: toBuckets(castesRes.rows),
    genders: toBuckets(gendersRes.rows),
    residences: toBuckets(residencesRes.rows),
    special: {
      disability: Number.parseInt(sp?.disability ?? "0", 10),
      bpl: Number.parseInt(sp?.bpl ?? "0", 10),
      student: Number.parseInt(sp?.student ?? "0", 10),
    },
  };
}

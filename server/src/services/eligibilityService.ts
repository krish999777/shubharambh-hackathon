import { pool } from "../db/pool.js";
import {
  compareSchemeDocuments,
  getUserDocuments,
  SchemeDocumentComparison,
  UserDocumentItem,
} from "./documentService.js";
import {
  getCachedTranslationsForIds,
  isTranslatableLanguage,
  resolveEnglishSearchQuery,
} from "./translationService.js";
import {
  EligibilityInput,
  mapSchemeRowToSummary,
  SchemeRow,
  SchemeSummary,
  SupportedLanguage,
} from "../types/scheme.js";

export interface MatchedSchemeItem extends SchemeSummary {
  matchScore: number;
  isTailored: boolean;
  matchReasons: string[];
  eligibilityPreview: string;
  documentComparison?: SchemeDocumentComparison;
}

export interface EligibilityResult {
  items: MatchedSchemeItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  userDocumentsCount: number | null;
  breakdown: {
    central: number;
    state: number;
    categories: Array<{ value: string; count: number }>;
  };
}

/**
 * Pure helper generating human-readable reasons why a scheme matches the citizen's form inputs.
 */
export function buildMatchReasons(
  scheme: SchemeSummary,
  input: EligibilityInput,
  lang: SupportedLanguage = "en"
): { reasons: string[]; score: number; isTailored: boolean } {
  const reasons: string[] = [];
  let score = 0;
  let isTailored = false;

  if (input.state) {
    if (scheme.state === input.state) {
      reasons.push(
        lang === "hi"
          ? `${input.state} राज्य योजना`
          : lang === "mr"
            ? `${input.state} राज्य योजना`
            : `${input.state} State Scheme`
      );
      score += 25;
      isTailored = true;
    } else if (scheme.level === "Central") {
      reasons.push(
        lang === "hi"
          ? "अखिल भारतीय केंद्रीय योजना"
          : lang === "mr"
            ? "अखिल भारतीय केंद्र सरकार योजना"
            : "All-India Central Scheme"
      );
      score += 10;
    }
  }

  if (input.age !== undefined) {
    const { ageMin, ageMax } = scheme.eligibilitySummary;
    if (ageMin !== null || ageMax !== null) {
      const minLabel = ageMin ?? 0;
      const maxLabel = ageMax ?? "100+";
      reasons.push(
        lang === "hi"
          ? `आयु ${minLabel}–${maxLabel} वर्ष`
          : lang === "mr"
            ? `वय ${minLabel}–${maxLabel} वर्षे`
            : `Age ${minLabel}–${maxLabel} yrs`
      );
      score += 15;
      isTailored = true;
    }
  }

  if (input.gender) {
    if (scheme.eligibilitySummary.gender.toLowerCase() === input.gender.toLowerCase()) {
      const genderWord =
        lang === "hi"
          ? input.gender === "female"
            ? "महिलाओं"
            : input.gender === "male"
              ? "पुरुषों"
              : "ट्रांसजेंडर"
          : lang === "mr"
            ? input.gender === "female"
              ? "महिलांसाठी"
              : input.gender === "male"
                ? "पुरुषांसाठी"
                : "तृतीयपंथीयांसाठी"
            : input.gender;
      reasons.push(
        lang === "hi"
          ? `${genderWord} के लिए लक्षित`
          : lang === "mr"
            ? `${genderWord} विशेष योजना`
            : `Targeted for ${input.gender}`
      );
      score += 18;
      isTailored = true;
    }
  }

  if (input.caste && scheme.eligibilitySummary.caste.includes(input.caste)) {
    reasons.push(
      lang === "hi"
        ? `श्रेणी: ${input.caste}`
        : lang === "mr"
          ? `प्रवर्ग: ${input.caste}`
          : `Category: ${input.caste}`
    );
    score += 16;
    isTailored = true;
  }

  if (input.residence && scheme.eligibilitySummary.residence.toLowerCase() === input.residence) {
    reasons.push(
      lang === "hi"
        ? `${input.residence === "rural" ? "ग्रामीण" : "शहरी"} निवासी`
        : lang === "mr"
          ? `${input.residence === "rural" ? "ग्रामीण" : "शहरी"} रहिवासी`
          : `${input.residence === "rural" ? "Rural" : "Urban"} residents`
    );
    score += 12;
    isTailored = true;
  }

  if (input.annualIncome !== undefined && scheme.eligibilitySummary.incomeMax !== null) {
    const formatted = scheme.eligibilitySummary.incomeMax.toLocaleString("en-IN");
    reasons.push(
      lang === "hi"
        ? `आय सीमा ≤ ₹${formatted}`
        : lang === "mr"
          ? `उत्पन्न मर्यादा ≤ ₹${formatted}`
          : `Income limit ≤ ₹${formatted}`
    );
    score += 14;
    isTailored = true;
  }

  if (input.disability && scheme.eligibilitySummary.disability) {
    reasons.push(
      lang === "hi"
        ? "दिव्यांग सहायता"
        : lang === "mr"
          ? "दिव्यांग सहाय्य"
          : "Differently Abled Support"
    );
    score += 22;
    isTailored = true;
  }

  if (input.bpl && scheme.eligibilitySummary.bpl) {
    reasons.push(
      lang === "hi"
        ? "BPL प्राथमिकता योजना"
        : lang === "mr"
          ? "BPL प्राधान्य योजना"
          : "BPL Priority Scheme"
    );
    score += 20;
    isTailored = true;
  }

  if (input.isStudent && scheme.isStudentScheme) {
    reasons.push(
      lang === "hi"
        ? "छात्र / शिक्षा लाभ"
        : lang === "mr"
          ? "विद्यार्थी / शिक्षण लाभ"
          : "Student / Education Benefit"
    );
    score += 18;
    isTailored = true;
  }

  if (input.occupation && scheme.occupationTags.includes(input.occupation)) {
    reasons.push(
      lang === "hi"
        ? `${input.occupation} के लिए`
        : lang === "mr"
          ? `${input.occupation} साठी`
          : `For ${input.occupation}`
    );
    score += 20;
    isTailored = true;
  }

  if (
    input.employmentStatus === "Self-Employed / Entrepreneur" &&
    scheme.occupationTags.includes("Entrepreneur / Self-Employed")
  ) {
    reasons.push(
      lang === "hi"
        ? "स्वरोजगार / उद्यमी"
        : lang === "mr"
          ? "स्वयंरोजगार / उद्योजक"
          : "Entrepreneur / Self-Employed"
    );
    score += 18;
    isTailored = true;
  } else if (
    input.employmentStatus === "Unemployed" &&
    scheme.occupationTags.includes("Unemployed")
  ) {
    reasons.push(
      lang === "hi"
        ? "बेरोजगार सहायता"
        : lang === "mr"
          ? "बेरोजगार सहाय्य"
          : "Unemployed Assistance"
    );
    score += 18;
    isTailored = true;
  }

  if (reasons.length === 0) {
    reasons.push(
      lang === "hi"
        ? "सभी के लिए खुली पात्रता"
        : lang === "mr"
          ? "सर्वसाधारण पात्रता"
          : "Open / Universal Eligibility"
    );
  }

  return { reasons, score, isTailored };
}

export async function matchEligibility(
  input: EligibilityInput,
  userId?: number | null
): Promise<EligibilityResult> {
  const conditions: string[] = [];
  const values: unknown[] = [];

  const pushVal = (val: unknown): string => {
    values.push(val);
    return `$${values.length}`;
  };

  if (input.age !== undefined) {
    const aParam = pushVal(input.age);
    conditions.push(
      `(eligibility_age_min IS NULL OR eligibility_age_min <= ${aParam})`,
      `(eligibility_age_max IS NULL OR eligibility_age_max >= ${aParam})`
    );
  }

  let gParam: string | null = null;
  if (input.gender) {
    if (input.gender === "transgender") {
      conditions.push(`eligibility_gender IN ('all', 'transgender')`);
    } else {
      gParam = pushVal(input.gender);
      conditions.push(`eligibility_gender IN ('all', ${gParam})`);
    }
  }

  let stateBoostExpr = "0";
  if (input.state) {
    const sParam = pushVal(input.state);
    if (input.includeCentral) {
      conditions.push(
        `(state = ${sParam} OR state = 'Central' OR 'All' = ANY(eligibility_states))`
      );
    } else {
      conditions.push(`state = ${sParam}`);
    }
    stateBoostExpr = `(CASE WHEN state = ${sParam} THEN 25 ELSE 5 END)`;
  }

  let rParam: string | null = null;
  if (input.residence) {
    rParam = pushVal(input.residence);
    conditions.push(`eligibility_residence IN ('both', ${rParam})`);
  }

  let cParam: string | null = null;
  if (input.caste) {
    const effectiveCaste = input.caste === "PVTG" ? "ST" : input.caste;
    if (effectiveCaste === "DNT") {
      conditions.push(
        `(cardinality(eligibility_caste) = 0 OR 'DNT' = ANY(eligibility_caste) OR eligibility_text ~* 'nomadic|dnt')`
      );
    } else {
      cParam = pushVal(effectiveCaste);
      conditions.push(`(cardinality(eligibility_caste) = 0 OR ${cParam} = ANY(eligibility_caste))`);
    }
  }

  if (input.annualIncome !== undefined) {
    const incParam = pushVal(input.annualIncome);
    conditions.push(
      `(eligibility_income_max IS NULL OR eligibility_income_max >= ${incParam})`
    );
  }

  if (input.disability === false) {
    conditions.push(`eligibility_disability = FALSE`);
  }

  if (input.bpl === false) {
    conditions.push(`eligibility_bpl = FALSE`);
  }

  if (input.level) {
    conditions.push(`level = ${pushVal(input.level)}`);
  }

  if (input.category) {
    conditions.push(`${pushVal(input.category)} = ANY(categories)`);
  }

  if (input.applicationMode) {
    conditions.push(`application_mode = ${pushVal(input.applicationMode)}`);
  }

  if (input.occupation) {
    conditions.push(`${pushVal(input.occupation)} = ANY(occupation_tags)`);
  }

  const rawKw = input.keyword?.trim() ?? "";
  const resolvedKw = rawKw ? await resolveEnglishSearchQuery(rawKw) : "";
  if (resolvedKw.length > 0) {
    const kwParam = pushVal(resolvedKw);
    conditions.push(`(
      search_vector @@ websearch_to_tsquery('english', ${kwParam})
      OR name ILIKE '%' || ${kwParam} || '%'
    )`);
  }

  // Relevance scoring reusing filter params so bind counts match cleanly
  const boostTerms: string[] = [stateBoostExpr];

  if (gParam) {
    boostTerms.push(`(CASE WHEN eligibility_gender = ${gParam} THEN 20 ELSE 0 END)`);
  }
  if (cParam) {
    boostTerms.push(`(CASE WHEN ${cParam} = ANY(eligibility_caste) THEN 16 ELSE 0 END)`);
  }
  if (rParam) {
    boostTerms.push(`(CASE WHEN eligibility_residence = ${rParam} THEN 12 ELSE 0 END)`);
  }
  if (input.disability === true) {
    boostTerms.push(`(CASE WHEN eligibility_disability = TRUE THEN 25 ELSE 0 END)`);
  }
  if (input.bpl === true) {
    boostTerms.push(`(CASE WHEN eligibility_bpl = TRUE THEN 22 ELSE 0 END)`);
  }
  if (input.economicDistress === true) {
    boostTerms.push(
      `(CASE WHEN eligibility_bpl = TRUE OR eligibility_text ~* 'distress|destitute|indigent' THEN 18 ELSE 0 END)`
    );
  }
  if (input.minority === true) {
    boostTerms.push(`(CASE WHEN eligibility_text ~* 'minority' THEN 18 ELSE 0 END)`);
  }
  if (input.maritalStatus === "Widowed") {
    boostTerms.push(`(CASE WHEN eligibility_text ~* 'widow' THEN 22 ELSE 0 END)`);
  } else if (input.maritalStatus === "Divorced" || input.maritalStatus === "Separated") {
    boostTerms.push(`(CASE WHEN eligibility_text ~* 'divorce|separated|deserted' THEN 18 ELSE 0 END)`);
  }
  if (input.isStudent === true) {
    boostTerms.push(`(CASE WHEN is_student_scheme = TRUE THEN 20 ELSE 0 END)`);
  }
  if (input.isGovEmployee === true) {
    boostTerms.push(`(CASE WHEN eligibility_text ~* 'government employee|govt employee' THEN 16 ELSE 0 END)`);
  }
  if (input.employmentStatus === "Unemployed") {
    boostTerms.push(`(CASE WHEN 'Unemployed' = ANY(occupation_tags) THEN 18 ELSE 0 END)`);
  } else if (input.employmentStatus === "Self-Employed / Entrepreneur") {
    boostTerms.push(
      `(CASE WHEN 'Entrepreneur / Self-Employed' = ANY(occupation_tags) THEN 18 ELSE 0 END)`
    );
  }
  if (input.age !== undefined) {
    boostTerms.push(
      `(CASE WHEN eligibility_age_min IS NOT NULL OR eligibility_age_max IS NOT NULL THEN 12 ELSE 0 END)`
    );
  }
  if (input.annualIncome !== undefined) {
    boostTerms.push(`(CASE WHEN eligibility_income_max IS NOT NULL THEN 12 ELSE 0 END)`);
  }

  const scoreExpr = `(${boostTerms.join(" + ")})`;

  if (input.onlyTailored) {
    conditions.push(`${scoreExpr} > 20`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const filterParamCount = values.length;

  const offset = (input.page - 1) * input.limit;
  const limitParam = pushVal(input.limit);
  const offsetParam = pushVal(offset);
  const baseValues = values.slice(0, filterParamCount);

  const userDocsPromise: Promise<UserDocumentItem[] | null> = userId
    ? getUserDocuments(userId)
    : Promise.resolve(null);

  const [countRes, levelBreakdownRes, catBreakdownRes, rowsRes, userDocs] =
    await Promise.all([
      pool.query<{ total: string }>(
        `SELECT COUNT(*)::text AS total FROM schemes ${whereClause}`,
        baseValues
      ),
      pool.query<{ level: string; count: string }>(
        `SELECT level, COUNT(*)::text AS count FROM schemes ${whereClause} GROUP BY level`,
        baseValues
      ),
      pool.query<{ value: string; count: string }>(
        `SELECT cat AS value, COUNT(*)::text AS count
         FROM schemes, UNNEST(categories) AS cat
         ${whereClause}
         GROUP BY cat
         ORDER BY COUNT(*) DESC, cat ASC`,
        baseValues
      ),
      pool.query<SchemeRow & { match_score: number }>(
        `SELECT id, slug, name, description, ministry, department, level, state,
                categories, beneficiary_types, application_mode, benefit_type,
                occupation_tags, is_student_scheme, eligibility_text, documents_required,
                apply_url, official_url,
                eligibility_age_min, eligibility_age_max, eligibility_gender,
                eligibility_caste, eligibility_income_max, eligibility_residence,
                eligibility_disability, eligibility_bpl,
                ${scoreExpr} AS match_score
         FROM schemes
         ${whereClause}
         ORDER BY match_score DESC, name ASC
         LIMIT ${limitParam} OFFSET ${offsetParam}`,
        values
      ),
      userDocsPromise,
    ]);

  const total = Number.parseInt(countRes.rows[0]?.total ?? "0", 10);
  let centralCount = 0;
  let stateCount = 0;
  for (const r of levelBreakdownRes.rows) {
    if (r.level === "Central") centralCount = Number.parseInt(r.count, 10);
    else stateCount += Number.parseInt(r.count, 10);
  }

  const lang: SupportedLanguage = input.lang ?? "en";
  const translations = isTranslatableLanguage(lang)
    ? await getCachedTranslationsForIds(
        rowsRes.rows.map((r) => r.id),
        lang
      )
    : null;

  const items: MatchedSchemeItem[] = rowsRes.rows.map((row) => {
    const summary = mapSchemeRowToSummary(row);
    const t = translations?.get(row.id);
    const { reasons, score, isTailored } = buildMatchReasons(summary, input, lang);
    const preview = (t?.is_full && t.eligibility_text ? t.eligibility_text : row.eligibility_text || "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 220);

    return {
      ...summary,
      name: t?.name || summary.name,
      description: t?.description || summary.description,
      ministry: t?.ministry ?? summary.ministry,
      isTranslated: Boolean(t?.name),
      matchScore: Math.max(row.match_score, score),
      isTailored,
      matchReasons: reasons,
      eligibilityPreview: preview,
      documentComparison: userDocs
        ? compareSchemeDocuments(row.documents_required ?? [], userDocs)
        : undefined,
    };
  });

  return {
    items,
    total,
    page: input.page,
    limit: input.limit,
    totalPages: Math.max(1, Math.ceil(total / input.limit)),
    userDocumentsCount: userDocs ? userDocs.length : null,
    breakdown: {
      central: centralCount,
      state: stateCount,
      categories: catBreakdownRes.rows.map((r) => ({
        value: r.value,
        count: Number.parseInt(r.count, 10),
      })),
    },
  };
}

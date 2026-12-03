import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "csv-parse";
import { env } from "../config/env.js";
import { pool } from "../db/pool.js";
import {
  cleanNullableText,
  cleanRichText,
  cleanSchemeName,
  inferBenefitType,
  inferStudentAndOccupations,
  parseApplicationMode,
  parseBeneficiaryTypes,
  parseBooleanFlag,
  parseCategories,
  parseDocumentsRequired,
  parseJsonStringArray,
  parseOptionalInt,
} from "../utils/normalizers.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface RawCsvRow {
  slug: string;
  name: string;
  description: string;
  ministry: string;
  department: string;
  state: string;
  category: string;
  beneficiary_type: string;
  benefits: string;
  eligibility_text: string;
  application_process: string;
  documents_required: string;
  apply_url: string;
  official_url: string;
  eligibility_age_min: string;
  eligibility_age_max: string;
  eligibility_gender: string;
  eligibility_caste: string;
  eligibility_income_max: string;
  eligibility_residence: string;
  eligibility_state: string;
  eligibility_disability: string;
  eligibility_bpl: string;
  scraped_at: string;
}

interface NormalizedSchemeRow {
  slug: string;
  name: string;
  description: string;
  ministry: string | null;
  department: string | null;
  level: "Central" | "State/ UT";
  state: string;
  categories: string[];
  beneficiary_types: string[];
  application_mode: string;
  benefit_type: string;
  occupation_tags: string[];
  is_student_scheme: boolean;
  benefits: string;
  eligibility_text: string;
  application_process: string;
  documents_required: string[];
  documents_required_raw: string;
  apply_url: string | null;
  official_url: string;
  eligibility_age_min: number | null;
  eligibility_age_max: number | null;
  eligibility_gender: string;
  eligibility_caste: string[];
  eligibility_income_max: number | null;
  eligibility_residence: string;
  eligibility_states: string[];
  eligibility_disability: boolean;
  eligibility_bpl: boolean;
  scraped_at: string | null;
}

function normalizeRow(raw: RawCsvRow): NormalizedSchemeRow | null {
  const slug = cleanNullableText(raw.slug);
  if (!slug) return null;

  const name = cleanSchemeName(raw.name);
  const state = cleanNullableText(raw.state) ?? "Central";
  const level: "Central" | "State/ UT" =
    state.toLowerCase() === "central" ? "Central" : "State/ UT";

  const description = cleanRichText(raw.description);
  const benefits = cleanRichText(raw.benefits);
  const eligibilityText = cleanRichText(raw.eligibility_text);
  const applicationProcess = cleanRichText(raw.application_process);
  const categories = parseCategories(raw.category);
  const beneficiaryTypes = parseBeneficiaryTypes(raw.beneficiary_type);
  const documentsRequired = parseDocumentsRequired(raw.documents_required);
  const documentsRequiredRaw = cleanRichText(raw.documents_required);
  const { isStudentScheme, occupationTags } = inferStudentAndOccupations(
    name,
    description,
    eligibilityText,
    categories
  );

  let states = parseJsonStringArray(raw.eligibility_state);
  if (states.length === 0) {
    states = level === "Central" ? ["All"] : [state];
  }

  return {
    slug,
    name,
    description,
    ministry: cleanNullableText(raw.ministry),
    department: cleanNullableText(raw.department),
    level,
    state,
    categories,
    beneficiary_types: beneficiaryTypes,
    application_mode: parseApplicationMode(applicationProcess),
    benefit_type: inferBenefitType(name, benefits, categories),
    occupation_tags: occupationTags,
    is_student_scheme: isStudentScheme,
    benefits,
    eligibility_text: eligibilityText,
    application_process: applicationProcess,
    documents_required: documentsRequired,
    documents_required_raw: documentsRequiredRaw,
    apply_url: cleanNullableText(raw.apply_url),
    official_url:
      cleanNullableText(raw.official_url) ?? `https://www.myscheme.gov.in/schemes/${slug}`,
    eligibility_age_min: parseOptionalInt(raw.eligibility_age_min),
    eligibility_age_max: parseOptionalInt(raw.eligibility_age_max),
    eligibility_gender: (cleanNullableText(raw.eligibility_gender) ?? "all").toLowerCase(),
    eligibility_caste: parseJsonStringArray(raw.eligibility_caste),
    eligibility_income_max: parseOptionalInt(raw.eligibility_income_max),
    eligibility_residence: (cleanNullableText(raw.eligibility_residence) ?? "both").toLowerCase(),
    eligibility_states: states,
    eligibility_disability: parseBooleanFlag(raw.eligibility_disability),
    eligibility_bpl: parseBooleanFlag(raw.eligibility_bpl),
    scraped_at: cleanNullableText(raw.scraped_at),
  };
}

const UPSERT_SQL = `
  INSERT INTO schemes (
    slug, name, description, ministry, department, level, state,
    categories, beneficiary_types, application_mode, benefit_type,
    occupation_tags, is_student_scheme, benefits, eligibility_text,
    application_process, documents_required, documents_required_raw,
    apply_url, official_url, eligibility_age_min, eligibility_age_max,
    eligibility_gender, eligibility_caste, eligibility_income_max,
    eligibility_residence, eligibility_states, eligibility_disability,
    eligibility_bpl, scraped_at, updated_at
  )
  VALUES (
    $1, $2, $3, $4, $5, $6, $7,
    $8, $9, $10, $11,
    $12, $13, $14, $15,
    $16, $17, $18,
    $19, $20, $21, $22,
    $23, $24, $25,
    $26, $27, $28,
    $29, $30, NOW()
  )
  ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    ministry = EXCLUDED.ministry,
    department = EXCLUDED.department,
    level = EXCLUDED.level,
    state = EXCLUDED.state,
    categories = EXCLUDED.categories,
    beneficiary_types = EXCLUDED.beneficiary_types,
    application_mode = EXCLUDED.application_mode,
    benefit_type = EXCLUDED.benefit_type,
    occupation_tags = EXCLUDED.occupation_tags,
    is_student_scheme = EXCLUDED.is_student_scheme,
    benefits = EXCLUDED.benefits,
    eligibility_text = EXCLUDED.eligibility_text,
    application_process = EXCLUDED.application_process,
    documents_required = EXCLUDED.documents_required,
    documents_required_raw = EXCLUDED.documents_required_raw,
    apply_url = EXCLUDED.apply_url,
    official_url = EXCLUDED.official_url,
    eligibility_age_min = EXCLUDED.eligibility_age_min,
    eligibility_age_max = EXCLUDED.eligibility_age_max,
    eligibility_gender = EXCLUDED.eligibility_gender,
    eligibility_caste = EXCLUDED.eligibility_caste,
    eligibility_income_max = EXCLUDED.eligibility_income_max,
    eligibility_residence = EXCLUDED.eligibility_residence,
    eligibility_states = EXCLUDED.eligibility_states,
    eligibility_disability = EXCLUDED.eligibility_disability,
    eligibility_bpl = EXCLUDED.eligibility_bpl,
    scraped_at = EXCLUDED.scraped_at,
    updated_at = NOW();
`;

async function upsertBatch(batch: NormalizedSchemeRow[]): Promise<number> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const row of batch) {
      await client.query(UPSERT_SQL, [
        row.slug,
        row.name,
        row.description,
        row.ministry,
        row.department,
        row.level,
        row.state,
        row.categories,
        row.beneficiary_types,
        row.application_mode,
        row.benefit_type,
        row.occupation_tags,
        row.is_student_scheme,
        row.benefits,
        row.eligibility_text,
        row.application_process,
        row.documents_required,
        row.documents_required_raw,
        row.apply_url,
        row.official_url,
        row.eligibility_age_min,
        row.eligibility_age_max,
        row.eligibility_gender,
        row.eligibility_caste,
        row.eligibility_income_max,
        row.eligibility_residence,
        row.eligibility_states,
        row.eligibility_disability,
        row.eligibility_bpl,
        row.scraped_at,
      ]);
    }
    await client.query("COMMIT");
    return batch.length;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

async function run() {
  const csvPath = path.resolve(__dirname, "../..", env.SCHEMES_CSV_PATH);
  if (!fs.existsSync(csvPath)) {
    throw new Error(`CSV file not found at ${csvPath}`);
  }

  const syncRes = await pool.query<{ id: number }>(
    `INSERT INTO sync_runs (status) VALUES ('running') RETURNING id`
  );
  const syncRunId = syncRes.rows[0].id;

  const deduped = new Map<string, NormalizedSchemeRow>();
  let totalRead = 0;

  try {
    console.log(`Reading schemes from ${csvPath}...`);
    const parser = fs.createReadStream(csvPath).pipe(
      parse({
        columns: true,
        skip_empty_lines: true,
        relax_quotes: true,
      })
    );

    for await (const raw of parser as AsyncIterable<RawCsvRow>) {
      totalRead += 1;
      const normalized = normalizeRow(raw);
      if (normalized) {
        deduped.set(normalized.slug, normalized);
      }
    }

    const rows = Array.from(deduped.values());
    console.log(`Parsed ${totalRead} CSV rows (${rows.length} unique slugs). Upserting...`);

    const BATCH_SIZE = 200;
    let upserted = 0;
    for (let i = 0; i < rows.length; i += BATCH_SIZE) {
      const slice = rows.slice(i, i + BATCH_SIZE);
      upserted += await upsertBatch(slice);
      if (upserted % 1000 === 0 || upserted === rows.length) {
        console.log(`Progress: ${upserted} / ${rows.length} schemes upserted`);
      }
    }

    await pool.query(
      `UPDATE sync_runs
       SET status = 'completed', finished_at = NOW(), total_rows = $1, upserted_rows = $2
       WHERE id = $3`,
      [totalRead, upserted, syncRunId]
    );

    const summary = await pool.query<{ level: string; count: string }>(
      `SELECT level, COUNT(*)::text AS count FROM schemes GROUP BY level ORDER BY level`
    );
    console.log("Database breakdown:", summary.rows);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await pool.query(
      `UPDATE sync_runs SET status = 'failed', finished_at = NOW(), error_message = $1 WHERE id = $2`,
      [message, syncRunId]
    );
    throw err;
  }
}

run()
  .catch((err) => {
    console.error("Ingestion failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });

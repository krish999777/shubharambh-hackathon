import { pool } from "../db/pool.js";
import { evaluateSchemeWithJev } from "../services/jevService.js";

interface SchemeForEnrich {
  id: number;
  slug: string;
  name: string;
  description: string;
  benefits: string;
  eligibility_text: string;
}

async function run() {
  const args = process.argv.slice(2);
  const limitArg = args.find((a) => a.startsWith("--limit="));
  const limit = limitArg ? Number.parseInt(limitArg.split("=")[1], 10) : 60;

  console.log(`Fetching up to ${limit} un-enriched schemes for Jev System One tagging...`);
  const { rows } = await pool.query<SchemeForEnrich>(
    `SELECT id, slug, name, description, benefits, eligibility_text
     FROM schemes
     WHERE jev_tags IS NULL
     ORDER BY (CASE WHEN level = 'Central' THEN 0 ELSE 1 END), id ASC
     LIMIT $1`,
    [limit]
  );

  if (rows.length === 0) {
    console.log("All selected schemes already have jev_tags populated.");
    return;
  }

  let enriched = 0;
  let failed = 0;
  const CONCURRENCY = 5;

  for (let i = 0; i < rows.length; i += CONCURRENCY) {
    const chunk = rows.slice(i, i + CONCURRENCY);
    await Promise.all(
      chunk.map(async (row) => {
        try {
          const tags = await evaluateSchemeWithJev({
            name: row.name,
            description: row.description,
            benefits: row.benefits,
            eligibilityText: row.eligibility_text,
          });
          await pool.query(`UPDATE schemes SET jev_tags = $1::jsonb WHERE id = $2`, [
            JSON.stringify(tags),
            row.id,
          ]);
          enriched += 1;
        } catch (err) {
          failed += 1;
          console.warn(`Failed Jev enrichment for ${row.slug}:`, err instanceof Error ? err.message : err);
        }
      })
    );
    if ((i + CONCURRENCY) % 20 === 0 || i + CONCURRENCY >= rows.length) {
      console.log(`Jev enrichment progress: ${enriched} enriched, ${failed} failed`);
    }
  }

  console.log(`Jev enrichment complete: ${enriched} schemes updated.`);
}

run()
  .catch((err) => {
    console.error("Jev enrichment error:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });

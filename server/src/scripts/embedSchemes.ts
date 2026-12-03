import { env } from "../config/env.js";
import { pool } from "../db/pool.js";
import { embedTextsBatch } from "../services/vectorSearchService.js";

interface SchemeEmbedRow {
  id: number;
  slug: string;
  name: string;
  state: string;
  level: string;
  categories: string[];
  description: string;
  benefits: string;
  eligibility_text: string;
}

async function run() {
  if (!env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY missing in .env");
  }

  const args = process.argv.slice(2);
  const limitArg = args.find((a) => a.startsWith("--limit="));
  const maxRows = limitArg ? Number.parseInt(limitArg.split("=")[1], 10) : 5000;

  const { rows } = await pool.query<SchemeEmbedRow>(
    `SELECT id, slug, name, state, level, categories, description, benefits, eligibility_text
     FROM schemes
     WHERE embedding IS NULL
     ORDER BY (CASE WHEN level = 'Central' THEN 0 ELSE 1 END), id ASC
     LIMIT $1`,
    [maxRows]
  );

  if (rows.length === 0) {
    console.log("All schemes already have embeddings.");
    return;
  }

  console.log(`Generating ${env.GEMINI_EMBED_MODEL} embeddings for ${rows.length} schemes...`);
  const BATCH_SIZE = 50;
  let processed = 0;

  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    const batch = rows.slice(i, i + BATCH_SIZE);
    const texts = batch.map(
      (r) =>
        `${r.name} | State: ${r.state} (${r.level}) | Categories: ${(r.categories ?? []).join(", ")}\n` +
        `Overview: ${(r.description || "").slice(0, 400)}\n` +
        `Benefits: ${(r.benefits || "").slice(0, 350)}\n` +
        `Eligibility: ${(r.eligibility_text || "").slice(0, 400)}`
    );

    const vectors = await embedTextsBatch(texts);
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      for (let j = 0; j < batch.length; j += 1) {
        const vec = vectors[j];
        if (vec && vec.length > 0) {
          await client.query(
            `UPDATE schemes SET embedding = $1::real[], embedding_model = $2 WHERE id = $3`,
            [vec, env.GEMINI_EMBED_MODEL, batch[j].id]
          );
          processed += 1;
        }
      }
      await client.query("COMMIT");
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }

    if (processed % 250 === 0 || i + BATCH_SIZE >= rows.length) {
      console.log(`Embedded ${processed} / ${rows.length} schemes`);
    }
  }

  console.log(`Completed embeddings for ${processed} schemes.`);
}

run()
  .catch((err) => {
    console.error("Embedding script failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });

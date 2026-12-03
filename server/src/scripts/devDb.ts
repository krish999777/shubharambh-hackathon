/**
 * DEV-ONLY embedded PostgreSQL launcher.
 *
 * Starts a real PostgreSQL server (binaries shipped by the `embedded-postgres`
 * npm package) for machines that have no system PostgreSQL install. Data is
 * persisted in `server/.pgdata` (gitignored) and survives restarts.
 *
 * This is NOT used in production and is never imported by the API server.
 * Point DATABASE_URL at the printed connection string, then run
 * `npm run db:migrate` (and `npm run ingest` once the schemes CSV is present).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import EmbeddedPostgres from "embedded-postgres";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const serverRoot = path.resolve(__dirname, "../..");
const databaseDir = path.resolve(serverRoot, ".pgdata");
const port = Number.parseInt(process.env.DEV_PG_PORT ?? "5433", 10);
const user = "postgres";
const password = process.env.DEV_PG_PASSWORD ?? "myscheme_dev";
const databaseName = "myscheme_clone";

async function main() {
  const pg = new EmbeddedPostgres({
    databaseDir,
    port,
    user,
    password,
    persistent: true,
    onLog: () => undefined,
    onError: (err) => console.error("[dev-db]", err),
  });

  const alreadyInitialised = fs.existsSync(path.join(databaseDir, "PG_VERSION"));
  if (!alreadyInitialised) {
    console.log(`[dev-db] Initialising new cluster in ${databaseDir}`);
    await pg.initialise();
  }

  await pg.start();

  try {
    await pg.createDatabase(databaseName);
    console.log(`[dev-db] Created database "${databaseName}"`);
  } catch {
    // Database already exists — keep existing data untouched.
  }

  console.log(
    `[dev-db] READY  DATABASE_URL=postgresql://${user}:${password}@localhost:${port}/${databaseName}`
  );

  let stopping = false;
  const shutdown = async () => {
    if (stopping) return;
    stopping = true;
    console.log("[dev-db] Stopping PostgreSQL...");
    await pg.stop();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  console.error("[dev-db] Failed to start embedded PostgreSQL:", err);
  process.exitCode = 1;
});

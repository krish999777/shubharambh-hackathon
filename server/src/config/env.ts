import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { z } from "zod";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load root workspace .env first, then server/.env if present
dotenv.config({ path: path.resolve(__dirname, "../../../.env") });
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const EnvSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  CORS_ORIGIN: z.string().default("http://localhost:5173"),
  DATABASE_URL: z
    .string()
    .min(1)
    .default("postgresql://krishshah@localhost:5432/myscheme_clone"),
  SCHEMES_CSV_PATH: z.string().default("./data/schemes.csv"),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().default("gemini-4-hydrogen"),
  GEMINI_EMBED_MODEL: z.string().default("gemini-embedding-001"),
  OPENROUTER_API_KEY: z.string().optional(),
  JEV_MODEL: z.string().default("~typesafe/jev-latest"),
});

export const env = EnvSchema.parse(process.env);

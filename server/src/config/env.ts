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
  DIGILOCKER_MODE: z.enum(["official", "simulator", "upload"]).default("simulator"),
  DIGILOCKER_CLIENT_ID: z.string().optional(),
  DIGILOCKER_CLIENT_SECRET: z.string().optional(),
  DIGILOCKER_REDIRECT_URI: z
    .string()
    .default("http://localhost:4000/api/digilocker/callback"),
  DIGILOCKER_AUTHORIZE_URL: z
    .string()
    .default("https://digilocker.meripehchaan.gov.in/public/oauth2/1/authorize"),
  DIGILOCKER_TOKEN_URL: z
    .string()
    .default("https://digilocker.meripehchaan.gov.in/public/oauth2/1/token"),
  DIGILOCKER_FILES_URL: z
    .string()
    .default("https://digilocker.meripehchaan.gov.in/public/oauth2/1/files/issued"),
  DIGILOCKER_EAADHAAR_URL: z
    .string()
    .default("https://digilocker.meripehchaan.gov.in/public/oauth2/3/xml/eaadhaar"),
});

export const env = EnvSchema.parse(process.env);

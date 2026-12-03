import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env.js";
import { pool } from "./db/pool.js";
import { attachOptionalUser } from "./middleware/auth.js";
import { authRouter } from "./routes/auth.js";
import { benefitStackRouter } from "./routes/benefitStack.js";
import { chatRouter } from "./routes/chat.js";
import { documentsRouter } from "./routes/documents.js";
import { eligibilityRouter } from "./routes/eligibility.js";
import { schemesRouter } from "./routes/schemes.js";
import { welfareRouter } from "./routes/welfare.js";

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(",").map((s) => s.trim()),
      credentials: false,
    })
  );
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/health", async (_req, res, next) => {
    try {
      const dbRes = await pool.query<{
        total: string;
        embedded: string;
        jev_enriched: string;
      }>(`
        SELECT
          COUNT(*)::text AS total,
          COUNT(*) FILTER (WHERE embedding IS NOT NULL)::text AS embedded,
          COUNT(*) FILTER (WHERE jev_tags IS NOT NULL)::text AS jev_enriched
        FROM schemes
      `);
      const row = dbRes.rows[0];
      res.json({
        status: "ok",
        database: "connected",
        schemeCount: Number.parseInt(row?.total ?? "0", 10),
        embeddedCount: Number.parseInt(row?.embedded ?? "0", 10),
        jevEnrichedCount: Number.parseInt(row?.jev_enriched ?? "0", 10),
        features: {
          geminiModel: env.GEMINI_MODEL,
          geminiConfigured: Boolean(env.GEMINI_API_KEY),
          jevModel: env.JEV_MODEL,
          openrouterJevConfigured: Boolean(env.OPENROUTER_API_KEY),
        },
      });
    } catch (err) {
      next(err);
    }
  });

  app.use("/api", attachOptionalUser);
  app.use("/api", authRouter);
  app.use("/api", documentsRouter);
  app.use("/api", schemesRouter);
  app.use("/api", eligibilityRouter);
  app.use("/api", chatRouter);
  app.use("/api", benefitStackRouter);
  app.use("/api", welfareRouter);

  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      console.error("Unhandled API error:", err);
      res.status(500).json({
        error: "Internal server error",
      });
    }
  );

  return app;
}

if (process.env.NODE_ENV !== "test") {
  const app = createApp();
  app.listen(env.PORT, () => {
    console.log(`myScheme API server listening on http://localhost:${env.PORT}`);
  });
}

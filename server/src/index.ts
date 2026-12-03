import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env.js";
import { pool } from "./db/pool.js";
import { eligibilityRouter } from "./routes/eligibility.js";
import { schemesRouter } from "./routes/schemes.js";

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
      const dbRes = await pool.query<{ total: string }>(
        `SELECT COUNT(*)::text AS total FROM schemes`
      );
      res.json({
        status: "ok",
        database: "connected",
        schemeCount: Number.parseInt(dbRes.rows[0]?.total ?? "0", 10),
      });
    } catch (err) {
      next(err);
    }
  });

  app.use("/api", schemesRouter);
  app.use("/api", eligibilityRouter);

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

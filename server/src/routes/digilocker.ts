import { Router } from "express";
import multer from "multer";
import { z } from "zod";
import { env } from "../config/env.js";
import {
  createOfficialOAuthRedirect,
  getDigiLockerStatus,
  handleOfficialOAuthCallback,
  listSimulatorPersonas,
  simulateDigiLockerConsent,
} from "../services/digilockerService.js";
import { parseUploadedDigiLockerFiles } from "../services/docParserService.js";

export const digilockerRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 8 * 1024 * 1024, // 8 MB max per file
    files: 5,
  },
});

digilockerRouter.get("/digilocker/status", (_req, res) => {
  res.json({
    ...getDigiLockerStatus(),
    simulatorPersonas: listSimulatorPersonas(),
  });
});

digilockerRouter.get("/digilocker/authorize", async (_req, res, next) => {
  try {
    const result = await createOfficialOAuthRedirect();
    if (!result.configured || !result.authorizeRedirectUrl) {
      res.status(503).json({
        configured: false,
        error: result.errorReason,
      });
      return;
    }
    res.json({
      configured: true,
      authorizeRedirectUrl: result.authorizeRedirectUrl,
    });
  } catch (err) {
    next(err);
  }
});

digilockerRouter.get("/digilocker/callback", async (req, res) => {
  const code = typeof req.query.code === "string" ? req.query.code : "";
  const state = typeof req.query.state === "string" ? req.query.state : "";
  const errDesc =
    typeof req.query.error_description === "string" ? req.query.error_description : "";

  const frontendBase = env.CORS_ORIGIN.split(",")[0].trim();

  if (errDesc || !code || !state) {
    const redirectErr = `${frontendBase}/digilocker?error=${encodeURIComponent(
      errDesc || "DigiLocker authorization cancelled or missing code/state"
    )}`;
    res.redirect(redirectErr);
    return;
  }

  try {
    const extracted = await handleOfficialOAuthCallback(code, state);
    const payload = Buffer.from(JSON.stringify(extracted), "utf-8").toString("base64url");
    res.redirect(`${frontendBase}/digilocker?result=${encodeURIComponent(payload)}`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "DigiLocker callback failed";
    res.redirect(`${frontendBase}/digilocker?error=${encodeURIComponent(msg)}`);
  }
});

digilockerRouter.post(
  "/digilocker/parse-upload",
  upload.array("documents", 5),
  async (req, res, next) => {
    try {
      const files = (req.files as Express.Multer.File[] | undefined) ?? [];
      if (files.length === 0) {
        res.status(400).json({ error: "Please upload at least one PDF or XML file." });
        return;
      }

      const result = await parseUploadedDigiLockerFiles(
        files.map((f) => ({
          originalname: f.originalname,
          mimetype: f.mimetype,
          buffer: f.buffer,
        }))
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
);

digilockerRouter.post("/digilocker/simulate", (req, res) => {
  const schema = z.object({
    personaId: z.string().default("student_sc_mh"),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid persona selection" });
    return;
  }
  const result = simulateDigiLockerConsent(parsed.data.personaId);
  res.json(result);
});

import { Router } from "express";
import { z } from "zod";
import { getFacets, getSchemeBySlug, listSchemes } from "../services/schemeService.js";
import {
  getOrTranslateSchemeDetail,
  isTranslatableLanguage,
  normalizeLanguage,
  translateSchemeSummariesBatch,
} from "../services/translationService.js";
import { SchemeListQuerySchema, SupportedLanguageSchema } from "../types/scheme.js";

export const schemesRouter = Router();

const BatchTranslateSchema = z.object({
  slugs: z.array(z.string().trim().min(1)).min(1).max(12),
  lang: z.enum(["hi", "mr"]),
});

schemesRouter.get("/facets", async (_req, res, next) => {
  try {
    const facets = await getFacets();
    res.json(facets);
  } catch (err) {
    next(err);
  }
});

schemesRouter.get("/schemes", async (req, res, next) => {
  try {
    const parsed = SchemeListQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({
        error: "Invalid query parameters",
        details: parsed.error.flatten(),
      });
      return;
    }

    const data = await listSchemes(parsed.data, req.user?.id ?? null);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

schemesRouter.post("/schemes/translate-batch", async (req, res, next) => {
  try {
    const parsed = BatchTranslateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid translation batch request" });
      return;
    }

    const translations = await translateSchemeSummariesBatch(
      parsed.data.slugs,
      parsed.data.lang
    );
    res.json({ translations });
  } catch (err) {
    next(err);
  }
});

schemesRouter.get("/schemes/:slug/translate", async (req, res, next) => {
  try {
    const langParsed = SupportedLanguageSchema.safeParse(req.query.lang);
    const lang = langParsed.success ? langParsed.data : "en";
    if (!isTranslatableLanguage(lang)) {
      res.status(400).json({ error: "Supported translation languages are hi or mr" });
      return;
    }

    const translated = await getOrTranslateSchemeDetail(req.params.slug, lang);
    if (!translated) {
      res.status(404).json({ error: "Scheme not found or translation unavailable" });
      return;
    }
    res.json(translated);
  } catch (err) {
    next(err);
  }
});

schemesRouter.get("/schemes/:slug", async (req, res, next) => {
  try {
    const { slug } = req.params;
    const lang = normalizeLanguage(req.query.lang);
    const scheme = await getSchemeBySlug(slug, req.user?.id ?? null, lang);
    if (!scheme) {
      res.status(404).json({ error: "Scheme not found" });
      return;
    }
    res.json(scheme);
  } catch (err) {
    next(err);
  }
});

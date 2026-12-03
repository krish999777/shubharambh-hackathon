import { Router } from "express";
import { getFacets, getSchemeBySlug, listSchemes } from "../services/schemeService.js";
import { SchemeListQuerySchema } from "../types/scheme.js";

export const schemesRouter = Router();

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

schemesRouter.get("/schemes/:slug", async (req, res, next) => {
  try {
    const { slug } = req.params;
    const scheme = await getSchemeBySlug(slug, req.user?.id ?? null);
    if (!scheme) {
      res.status(404).json({ error: "Scheme not found" });
      return;
    }
    res.json(scheme);
  } catch (err) {
    next(err);
  }
});

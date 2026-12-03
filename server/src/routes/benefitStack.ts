import { Router } from "express";
import { z } from "zod";
import { pool } from "../db/pool.js";
import { CURATED_BENEFIT_CATALOGUE } from "../data/benefitCatalogue.js";
import { SYNTHETIC_BENEFIT_CATALOGUE } from "../data/syntheticBenefitFixtures.js";
import {
  BenefitStackInputError,
  BenefitStackResult,
  computeBenefitStack,
  HORIZON_OPTIONS,
  SchemeBenefitView,
} from "../services/benefitStackService.js";
import { validateCatalogue } from "../services/catalogueIntegrity.js";
import { CitizenProfileSchema } from "../types/profile.js";
import type { BenefitCatalogue } from "../types/benefit.js";

// Fail fast if curated data or fixtures lose their evidence / separation guarantees.
for (const catalogue of [CURATED_BENEFIT_CATALOGUE, SYNTHETIC_BENEFIT_CATALOGUE]) {
  const problems = validateCatalogue(catalogue);
  if (problems.length > 0) {
    throw new Error(`BenefitStack ${catalogue.dataset} catalogue failed integrity checks:\n${problems.join("\n")}`);
  }
}

export const benefitStackRouter = Router();

const HorizonSchema = z
  .union([z.literal(HORIZON_OPTIONS[0]), z.literal(HORIZON_OPTIONS[1]), z.literal(HORIZON_OPTIONS[2])])
  .default(12);

const SelectedIdsSchema = z.array(z.string().trim().min(1).max(80)).max(50).optional();

const EvaluateBodySchema = z
  .object({
    profile: CitizenProfileSchema.default({}),
    horizonMonths: HorizonSchema,
    selectedIds: SelectedIdsSchema,
  })
  .strict();

const DemoBodySchema = z
  .object({
    horizonMonths: HorizonSchema,
    selectedIds: SelectedIdsSchema,
  })
  .strict();

function allViews(result: BenefitStackResult): SchemeBenefitView[] {
  return [
    ...result.candidates,
    ...result.conditionalOpportunities.map((x) => x.scheme),
    ...result.requiresVerification.map((x) => x.scheme),
    ...result.needsInformation.map((x) => x.scheme),
    ...result.nonCash.map((x) => x.scheme),
    ...result.notEligible.map((x) => x.scheme),
  ];
}

/** Mark which curated schemes also exist in the scheme directory table. */
async function linkDirectory(result: BenefitStackResult): Promise<BenefitStackResult> {
  const views = allViews(result);
  const slugs = Array.from(new Set(views.map((v) => v.myschemeSlug).filter((s): s is string => Boolean(s))));
  if (slugs.length === 0) return result;
  try {
    const res = await pool.query<{ slug: string }>(`SELECT slug FROM schemes WHERE slug = ANY($1::text[])`, [slugs]);
    const present = new Set(res.rows.map((r) => r.slug));
    for (const v of views) v.inDirectory = v.myschemeSlug !== null && present.has(v.myschemeSlug);
  } catch (err) {
    console.error("BenefitStack directory linkage failed:", err);
    result.coverage.notes.push("Scheme directory links are temporarily unavailable (database not reachable).");
  }
  return result;
}

function catalogueSummary(catalogue: BenefitCatalogue) {
  return {
    dataset: catalogue.dataset,
    version: catalogue.version,
    description: catalogue.description,
    entries: catalogue.entries.map((e) => ({
      id: e.id,
      name: e.name,
      shortName: e.shortName,
      ministry: e.ministry,
      kind: e.benefit.kind,
      amount: e.benefit.amount,
      frequency: e.benefit.frequency,
      certainty: e.benefit.certainty,
      verification: e.benefit.verification,
      officialUrl: e.officialUrl,
      lastVerifiedOn: e.lastVerifiedOn,
      evidence: e.benefit.evidence,
    })),
    rules: catalogue.rules,
  };
}

benefitStackRouter.get("/benefitstack/catalogue", (_req, res) => {
  res.json(catalogueSummary(CURATED_BENEFIT_CATALOGUE));
});

benefitStackRouter.post("/benefitstack/evaluate", async (req, res, next) => {
  try {
    const parsed = EvaluateBodySchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid BenefitStack request", details: parsed.error.flatten() });
      return;
    }
    const result = computeBenefitStack(CURATED_BENEFIT_CATALOGUE, parsed.data);
    res.json(await linkDirectory(result));
  } catch (err) {
    if (err instanceof BenefitStackInputError) {
      res.status(400).json({ error: err.message });
      return;
    }
    next(err);
  }
});

/** Clearly separated synthetic demonstration of the optimiser (mandated A/B/C/D fixture). */
benefitStackRouter.post("/benefitstack/demo", (req, res, next) => {
  try {
    const parsed = DemoBodySchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid BenefitStack demo request", details: parsed.error.flatten() });
      return;
    }
    res.json(computeBenefitStack(SYNTHETIC_BENEFIT_CATALOGUE, { profile: {}, ...parsed.data }));
  } catch (err) {
    if (err instanceof BenefitStackInputError) {
      res.status(400).json({ error: err.message });
      return;
    }
    next(err);
  }
});

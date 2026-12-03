import { Router } from "express";
import { z } from "zod";
import { CURATED_BENEFIT_CATALOGUE } from "../data/benefitCatalogue.js";
import { nextQuestions } from "../services/adaptiveQuestionEngine.js";
import { applyHypothesis, compareProfiles } from "../services/digitalTwinService.js";
import { BenefitStackInputError, HORIZON_OPTIONS } from "../services/benefitStackService.js";
import { CitizenProfileSchema } from "../types/profile.js";

export const welfareRouter = Router();

const HorizonSchema = z
  .union([z.literal(HORIZON_OPTIONS[0]), z.literal(HORIZON_OPTIONS[1]), z.literal(HORIZON_OPTIONS[2])])
  .default(12);

/** Hypothetical changes: a value sets the fact, `null` clears it (unknown). Validated against the shared contract. */
const ChangesSchema = z.record(z.unknown()).refine((c) => Object.keys(c).length <= 25, "Too many changes");

const TwinBodySchema = z
  .object({
    profile: CitizenProfileSchema.default({}),
    changes: ChangesSchema,
    horizonMonths: HorizonSchema,
  })
  .strict();

const NextQuestionBodySchema = z
  .object({
    profile: CitizenProfileSchema.default({}),
    skip: z.array(z.string().max(60)).max(40).optional(),
  })
  .strict();

welfareRouter.post("/welfare/twin", (req, res, next) => {
  try {
    const parsed = TwinBodySchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid Digital Twin request", details: parsed.error.flatten() });
      return;
    }
    const { profile, changes, horizonMonths } = parsed.data;
    const hypothetical = applyHypothesis(profile, changes);
    // Validate the resulting hypothetical profile with the same contract (rejects unknown keys / bad values).
    const check = CitizenProfileSchema.safeParse(hypothetical);
    if (!check.success) {
      res.status(400).json({ error: "Invalid hypothetical changes", details: check.error.flatten() });
      return;
    }
    res.json(compareProfiles(CURATED_BENEFIT_CATALOGUE, profile, check.data, horizonMonths));
  } catch (err) {
    if (err instanceof BenefitStackInputError) {
      res.status(400).json({ error: err.message });
      return;
    }
    next(err);
  }
});

welfareRouter.post("/welfare/next-question", (req, res, next) => {
  try {
    const parsed = NextQuestionBodySchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid questionnaire request", details: parsed.error.flatten() });
      return;
    }
    const schemes = CURATED_BENEFIT_CATALOGUE.entries.map((e) => ({
      id: e.id,
      name: e.name,
      criteria: e.eligibility,
      weight: e.benefit.amount ? e.benefit.amount.min : 1,
    }));
    const skip = (parsed.data.skip ?? []).filter((k): k is keyof typeof parsed.data.profile =>
      Object.prototype.hasOwnProperty.call(CitizenProfileSchema.shape, k)
    );
    res.json(nextQuestions(parsed.data.profile, schemes, { skip }));
  } catch (err) {
    next(err);
  }
});

import { Router } from "express";
import { matchEligibility } from "../services/eligibilityService.js";
import { EligibilityInputSchema } from "../types/scheme.js";

export const eligibilityRouter = Router();

eligibilityRouter.post("/eligibility/match", async (req, res, next) => {
  try {
    const parsed = EligibilityInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "Invalid eligibility form inputs",
        details: parsed.error.flatten(),
      });
      return;
    }

    const result = await matchEligibility(parsed.data);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

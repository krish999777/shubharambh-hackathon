import { Router } from "express";
import { saveUserProfile } from "../services/authService.js";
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

    const userId = req.user?.id ?? null;
    if (userId) {
      // Persist latest profile for logged-in citizens without failing match on write
      saveUserProfile(userId, parsed.data).catch((e) =>
        console.warn("Failed to save user profile:", e)
      );
    }

    const result = await matchEligibility(parsed.data, userId);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

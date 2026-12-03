import { Router } from "express";
import { z } from "zod";
import { runCitizenChat } from "../services/chatService.js";
import { SupportedLanguageSchema } from "../types/scheme.js";

export const chatRouter = Router();

const ChatRequestSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(3000),
      })
    )
    .min(1)
    .max(24),
  language: SupportedLanguageSchema.default("en"),
  profile: z
    .object({
      age: z.number().int().min(0).max(120).optional(),
      gender: z.enum(["male", "female", "transgender"]).optional(),
      state: z.string().max(100).optional(),
      includeCentral: z.boolean().optional(),
      residence: z.enum(["rural", "urban"]).optional(),
      caste: z.enum(["General", "OBC", "SC", "ST"]).optional(),
      disability: z.boolean().optional(),
      bpl: z.boolean().optional(),
      isStudent: z.boolean().optional(),
      occupation: z.string().max(80).optional(),
      annualIncome: z.number().min(0).max(100_000_000).optional(),
    })
    .default({}),
});

// Simple sliding-window rate limiter per IP for zero-login chat protection
const rateWindow = new Map<string, number[]>();
const MAX_REQ_PER_MIN = 25;

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (rateWindow.get(ip) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= MAX_REQ_PER_MIN) {
    rateWindow.set(ip, recent);
    return true;
  }
  recent.push(now);
  rateWindow.set(ip, recent);
  return false;
}

chatRouter.post("/chat", async (req, res, next) => {
  try {
    const ip = req.ip || "unknown";
    if (isRateLimited(ip)) {
      res.status(429).json({
        error: "Too many chat requests. Please wait a minute and try again.",
      });
      return;
    }

    const parsed = ChatRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "Invalid chat request payload",
        details: parsed.error.flatten(),
      });
      return;
    }

    const result = await runCitizenChat({
      ...parsed.data,
      userId: req.user?.id ?? null,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import {
  AuthError,
  getSavedUserProfile,
  loginUser,
  registerUser,
  revokeSession,
  saveUserProfile,
} from "../services/authService.js";
import { getUserDocuments } from "../services/documentService.js";

export const authRouter = Router();

const RegisterSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters").max(128),
  fullName: z.string().trim().max(120).optional(),
});

const LoginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
  password: z.string().min(1, "Password is required").max(128),
});

authRouter.post("/auth/register", async (req, res, next) => {
  try {
    const parsed = RegisterSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? "Invalid registration details",
      });
      return;
    }

    const { user, token } = await registerUser(parsed.data);
    res.status(201).json({
      token,
      user,
      documents: [],
      savedProfile: null,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    next(err);
  }
});

authRouter.post("/auth/login", async (req, res, next) => {
  try {
    const parsed = LoginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? "Invalid login details",
      });
      return;
    }

    const { user, token } = await loginUser(parsed.data);
    const [documents, savedProfile] = await Promise.all([
      getUserDocuments(user.id),
      getSavedUserProfile(user.id),
    ]);

    res.json({
      token,
      user,
      documents,
      savedProfile,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    next(err);
  }
});

authRouter.post("/auth/logout", async (req, res, next) => {
  try {
    if (req.sessionToken) {
      await revokeSession(req.sessionToken);
    }
    res.json({ status: "logged_out" });
  } catch (err) {
    next(err);
  }
});

authRouter.get("/auth/me", requireAuth, async (req, res, next) => {
  try {
    const user = req.user!;
    const [documents, savedProfile] = await Promise.all([
      getUserDocuments(user.id),
      getSavedUserProfile(user.id),
    ]);
    res.json({
      user,
      documents,
      savedProfile,
    });
  } catch (err) {
    next(err);
  }
});

authRouter.put("/auth/profile", requireAuth, async (req, res, next) => {
  try {
    const body = req.body as Record<string, unknown>;
    await saveUserProfile(req.user!.id, body);
    res.json({ status: "saved", profile: body });
  } catch (err) {
    next(err);
  }
});

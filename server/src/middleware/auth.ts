import { NextFunction, Request, Response } from "express";
import { AuthUser, getUserBySessionToken } from "../services/authService.js";

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser | null;
      sessionToken?: string | null;
    }
  }
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header) return null;
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

export async function attachOptionalUser(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      req.user = null;
      req.sessionToken = null;
      next();
      return;
    }

    const user = await getUserBySessionToken(token);
    req.user = user;
    req.sessionToken = user ? token : null;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: "Authentication required. Please log in." });
    return;
  }
  next();
}

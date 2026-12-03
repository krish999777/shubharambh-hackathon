import crypto from "node:crypto";
import { promisify } from "node:util";
import { pool } from "../db/pool.js";

const scryptAsync = promisify(crypto.scrypt);

export interface AuthUser {
  id: number;
  email: string;
  fullName: string;
  createdAt: string;
}

async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${salt}:${derived.toString("hex")}`;
}

async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const [salt, keyHex] = storedHash.split(":");
  if (!salt || !keyHex) return false;
  const expected = Buffer.from(keyHex, "hex");
  const derived = (await scryptAsync(password, salt, 64)) as Buffer;
  if (expected.length !== derived.length) return false;
  return crypto.timingSafeEqual(expected, derived);
}

export async function createSession(userId: number): Promise<string> {
  const token = crypto.randomBytes(32).toString("hex");
  await pool.query(
    `DELETE FROM user_sessions WHERE user_id = $1 AND expires_at < NOW()`,
    [userId]
  );
  await pool.query(
    `INSERT INTO user_sessions (token, user_id) VALUES ($1, $2)`,
    [token, userId]
  );
  return token;
}

export async function registerUser(params: {
  email: string;
  password: string;
  fullName?: string;
}): Promise<{ user: AuthUser; token: string }> {
  const email = params.email.trim().toLowerCase();
  const fullName = (params.fullName ?? "").trim();

  const existing = await pool.query<{ id: number }>(
    `SELECT id FROM users WHERE email = $1 LIMIT 1`,
    [email]
  );
  if (existing.rows.length > 0) {
    throw new AuthError("An account with this email already exists.", 409);
  }

  const passwordHash = await hashPassword(params.password);
  const res = await pool.query<{
    id: number;
    email: string;
    full_name: string;
    created_at: string;
  }>(
    `INSERT INTO users (email, full_name, password_hash)
     VALUES ($1, $2, $3)
     RETURNING id, email, full_name, created_at`,
    [email, fullName, passwordHash]
  );

  const row = res.rows[0];
  const token = await createSession(row.id);

  return {
    token,
    user: {
      id: row.id,
      email: row.email,
      fullName: row.full_name,
      createdAt: row.created_at,
    },
  };
}

export async function loginUser(params: {
  email: string;
  password: string;
}): Promise<{ user: AuthUser; token: string }> {
  const email = params.email.trim().toLowerCase();
  const res = await pool.query<{
    id: number;
    email: string;
    full_name: string;
    password_hash: string;
    created_at: string;
  }>(
    `SELECT id, email, full_name, password_hash, created_at
     FROM users
     WHERE email = $1
     LIMIT 1`,
    [email]
  );

  const row = res.rows[0];
  if (!row || !(await verifyPassword(params.password, row.password_hash))) {
    throw new AuthError("Invalid email or password.", 401);
  }

  const token = await createSession(row.id);
  return {
    token,
    user: {
      id: row.id,
      email: row.email,
      fullName: row.full_name,
      createdAt: row.created_at,
    },
  };
}

export async function getUserBySessionToken(token: string): Promise<AuthUser | null> {
  if (!token) return null;
  const res = await pool.query<{
    id: number;
    email: string;
    full_name: string;
    created_at: string;
  }>(
    `SELECT u.id, u.email, u.full_name, u.created_at
     FROM user_sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token = $1 AND s.expires_at > NOW()
     LIMIT 1`,
    [token]
  );

  const row = res.rows[0];
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    createdAt: row.created_at,
  };
}

export async function revokeSession(token: string): Promise<void> {
  await pool.query(`DELETE FROM user_sessions WHERE token = $1`, [token]);
}

export async function getSavedUserProfile(
  userId: number
): Promise<Record<string, unknown> | null> {
  const res = await pool.query<{ profile_json: Record<string, unknown> }>(
    `SELECT profile_json FROM user_profiles WHERE user_id = $1 LIMIT 1`,
    [userId]
  );
  return res.rows[0]?.profile_json ?? null;
}

export async function saveUserProfile(
  userId: number,
  profile: Record<string, unknown>
): Promise<void> {
  await pool.query(
    `INSERT INTO user_profiles (user_id, profile_json, updated_at)
     VALUES ($1, $2::jsonb, NOW())
     ON CONFLICT (user_id) DO UPDATE SET
       profile_json = EXCLUDED.profile_json,
       updated_at = NOW()`,
    [userId, JSON.stringify(profile)]
  );
}

export class AuthError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

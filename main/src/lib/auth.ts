import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { cookies } from "next/headers";
import { config } from "./config";
import { getSupabase } from "./supabase";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: string;
  created_at?: string;
  updated_at?: string;
}

export function newId(prefix = ""): string {
  const rand = crypto.randomBytes(8).toString("hex");
  return prefix ? `${prefix}_${rand}` : rand;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function signToken(user: { id: string; role: string; email: string }): string {
  return jwt.sign(
    { sub: user.id, role: user.role, email: user.email },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn as jwt.SignOptions["expiresIn"], algorithm: "HS256" },
  );
}

export function signHandoffToken(user: { id: string; role: string; email: string }): string {
  return jwt.sign(
    { sub: user.id, role: user.role, email: user.email, purpose: "interview_handoff" },
    config.jwtSecret,
    { expiresIn: "5m", algorithm: "HS256" },
  );
}

export function verifyToken(token: string): { sub: string; role?: string; email?: string } {
  return jwt.verify(token, config.jwtSecret, { algorithms: ["HS256"] }) as {
    sub: string;
    role?: string;
    email?: string;
  };
}

export function cookieOptions(maxAgeSec = 7 * 24 * 60 * 60) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: config.cookieSecure,
    path: "/",
    ...(config.cookieDomain ? { domain: config.cookieDomain } : {}),
    maxAge: maxAgeSec,
  };
}

export function safeUser<T extends Record<string, unknown>>(user: T | null) {
  if (!user) return null;
  const { password_hash: _pw, ...rest } = user as T & { password_hash?: string };
  return rest;
}

export async function getSessionUser(): Promise<AuthUser | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(config.cookieName)?.value;
    if (!token) return null;
    const payload = verifyToken(token);
    const { data: user } = await getSupabase()
      .from("users")
      .select("id, name, email, role, created_at, updated_at")
      .eq("id", payload.sub)
      .maybeSingle();
    return (user as AuthUser) || null;
  } catch {
    return null;
  }
}

export const ALLOWED_EMAIL_PROVIDERS = new Set([
  "gmail.com",
  "googlemail.com",
  "hotmail.com",
  "outlook.com",
  "live.com",
  "msn.com",
  "yahoo.com",
  "yahoo.co.in",
  "yahoo.co.uk",
  "ymail.com",
  "icloud.com",
  "me.com",
  "mac.com",
  "proton.me",
  "protonmail.com",
  "pm.me",
  "zoho.com",
  "zohomail.in",
  "aol.com",
  "gmx.com",
  "mail.com",
  "rediffmail.com",
  "fastmail.com",
]);

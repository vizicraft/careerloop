import "server-only";
import crypto from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export interface SessionPayload {
  sub: string;
  email?: string;
  role?: string;
  purpose?: string;
  exp?: number;
}

export interface WalletBalance {
  daily_free_credits: number;
  paid_credits: number;
  total_credits: number;
  last_daily_grant_date?: string | null;
}

export const SESSION_COOKIE_NAME = process.env.COOKIE_NAME || "cl_session";
export const MAIN_APP_URL = (
  process.env.MAIN_APP_URL || "https://www.careerloop.co.in"
).replace(/\/+$/, "");

let adminClient: SupabaseClient | null = null;

export function getSupabaseAdmin(): SupabaseClient | null {
  if (adminClient) return adminClient;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  adminClient = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return adminClient;
}

function base64UrlEncode(buf: Buffer): string {
  return buf
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

export function signSessionToken(payload: {
  sub: string;
  email?: string;
  role?: string;
}): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET is not configured");
  const now = Math.floor(Date.now() / 1000);
  const headerB64 = base64UrlEncode(
    Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" }), "utf8"),
  );
  const payloadB64 = base64UrlEncode(
    Buffer.from(
      JSON.stringify({
        sub: payload.sub,
        email: payload.email,
        role: payload.role ?? "user",
        iat: now,
        exp: now + 7 * 24 * 60 * 60,
      }),
      "utf8",
    ),
  );
  const sig = crypto
    .createHmac("sha256", secret)
    .update(`${headerB64}.${payloadB64}`)
    .digest();
  return `${headerB64}.${payloadB64}.${base64UrlEncode(sig)}`;
}

function base64UrlDecode(str: string): Buffer {
  const pad = str.length % 4 === 0 ? "" : "=".repeat(4 - (str.length % 4));
  return Buffer.from(str.replace(/-/g, "+").replace(/_/g, "/") + pad, "base64");
}

export function verifySessionToken(token: string): SessionPayload | null {
  const secret = process.env.JWT_SECRET;
  if (!secret || !token) return null;

  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;

  try {
    const header = JSON.parse(base64UrlDecode(headerB64).toString("utf8")) as {
      alg?: string;
    };
    if (header.alg !== "HS256") return null;

    const expectedSig = crypto
      .createHmac("sha256", secret)
      .update(`${headerB64}.${payloadB64}`)
      .digest();
    const actualSig = base64UrlDecode(sigB64);

    if (
      expectedSig.length !== actualSig.length ||
      !crypto.timingSafeEqual(expectedSig, actualSig)
    ) {
      return null;
    }

    const payload = JSON.parse(
      base64UrlDecode(payloadB64).toString("utf8"),
    ) as SessionPayload;
    if (!payload.sub) return null;
    if (payload.exp && Date.now() >= payload.exp * 1000) return null;
    return payload;
  } catch {
    return null;
  }
}

function parseCookieHeader(cookieHeader: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

export function getUserFromRequest(req: Request): SessionPayload | null {
  const authHeader = req.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    const parsed = verifySessionToken(authHeader.slice(7).trim());
    if (parsed) return parsed;
  }
  const cookies = parseCookieHeader(req.headers.get("cookie"));
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  if (!cookieToken) return null;
  return verifySessionToken(cookieToken);
}

export function requireAuthResponse(req: Request): Response | null {
  if (getUserFromRequest(req)) return null;
  return Response.json(
    {
      error: "Authentication required",
      code: "UNAUTHENTICATED",
      loginUrl: `${MAIN_APP_URL}/login.html?next=/interview.html`,
    },
    { status: 401 },
  );
}

export async function ensureWallet(userId: string): Promise<WalletBalance | null> {
  const sb = getSupabaseAdmin();
  if (!sb) return null;
  const { data, error } = await sb.rpc("ensure_daily_wallet", {
    p_user_id: userId,
  });
  if (error) throw new Error(error.message);
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) return null;
  return {
    daily_free_credits: row.daily_free_credits,
    paid_credits: row.paid_credits,
    total_credits: row.total_credits,
    last_daily_grant_date: row.last_daily_grant_date,
  };
}

export async function consumeInterviewCredit(
  userId: string,
  meta: Record<string, unknown>,
): Promise<{
  ok: boolean;
  bucket: string;
  daily_free_credits: number;
  paid_credits: number;
  total_credits: number;
}> {
  const sb = getSupabaseAdmin();
  if (!sb) {
    throw new Error("Supabase admin client is not configured");
  }
  const { data, error } = await sb.rpc("consume_interview_credit", {
    p_user_id: userId,
    p_meta: meta,
  });
  if (error) throw new Error(error.message);
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) {
    throw new Error("Empty response from consume_interview_credit");
  }
  return row as {
    ok: boolean;
    bucket: string;
    daily_free_credits: number;
    paid_credits: number;
    total_credits: number;
  };
}

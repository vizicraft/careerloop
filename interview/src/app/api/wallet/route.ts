import { NextResponse } from "next/server";
import {
  ensureWallet,
  getUserFromRequest,
  MAIN_APP_URL,
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifySessionToken,
} from "@/lib/server/wallet";

export async function GET(req: Request) {
  const user = getUserFromRequest(req);
  if (!user) {
    return NextResponse.json({
      authenticated: false,
      wallet: null,
      loginUrl: `${MAIN_APP_URL}/login.html`,
      rechargeUrl: `${MAIN_APP_URL}/account.html#wallet`,
    });
  }

  try {
    const wallet = await ensureWallet(user.sub);
    return NextResponse.json({
      authenticated: true,
      user: { id: user.sub, email: user.email ?? null },
      wallet,
      rechargeUrl: `${MAIN_APP_URL}/account.html#wallet`,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Wallet lookup failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// Exchange a short-lived handoff token from main app for an HttpOnly session cookie on interview.
export async function POST(req: Request) {
  let token = "";
  try {
    const body = (await req.json()) as { token?: string };
    token = String(body?.token ?? "");
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const payload = verifySessionToken(token);
  if (!payload) {
    return NextResponse.json({ error: "Invalid or expired token" }, { status: 401 });
  }

  // Mint a full 7-day session JWT (never store the 5-minute handoff JWT in the cookie).
  const sessionToken = signSessionToken({
    sub: payload.sub,
    email: payload.email,
    role: payload.role,
  });

  const cookieDomain = process.env.COOKIE_DOMAIN || undefined;
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE_NAME, sessionToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    ...(cookieDomain ? { domain: cookieDomain } : {}),
    maxAge: 7 * 24 * 60 * 60,
  });
  return res;
}

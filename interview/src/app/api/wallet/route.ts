import { NextResponse } from "next/server";
import {
  ensureWallet,
  getSupabaseAdmin,
  getUserFromRequest,
  MAIN_APP_URL,
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifySessionToken,
} from "@/lib/server/wallet";

let cachedFx = { rate: Number(process.env.USD_TO_INR_RATE || 85), fetchedAt: 0 };

async function getUsdToInrRate(): Promise<number> {
  const now = Date.now();
  if (cachedFx.fetchedAt && now - cachedFx.fetchedAt < 60 * 60 * 1000) {
    return cachedFx.rate;
  }
  try {
    const resp = await fetch("https://open.er-api.com/v6/latest/USD", {
      signal: AbortSignal.timeout(3000),
    });
    if (resp.ok) {
      const data = (await resp.json()) as { rates?: { INR?: number } };
      const live = Number(data?.rates?.INR);
      if (Number.isFinite(live) && live > 50 && live < 200) {
        cachedFx = { rate: Number(live.toFixed(2)), fetchedAt: now };
        return cachedFx.rate;
      }
    }
  } catch {
    /* fallback */
  }
  return cachedFx.rate;
}

export async function GET(req: Request) {
  const user = getUserFromRequest(req);
  if (!user) {
    return NextResponse.json({
      authenticated: false,
      wallet: null,
      loginUrl: `${MAIN_APP_URL}/login`,
      rechargeUrl: `${MAIN_APP_URL}/account#wallet`,
    });
  }

  try {
    const [wallet, usdToInrRate] = await Promise.all([
      ensureWallet(user.sub),
      getUsdToInrRate(),
    ]);
    const sb = getSupabaseAdmin();
    const [{ data: transactions }, { data: userRow }] = sb
      ? await Promise.all([
          sb
            .from("wallet_transactions")
            .select("id, type, amount, bucket, status, created_at")
            .eq("user_id", user.sub)
            .order("created_at", { ascending: false })
            .limit(8),
          sb
            .from("users")
            .select("profile_completed")
            .eq("id", user.sub)
            .maybeSingle(),
        ])
      : [{ data: [] }, { data: null }];

    return NextResponse.json({
      authenticated: true,
      profileCompleted: Boolean(userRow?.profile_completed),
      profileUrl: `${MAIN_APP_URL}/account`,
      user: { id: user.sub, email: user.email ?? null },
      wallet,
      usdToInrRate,
      transactions: transactions ?? [],
      rechargeUrl: `${MAIN_APP_URL}/account#wallet`,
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

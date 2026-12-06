import { NextResponse } from "next/server";
import {
  getSupabaseAdmin,
  getUserFromRequest,
  MAIN_APP_URL,
} from "@/lib/server/wallet";

export async function POST(req: Request) {
  const user = getUserFromRequest(req);
  if (!user) {
    return NextResponse.json(
      {
        error: "Authentication required",
        loginUrl: `${MAIN_APP_URL}/login.html?next=/interview.html`,
      },
      { status: 401 },
    );
  }

  let code = "";
  try {
    const body = (await req.json()) as { code?: string };
    code = String(body?.code ?? "").trim().toUpperCase();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (!code || code.length < 3 || code.length > 40) {
    return NextResponse.json({ error: "Please enter a valid redeem code." }, { status: 400 });
  }

  const sb = getSupabaseAdmin();
  if (!sb) {
    return NextResponse.json({ error: "Supabase is not configured" }, { status: 500 });
  }

  const { data, error } = await sb.rpc("redeem_wallet_code", {
    p_user_id: user.sub,
    p_code: code,
  });
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const row = (Array.isArray(data) ? data[0] : data) as
    | {
        ok: boolean;
        error?: string;
        credits_added: number;
        daily_free_credits: number;
        paid_credits: number;
        total_credits: number;
      }
    | undefined;

  if (!row?.ok) {
    return NextResponse.json(
      { error: row?.error || "Could not redeem code." },
      { status: 400 },
    );
  }

  return NextResponse.json({
    ok: true,
    creditsAdded: row.credits_added,
    wallet: {
      daily_free_credits: row.daily_free_credits,
      paid_credits: row.paid_credits,
      total_credits: row.total_credits,
    },
  });
}

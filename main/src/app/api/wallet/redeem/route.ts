import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getSupabase } from "@/lib/supabase";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as { code?: string };
    const code = String(body?.code || "").trim().toUpperCase();
    if (!code || code.length < 3 || code.length > 40) {
      return NextResponse.json({ error: "Please enter a valid redeem code." }, { status: 400 });
    }

    const sb = getSupabase();
    const { data, error } = await sb.rpc("redeem_wallet_code", {
      p_user_id: user.id,
      p_code: code,
    });
    if (error) throw new Error(error.message);

    const row = Array.isArray(data) ? data[0] : data;
    if (!row?.ok) {
      return NextResponse.json({ error: row?.error || "Could not redeem code." }, { status: 400 });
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
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Could not redeem code.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

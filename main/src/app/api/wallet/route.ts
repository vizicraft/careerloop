import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getUsdToInrRate } from "@/lib/fx";
import { getSupabase } from "@/lib/supabase";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  try {
    const sb = getSupabase();
    const { data: walletRows, error: wErr } = await sb.rpc("ensure_daily_wallet", {
      p_user_id: user.id,
    });
    if (wErr) throw new Error(wErr.message);

    const wallet = Array.isArray(walletRows) ? walletRows[0] : walletRows;
    const [{ data: transactions, error: tErr }, usdToInrRate] = await Promise.all([
      sb
        .from("wallet_transactions")
        .select("id, type, amount, bucket, status, provider, txnid, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(15),
      getUsdToInrRate(),
    ]);
    if (tErr) throw new Error(tErr.message);

    return NextResponse.json(
      {
        wallet: {
          daily_free_credits: wallet?.daily_free_credits ?? 10,
          paid_credits: wallet?.paid_credits ?? 0,
          total_credits: wallet?.total_credits ?? 10,
          last_daily_grant_date: wallet?.last_daily_grant_date ?? null,
        },
        creditPriceUsd: 1,
        dailyFreeUsd: 10,
        usdToInrRate,
        transactions: transactions || [],
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Internal server error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

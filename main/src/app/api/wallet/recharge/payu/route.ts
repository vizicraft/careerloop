import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getSessionUser, newId } from "@/lib/auth";
import { config } from "@/lib/config";
import { getUsdToInrRate } from "@/lib/fx";
import { getSupabase } from "@/lib/supabase";

function sha512Hex(input: string): string {
  return crypto.createHash("sha512").update(input, "utf8").digest("hex").toLowerCase();
}

function resolveBaseUrl(req: Request): string {
  if (config.appBaseUrl) return config.appBaseUrl;
  const proto = req.headers.get("x-forwarded-proto") || "https";
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || "localhost:3001";
  return `${proto}://${host}`;
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  if (!config.payuKey || !config.payuSalt) {
    return NextResponse.json(
      { error: "PayU payment gateway is not configured yet" },
      { status: 503 },
    );
  }

  try {
    const body = (await req.json()) as { credits?: number };
    const rawUsd = Number(body?.credits);
    if (!Number.isInteger(rawUsd) || rawUsd < 1 || rawUsd > 1000) {
      return NextResponse.json(
        { error: "Please enter a whole dollar amount between $1 and $1000." },
        { status: 400 },
      );
    }

    const usdToInr = await getUsdToInrRate();
    const txnid = newId("clw");
    const amount = (rawUsd * usdToInr).toFixed(2);
    const productinfo = `CareerLoop Wallet ($${rawUsd})`;
    const firstname = (user.name || "CareerLoop User").trim().slice(0, 60);
    const email = user.email;
    const udf1 = user.id;
    const udf2 = String(rawUsd);

    const sb = getSupabase();
    await sb.rpc("ensure_daily_wallet", { p_user_id: user.id });

    const { error: txErr } = await sb.from("wallet_transactions").insert({
      id: newId("wtx"),
      user_id: user.id,
      type: "recharge",
      amount: rawUsd,
      bucket: "paid",
      status: "pending",
      provider: "payu",
      txnid,
      meta: { amount_usd: rawUsd, amount_inr: Number(amount), usd_to_inr: usdToInr },
    });
    if (txErr) throw new Error(txErr.message);

    const hashInput = [
      config.payuKey,
      txnid,
      amount,
      productinfo,
      firstname,
      email,
      udf1,
      udf2,
      "", "", "", "", "", "", "", "",
      config.payuSalt,
    ].join("|");
    const hash = sha512Hex(hashInput);
    const callbackUrl = `${resolveBaseUrl(req)}/api/wallet/payu/callback`;

    return NextResponse.json({
      actionUrl: config.payuBaseUrl,
      fields: {
        key: config.payuKey,
        txnid,
        amount,
        productinfo,
        firstname,
        email,
        phone: "9999999999",
        surl: callbackUrl,
        furl: callbackUrl,
        udf1,
        udf2,
        hash,
      },
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Could not start PayU recharge.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

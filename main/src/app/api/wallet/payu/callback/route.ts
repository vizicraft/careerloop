import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { config } from "@/lib/config";
import { getSupabase } from "@/lib/supabase";

function sha512Hex(input: string): string {
  return crypto.createHash("sha512").update(input, "utf8").digest("hex").toLowerCase();
}

function timingSafeHexEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, "utf8"), Buffer.from(b, "utf8"));
}

export async function POST(req: Request) {
  try {
    if (!config.payuKey || !config.payuSalt) {
      return NextResponse.redirect(new URL("/account?wallet=not_configured", req.url), 303);
    }

    const form = await req.formData();
    const get = (k: string) => String(form.get(k) || "");
    const status = get("status").toLowerCase();
    const txnid = get("txnid");
    const amount = get("amount");
    const productinfo = get("productinfo");
    const firstname = get("firstname");
    const email = get("email");
    const udf1 = get("udf1");
    const udf2 = get("udf2");
    const receivedHash = get("hash").toLowerCase();
    const additionalCharges = get("additionalCharges");

    const baseReverse = [
      config.payuSalt,
      status,
      "", "", "", "", "", "", "", "",
      udf2,
      udf1,
      email,
      firstname,
      productinfo,
      amount,
      txnid,
      config.payuKey,
    ].join("|");
    const expectedHash = sha512Hex(
      additionalCharges ? `${additionalCharges}|${baseReverse}` : baseReverse,
    );

    if (!txnid || !timingSafeHexEqual(receivedHash, expectedHash)) {
      return NextResponse.redirect(new URL("/account?wallet=invalid_signature", req.url), 303);
    }

    const sb = getSupabase();
    const { data: txRow } = await sb
      .from("wallet_transactions")
      .select("user_id, amount")
      .eq("txnid", txnid)
      .maybeSingle();

    const userId = (txRow?.user_id as string) || udf1;
    const credits = Number(txRow?.amount || udf2 || 0);

    if (status === "success" && userId && Number.isInteger(credits) && credits >= 1) {
      await sb.rpc("complete_wallet_recharge", {
        p_txnid: txnid,
        p_user_id: userId,
        p_credits: credits,
        p_meta: {
          mihpayid: get("mihpayid") || null,
          amount,
          payu_status: status,
        },
      });
      return NextResponse.redirect(
        new URL(`/account?wallet=success&credits=${credits}`, req.url),
        303,
      );
    }

    if (txRow) {
      await sb
        .from("wallet_transactions")
        .update({
          status: "failed",
          meta: {
            mihpayid: get("mihpayid") || null,
            payu_status: status,
            error: get("error_Message") || null,
          },
        })
        .eq("txnid", txnid);
    }
    return NextResponse.redirect(new URL("/account?wallet=failed", req.url), 303);
  } catch {
    return NextResponse.redirect(new URL("/account?wallet=error", req.url), 303);
  }
}

import { NextResponse } from "next/server";
import {
  consumeInterviewCredit,
  getUserFromRequest,
  MAIN_APP_URL,
} from "@/lib/server/wallet";

export async function POST(req: Request) {
  const user = getUserFromRequest(req);
  if (!user) {
    return NextResponse.json(
      {
        error: "Please sign in to CareerLoop to start an interview (1 credit per interview).",
        code: "UNAUTHENTICATED",
        loginUrl: `${MAIN_APP_URL}/login.html`,
      },
      { status: 401 },
    );
  }

  let meta: Record<string, unknown> = {};
  try {
    meta = (await req.json()) as Record<string, unknown>;
  } catch {
    /* optional metadata */
  }

  try {
    const result = await consumeInterviewCredit(user.sub, meta);
    if (!result.ok) {
      return NextResponse.json(
        {
          error: "You have 0 credits remaining. Recharge your wallet ($1 = 1 credit) to start another interview.",
          code: "INSUFFICIENT_CREDITS",
          wallet: result,
          rechargeUrl: `${MAIN_APP_URL}/account.html#wallet`,
        },
        { status: 402 },
      );
    }

    return NextResponse.json({
      ok: true,
      wallet: {
        daily_free_credits: result.daily_free_credits,
        paid_credits: result.paid_credits,
        total_credits: result.total_credits,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not deduct interview credit";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

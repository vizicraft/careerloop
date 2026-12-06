import { NextResponse } from "next/server";
import { getSessionUser, signHandoffToken } from "@/lib/auth";
import { config } from "@/lib/config";
import { getSupabase } from "@/lib/supabase";

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.redirect(new URL("/login?next=/interview", req.url), 302);
  }

  const { data } = await getSupabase()
    .from("users")
    .select("profile_completed")
    .eq("id", user.id)
    .maybeSingle();

  if (!data?.profile_completed) {
    return NextResponse.redirect(new URL("/account?complete_profile=1", req.url), 302);
  }

  const token = signHandoffToken(user);
  return NextResponse.redirect(`${config.interviewUrl}/?token=${encodeURIComponent(token)}`, 302);
}

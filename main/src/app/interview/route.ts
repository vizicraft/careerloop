import { NextResponse } from "next/server";
import { getSessionUser, signHandoffToken } from "@/lib/auth";
import { config } from "@/lib/config";

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (user) {
    const token = signHandoffToken(user);
    return NextResponse.redirect(`${config.interviewUrl}/?token=${encodeURIComponent(token)}`, 302);
  }
  const url = new URL("/login?next=/interview", req.url);
  return NextResponse.redirect(url, 302);
}

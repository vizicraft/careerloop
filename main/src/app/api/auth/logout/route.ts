import { NextResponse } from "next/server";
import { cookieOptions } from "@/lib/auth";
import { config } from "@/lib/config";

export async function POST() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(config.cookieName, "", cookieOptions(0));
  return res;
}

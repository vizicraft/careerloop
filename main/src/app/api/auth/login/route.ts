import { NextResponse } from "next/server";
import {
  cookieOptions,
  safeUser,
  signToken,
  verifyPassword,
} from "@/lib/auth";
import { config } from "@/lib/config";
import { getSupabase } from "@/lib/supabase";
import { parse, schemas, ValidationError } from "@/lib/validate";

const DUMMY_HASH = "$2a$12$SY.Mdb1y3ZbPDuz5ZOEVk.FW5UcXhqlfv33sjJVe9zS8KltLiExDe";

export async function POST(req: Request) {
  try {
    const raw = await req.json();
    const body = parse(schemas.login, raw);
    const { data: user } = await getSupabase()
      .from("users")
      .select("*")
      .eq("email", body.email)
      .maybeSingle();

    const hash = (user?.password_hash as string) || DUMMY_HASH;
    const ok = await verifyPassword(body.password, hash);
    if (!user || !ok) {
      return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
    }

    const token = signToken(user);
    const res = NextResponse.json({ user: safeUser(user) });
    res.cookies.set(config.cookieName, token, cookieOptions());
    return res;
  } catch (err) {
    if (err instanceof ValidationError) {
      return NextResponse.json({ error: err.message, issues: err.issues }, { status: 400 });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import {
  ALLOWED_EMAIL_PROVIDERS,
  cookieOptions,
  hashPassword,
  newId,
  safeUser,
  signToken,
} from "@/lib/auth";
import { config } from "@/lib/config";
import { getSupabase } from "@/lib/supabase";
import { parse, schemas, ValidationError } from "@/lib/validate";

export async function POST(req: Request) {
  try {
    const raw = await req.json();
    const body = parse(schemas.register, raw);
    const domain = body.email.split("@")[1]?.toLowerCase() || "";
    if (!ALLOWED_EMAIL_PROVIDERS.has(domain)) {
      return NextResponse.json(
        {
          error:
            "This mail provider is not allowed. Please use a common email provider like Gmail, Hotmail, Outlook, Yahoo, or iCloud.",
        },
        { status: 400 },
      );
    }

    const sb = getSupabase();
    const { data: existing } = await sb
      .from("users")
      .select("id")
      .eq("email", body.email)
      .maybeSingle();
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists" },
        { status: 409 },
      );
    }

    const id = newId("usr");
    const passwordHash = await hashPassword(body.password);
    const { data: user, error } = await sb
      .from("users")
      .insert({
        id,
        name: body.name,
        email: body.email,
        password_hash: passwordHash,
        role: "user",
      })
      .select("id, name, email, role, created_at, updated_at")
      .single();

    if (error || !user) {
      throw new Error(error?.message || "Could not create user");
    }

    const token = signToken(user);
    const res = NextResponse.json({ user: safeUser(user) }, { status: 201 });
    res.cookies.set(config.cookieName, token, cookieOptions());
    return res;
  } catch (err) {
    if (err instanceof ValidationError) {
      return NextResponse.json({ error: err.message, issues: err.issues }, { status: 400 });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

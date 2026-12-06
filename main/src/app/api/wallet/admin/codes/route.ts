import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getSupabase } from "@/lib/supabase";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  if (user.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { data, error } = await getSupabase()
    .from("redeem_codes")
    .select("code, credits, max_uses, uses_count, expires_at, is_active, created_at")
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ codes: data || [] });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  if (user.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  try {
    const body = (await req.json()) as {
      credits?: number;
      maxUses?: number;
      code?: string;
      expiresAt?: string;
    };
    const credits = Number(body?.credits);
    const maxUses = Number(body?.maxUses ?? 1);
    const customCode = String(body?.code || "")
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, "");
    const expiresAt = body?.expiresAt ? String(body.expiresAt) : null;

    if (!Number.isInteger(credits) || credits < 1 || credits > 10000) {
      return NextResponse.json({ error: "Credits must be between 1 and 10000." }, { status: 400 });
    }
    if (!Number.isInteger(maxUses) || maxUses < 1 || maxUses > 100000) {
      return NextResponse.json({ error: "maxUses must be between 1 and 100000." }, { status: 400 });
    }

    const code =
      customCode && customCode.length >= 4
        ? customCode.slice(0, 40)
        : `CL-${crypto.randomBytes(3).toString("hex").toUpperCase()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;

    const { data, error } = await getSupabase()
      .from("redeem_codes")
      .insert({
        code,
        credits,
        max_uses: maxUses,
        expires_at: expiresAt,
        created_by: user.id,
      })
      .select("code, credits, max_uses, uses_count, expires_at, is_active, created_at")
      .single();
    if (error) {
      if (error.code === "23505") {
        return NextResponse.json({ error: "That code already exists." }, { status: 409 });
      }
      throw new Error(error.message);
    }

    return NextResponse.json({ code: data }, { status: 201 });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Could not create code.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

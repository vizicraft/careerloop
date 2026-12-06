import { NextResponse } from "next/server";
import { newId } from "@/lib/auth";
import { getSupabase } from "@/lib/supabase";
import { parse, schemas, ValidationError } from "@/lib/validate";

export async function POST(req: Request) {
  try {
    const raw = await req.json();
    const body = parse(schemas.contact, raw);
    const { error } = await getSupabase().from("contact_messages").insert({
      id: newId("msg"),
      name: body.name,
      email: body.email,
      message: body.message,
    });
    if (error) throw new Error(error.message);
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (err) {
    if (err instanceof ValidationError) {
      return NextResponse.json({ error: err.message, issues: err.issues }, { status: 400 });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

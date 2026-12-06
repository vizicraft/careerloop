import { NextResponse } from "next/server";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase";

export async function GET() {
  let db = false;
  if (isSupabaseConfigured()) {
    try {
      const { error } = await getSupabase().from("users").select("id").limit(1);
      db = !error;
    } catch {
      db = false;
    }
  }
  return NextResponse.json({
    ok: true,
    service: "careerloop",
    db,
    time: new Date().toISOString(),
  });
}

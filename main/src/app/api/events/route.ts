import { NextResponse } from "next/server";
import { getSessionUser, newId } from "@/lib/auth";
import { getSupabase } from "@/lib/supabase";
import { parse, schemas, ValidationError } from "@/lib/validate";

function mapEvent(row: Record<string, unknown> | null) {
  if (!row) return null;
  let tags: string[] = [];
  try {
    tags = Array.isArray(row.tags) ? row.tags : JSON.parse(String(row.tags || "[]"));
  } catch {
    tags = [];
  }
  return { ...row, tags, is_active: Boolean(row.is_active) };
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const qRaw = (searchParams.get("q") || "").trim();
    const limit = Math.min(Math.max(Number(searchParams.get("limit")) || 20, 1), 100);
    const offset = Math.max(Number(searchParams.get("offset")) || 0, 0);

    let query = getSupabase()
      .from("events")
      .select("*", { count: "exact" })
      .eq("is_active", 1)
      .order("starts_at", { ascending: true })
      .range(offset, offset + limit - 1);

    if (qRaw) {
      const q = qRaw.slice(0, 100);
      query = query.or(
        `title.ilike.%${q}%,organizer.ilike.%${q}%,location.ilike.%${q}%,tags.ilike.%${q}%`,
      );
    }

    const { data, count, error } = await query;
    if (error) throw new Error(error.message);
    return NextResponse.json({
      items: (data || []).map((r) => mapEvent(r as Record<string, unknown>)),
      total: count ?? 0,
      limit,
      offset,
    });
  } catch {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  if (user.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  try {
    const raw = await req.json();
    const body = parse(schemas.event, raw);
    const item = {
      id: newId("evt"),
      ...body,
      ends_at: body.ends_at || null,
      tags: JSON.stringify(body.tags || []),
      is_active: body.is_active ? 1 : 0,
    };
    const { data, error } = await getSupabase().from("events").insert(item).select("*").single();
    if (error) throw new Error(error.message);
    return NextResponse.json({ item: mapEvent(data as Record<string, unknown>) }, { status: 201 });
  } catch (err) {
    if (err instanceof ValidationError) {
      return NextResponse.json({ error: err.message, issues: err.issues }, { status: 400 });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

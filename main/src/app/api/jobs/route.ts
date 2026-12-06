import { NextResponse } from "next/server";
import { getSessionUser, newId } from "@/lib/auth";
import { getSupabase } from "@/lib/supabase";
import { parse, schemas, ValidationError } from "@/lib/validate";

function mapJob(row: Record<string, unknown> | null) {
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
    const t = searchParams.get("type");
    const type = t === "job" || t === "internship" ? t : null;
    const qRaw = (searchParams.get("q") || "").trim();
    const limit = Math.min(Math.max(Number(searchParams.get("limit")) || 20, 1), 100);
    const offset = Math.max(Number(searchParams.get("offset")) || 0, 0);

    let query = getSupabase()
      .from("jobs")
      .select("*", { count: "exact" })
      .eq("is_active", 1)
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (type) query = query.eq("type", type);
    if (qRaw) {
      const q = qRaw.slice(0, 100);
      query = query.or(
        `title.ilike.%${q}%,company.ilike.%${q}%,location.ilike.%${q}%,tags.ilike.%${q}%`,
      );
    }

    const { data, count, error } = await query;
    if (error) throw new Error(error.message);
    return NextResponse.json({
      items: (data || []).map((r) => mapJob(r as Record<string, unknown>)),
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
    const body = parse(schemas.job, raw);
    const item = {
      id: newId("job"),
      ...body,
      tags: JSON.stringify(body.tags || []),
      is_active: body.is_active ? 1 : 0,
    };
    const { data, error } = await getSupabase().from("jobs").insert(item).select("*").single();
    if (error) throw new Error(error.message);
    return NextResponse.json({ item: mapJob(data as Record<string, unknown>) }, { status: 201 });
  } catch (err) {
    if (err instanceof ValidationError) {
      return NextResponse.json({ error: err.message, issues: err.issues }, { status: 400 });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

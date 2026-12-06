import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { getSupabase } from "@/lib/supabase";

const ALLOWED_RESUME_MIMES = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

const profileSchema = z.object({
  college: z.string().trim().min(2, "College name is required").max(160),
  degree: z.string().trim().min(2, "Degree / branch is required").max(120),
  graduation_year: z.coerce
    .number()
    .int()
    .min(1980, "Enter a valid graduation year")
    .max(2035, "Enter a valid graduation year"),
  gender: z.enum(["Male", "Female", "Non-binary", "Prefer not to say"]),
  phone: z.string().trim().min(7, "Enter a valid phone number").max(25),
  bio: z.string().trim().max(500).optional().default(""),
  resume: z
    .object({
      filename: z.string().trim().min(1).max(160),
      mime: z.string().trim().min(1).max(120),
      base64: z.string().min(1).max(2_800_000),
    })
    .optional(),
});

const SELECT_COLS =
  "id, name, email, role, college, degree, graduation_year, gender, phone, bio, resume_filename, profile_completed";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const { data, error } = await getSupabase()
    .from("users")
    .select(SELECT_COLS)
    .eq("id", user.id)
    .single();
  if (error || !data) {
    return NextResponse.json({ error: "Profile not found" }, { status: 404 });
  }
  return NextResponse.json({ profile: data }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  try {
    const raw = await req.json();
    const parsed = profileSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid profile details" },
        { status: 400 },
      );
    }

    const body = parsed.data;
    const sb = getSupabase();
    const { data: existing } = await sb
      .from("users")
      .select("resume_filename")
      .eq("id", user.id)
      .single();

    const updateData: Record<string, unknown> = {
      college: body.college,
      degree: body.degree,
      graduation_year: body.graduation_year,
      gender: body.gender,
      phone: body.phone,
      bio: body.bio || null,
      updated_at: new Date().toISOString(),
    };

    let hasResume = Boolean(existing?.resume_filename);

    if (body.resume) {
      if (!ALLOWED_RESUME_MIMES.has(body.resume.mime)) {
        return NextResponse.json(
          { error: "Resume must be a PDF, DOC, or DOCX file." },
          { status: 400 },
        );
      }
      const cleanBase64 = body.resume.base64.replace(/^data:[^;]+;base64,/, "");
      const byteLen = Buffer.from(cleanBase64, "base64").byteLength;
      if (byteLen < 100 || byteLen > 2 * 1024 * 1024) {
        return NextResponse.json(
          { error: "Resume file must be under 2 MB." },
          { status: 400 },
        );
      }
      updateData.resume_filename = body.resume.filename;
      updateData.resume_mime = body.resume.mime;
      updateData.resume_data = cleanBase64;
      hasResume = true;
    }

    if (!hasResume) {
      return NextResponse.json(
        { error: "Please upload your resume (PDF, DOC, or DOCX) to complete your profile." },
        { status: 400 },
      );
    }

    updateData.profile_completed = true;

    const { data, error } = await sb
      .from("users")
      .update(updateData)
      .eq("id", user.id)
      .select(SELECT_COLS)
      .single();
    if (error || !data) throw new Error(error?.message || "Could not update profile");

    return NextResponse.json({ profile: data });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Could not save profile";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

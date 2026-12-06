import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getSupabase } from "@/lib/supabase";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const { data, error } = await getSupabase()
    .from("users")
    .select("resume_filename, resume_mime, resume_data")
    .eq("id", user.id)
    .single();

  if (error || !data?.resume_data) {
    return NextResponse.json({ error: "No resume uploaded" }, { status: 404 });
  }

  const buf = Buffer.from(data.resume_data as string, "base64");
  const filename = String(data.resume_filename || "resume.pdf").replace(/["\r\n]/g, "");
  return new NextResponse(buf, {
    status: 200,
    headers: {
      "Content-Type": String(data.resume_mime || "application/pdf"),
      "Content-Disposition": `inline; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}

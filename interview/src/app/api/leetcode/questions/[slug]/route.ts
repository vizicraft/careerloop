import { getLeetCodeQuestionBySlugAsync } from "@/lib/server/leetcodeBank";
import { guardAntiScrape } from "@/lib/server/apiGuard";

export async function GET(
  req: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const blocked = guardAntiScrape(req, { scope: "lc-detail", maxPerMinute: 25 });
  if (blocked) return blocked;

  const { slug } = await context.params;
  const question = await getLeetCodeQuestionBySlugAsync(slug);
  if (!question) {
    return Response.json({ error: "Question not found" }, { status: 404 });
  }
  return Response.json(
    { question },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

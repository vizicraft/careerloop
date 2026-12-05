import {
  getLeetCodeCompanies,
  getLeetCodeIndex,
  queryLeetCodeFromSupabase,
  type LeetCodeTimeWindow,
} from "@/lib/server/leetcodeBank";
import { guardAntiScrape } from "@/lib/server/apiGuard";

export async function GET(req: Request) {
  const blocked = guardAntiScrape(req, { scope: "lc-list", maxPerMinute: 45 });
  if (blocked) return blocked;

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") ?? "").trim().toLowerCase();
  const company = (searchParams.get("company") ?? "").trim();
  const windowKey = (searchParams.get("window") ?? "all") as LeetCodeTimeWindow;
  const difficulty = (searchParams.get("difficulty") ?? "all").toUpperCase();
  const category = (searchParams.get("category") ?? "all").trim();
  const topic = (searchParams.get("topic") ?? "all").trim().toLowerCase();
  const sort = searchParams.get("sort") ?? "frequency";
  const offlineOnly = searchParams.get("offlineOnly") !== "false";
  const limit = Math.min(36, Math.max(1, Number(searchParams.get("limit") ?? 36)));
  const rawOffset = Math.max(0, Number(searchParams.get("offset") ?? 0));
  const offset = !q && (!company || company === "all") ? Math.min(rawOffset, 360) : rawOffset;

  const sbResult = await queryLeetCodeFromSupabase({
    q,
    company,
    windowKey,
    difficulty,
    category,
    topic,
    sort,
    offlineOnly,
    limit,
    offset,
  });

  if (sbResult) {
    return Response.json(
      {
        ...sbResult,
        topics: [
          "Array",
          "String",
          "Hash Table",
          "Dynamic Programming",
          "Math",
          "Sorting",
          "Greedy",
          "Depth-First Search",
          "Binary Search",
          "Tree",
          "Breadth-First Search",
          "Two Pointers",
          "Matrix",
          "Bit Manipulation",
          "Stack",
          "Graph",
          "Heap (Priority Queue)",
          "Sliding Window",
          "Linked List",
          "Database",
        ],
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const index = getLeetCodeIndex();
  const companiesMap = getLeetCodeCompanies();

  let companyFreqMap: Map<string, number> | null = null;
  if (company && company !== "all" && companiesMap[company]) {
    const entries =
      companiesMap[company].windows[windowKey] ??
      companiesMap[company].windows.all ??
      [];
    companyFreqMap = new Map(entries.map((e) => [e.slug, e.frequency]));
  }

  const filtered = index
    .filter((item) => {
      if (offlineOnly && !item.hasOfflineContent) return false;
      if (companyFreqMap && !companyFreqMap.has(item.slug)) return false;
      if (difficulty !== "ALL" && item.difficulty !== difficulty) return false;
      if (category !== "all" && item.category.toLowerCase() !== category.toLowerCase()) {
        return false;
      }
      if (topic !== "all" && !item.topics.some((t) => t.toLowerCase() === topic)) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.slug.toLowerCase().includes(q) ||
        (item.questionId?.includes(q) ?? false) ||
        item.topics.some((t) => t.toLowerCase().includes(q)) ||
        item.companies.some((c) => c.toLowerCase().includes(q))
      );
    })
    .map((item) => ({
      ...item,
      companyFrequency: companyFreqMap ? (companyFreqMap.get(item.slug) ?? 0) : item.maxFrequency,
    }));

  filtered.sort((a, b) => {
    if (sort === "acceptance") return b.acceptanceRate - a.acceptanceRate;
    if (sort === "title") return a.title.localeCompare(b.title);
    return b.companyFrequency - a.companyFrequency;
  });

  const companies = Object.values(companiesMap)
    .map((c) => ({ name: c.name, count: c.totalAll }))
    .sort((a, b) => b.count - a.count);

  const topicCounts = new Map<string, number>();
  for (const item of index) {
    for (const t of item.topics) {
      topicCounts.set(t, (topicCounts.get(t) ?? 0) + 1);
    }
  }
  const topics = Array.from(topicCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 30)
    .map(([name]) => name);

  const pageItems = filtered.slice(offset, offset + limit).map((item) => ({
    slug: item.slug,
    questionId: item.questionId,
    title: item.title,
    difficulty: item.difficulty,
    category: item.category,
    acceptanceRate: item.acceptanceRate,
    maxFrequency: item.maxFrequency,
    companyFrequency: item.companyFrequency,
    topics: item.topics.slice(0, 4),
    companies: item.companies.slice(0, 3),
    preview: item.preview,
  }));

  return Response.json(
    {
      totalIndex: index.length,
      totalOffline: index.filter((i) => i.hasOfflineContent).length,
      totalFiltered: filtered.length,
      items: pageItems,
      companies,
      topics,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

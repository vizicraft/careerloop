import "server-only";
import fs from "node:fs";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  TRACK_SCORECARD_CRITERIA,
  type PracticeQuestion,
  type QuestionDifficulty,
} from "@/lib/practice/questionTypes";

export type LeetCodeTimeWindow = "30d" | "3m" | "6m" | "older" | "all";

export interface LeetCodeIndexItem {
  slug: string;
  questionId: string | null;
  title: string;
  difficulty: "EASY" | "MEDIUM" | "HARD" | string;
  acceptanceRate: number;
  maxFrequency: number;
  topics: string[];
  companies: string[];
  category: string;
  isPaidOnly: boolean;
  hasOfflineContent: boolean;
  preview: string;
}

export interface LeetCodeDetailItem {
  questionId: string;
  slug: string;
  title: string;
  difficulty: string;
  isPaidOnly: boolean;
  category: string;
  prompt: string;
  preview: string;
  hints: string[];
  exampleTestcases: string;
  starterCode: {
    javascript: string;
    python: string;
  };
}

export interface LeetCodeCompanyEntry {
  slug: string;
  frequency: number;
}

export interface LeetCodeCompanyRecord {
  name: string;
  totalAll: number;
  windows: Partial<Record<LeetCodeTimeWindow, LeetCodeCompanyEntry[]>>;
}

const DATA_DIR = path.join(process.cwd(), "data", "leetcode");

let cachedIndex: LeetCodeIndexItem[] | null = null;
let cachedIndexMap: Map<string, LeetCodeIndexItem> | null = null;
let cachedCompanies: Record<string, LeetCodeCompanyRecord> | null = null;
let cachedDetails: Record<string, LeetCodeDetailItem> | null = null;
let adminClient: SupabaseClient | null = null;

function getSupabaseAdmin(): SupabaseClient | null {
  if (adminClient) return adminClient;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  adminClient = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return adminClient;
}

function readJsonIfExists<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, "utf8")) as T;
  } catch {
    return fallback;
  }
}

export function getLeetCodeIndex(): LeetCodeIndexItem[] {
  if (!cachedIndex) {
    cachedIndex = readJsonIfExists<LeetCodeIndexItem[]>(
      path.join(DATA_DIR, "problems-index.json"),
      [],
    );
    cachedIndexMap = new Map(cachedIndex.map((item) => [item.slug, item]));
  }
  return cachedIndex;
}

export function getLeetCodeCompanies(): Record<string, LeetCodeCompanyRecord> {
  if (!cachedCompanies) {
    cachedCompanies = readJsonIfExists<Record<string, LeetCodeCompanyRecord>>(
      path.join(DATA_DIR, "companies.json"),
      {},
    );
  }
  return cachedCompanies;
}

export function getLeetCodeDetails(): Record<string, LeetCodeDetailItem> {
  if (!cachedDetails) {
    cachedDetails = readJsonIfExists<Record<string, LeetCodeDetailItem>>(
      path.join(DATA_DIR, "problems-details.json"),
      {},
    );
  }
  return cachedDetails;
}

function mapDifficulty(diff: string): QuestionDifficulty {
  const upper = diff.toUpperCase();
  if (upper === "EASY") return "beginner";
  if (upper === "HARD") return "advanced";
  return "intermediate";
}

function durationForDifficulty(diff: QuestionDifficulty): number {
  if (diff === "beginner") return 20;
  if (diff === "advanced") return 45;
  return 30;
}

function toPracticeQuestion(input: {
  slug: string;
  title: string;
  difficulty: string;
  topics: string[];
  companies: string[];
  preview: string;
  prompt: string;
  hints: string[];
  exampleTestcases: string;
  starterJs: string;
  starterPy: string;
}): PracticeQuestion {
  const difficulty = mapDifficulty(input.difficulty);
  const prompt =
    input.prompt.trim().length > 0
      ? input.prompt
      : `Solve **${input.title}** (${input.difficulty}).\n\nTopics: ${input.topics.join(", ") || "Algorithms"}.`;

  return {
    id: input.slug,
    title: input.title,
    track: "dsa",
    difficulty,
    durationMin: durationForDifficulty(difficulty),
    supportedModes: ["ai", "peer"],
    skills: input.topics.slice(0, 5),
    companyStyle: input.companies.slice(0, 3).join(", ") || "Company-tagged",
    nonSpoilerPreview: input.preview || `Practice ${input.title}.`,
    prompt,
    interviewerPrompt: `Conduct a realistic technical coding interview on "${input.title}" (topics: ${input.topics.join(", ") || "DSA"}). Start by confirming understanding and edge cases, let the candidate propose a brute-force baseline, then guide them toward an optimal time/space solution. Probe complexity, boundary inputs, and code walkthroughs.`,
    reportPrompt: `Evaluate the candidate's solution for "${input.title}" against correctness, algorithmic optimality (topics: ${input.topics.join(", ")}), time/space complexity accuracy, edge-case handling, and clarity of explanation.`,
    followUpProbes: [
      "What is the time and space complexity of your approach, and can either bound be improved?",
      "Which edge cases or boundary inputs could break this implementation?",
      "How would you test this solution with minimal, tricky inputs?",
    ],
    hintsAvailable: input.hints.length > 0,
    hints: input.hints,
    reportCovers: [
      "Problem understanding & edge-case identification",
      "Algorithmic approach & data structure choice",
      "Time & space complexity analysis",
      "Code correctness & walkthrough clarity",
    ],
    rubric: [
      "Clarifies constraints and edge cases before coding",
      "Selects an appropriate data structure and optimal algorithm",
      "Correctly analyzes time and space complexity",
      "Writes clean, bug-free code and traces through test cases",
    ],
    scorecardCriteria: TRACK_SCORECARD_CRITERIA.dsa,
    starterCode: {
      javascript:
        input.starterJs ||
        `// Write your JavaScript solution for ${input.title}\nfunction solve() {\n  \n}\n`,
      python:
        input.starterPy ||
        `# Write your Python solution for ${input.title}\ndef solve():\n    pass\n`,
    },
    exampleTestcases: input.exampleTestcases,
  };
}

export function getLeetCodeQuestionBySlug(slug: string | undefined): PracticeQuestion | undefined {
  if (!slug) return undefined;
  getLeetCodeIndex();
  const meta = cachedIndexMap?.get(slug);
  const det = getLeetCodeDetails()[slug];
  if (!meta && !det) return undefined;

  return toPracticeQuestion({
    slug,
    title: det?.title ?? meta?.title ?? slug,
    difficulty: det?.difficulty ?? meta?.difficulty ?? "MEDIUM",
    topics: meta?.topics ?? [],
    companies: meta?.companies ?? [],
    preview: det?.preview ?? meta?.preview ?? `Practice ${meta?.title ?? slug}.`,
    prompt: det?.prompt ?? "",
    hints: det?.hints ?? [],
    exampleTestcases: det?.exampleTestcases ?? "",
    starterJs: det?.starterCode?.javascript ?? "",
    starterPy: det?.starterCode?.python ?? "",
  });
}

export async function getLeetCodeQuestionBySlugAsync(
  slug: string | undefined,
): Promise<PracticeQuestion | undefined> {
  if (!slug) return undefined;
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data, error } = await sb
      .from("lc_problems")
      .select(
        "slug, title, difficulty, topics, companies, preview, prompt, hints, example_testcases, starter_js, starter_py",
      )
      .eq("slug", slug)
      .maybeSingle();

    if (!error && data) {
      return toPracticeQuestion({
        slug: data.slug,
        title: data.title,
        difficulty: data.difficulty,
        topics: data.topics ?? [],
        companies: data.companies ?? [],
        preview: data.preview ?? "",
        prompt: data.prompt ?? "",
        hints: data.hints ?? [],
        exampleTestcases: data.example_testcases ?? "",
        starterJs: data.starter_js ?? "",
        starterPy: data.starter_py ?? "",
      });
    }
  }
  return getLeetCodeQuestionBySlug(slug);
}

export async function queryLeetCodeFromSupabase(params: {
  q: string;
  company: string;
  windowKey: LeetCodeTimeWindow;
  difficulty: string;
  category: string;
  topic: string;
  sort: string;
  offlineOnly: boolean;
  limit: number;
  offset: number;
}) {
  const sb = getSupabaseAdmin();
  if (!sb) return null;

  const { data: companiesRows, error: compErr } = await sb
    .from("lc_companies")
    .select("name, total_all")
    .order("total_all", { ascending: false });

  if (compErr || !companiesRows || companiesRows.length === 0) return null;

  let slugFreqMap: Map<string, number> | null = null;
  let companySlugs: string[] | null = null;
  if (params.company && params.company !== "all") {
    const { data: links } = await sb
      .from("lc_company_problems")
      .select("problem_slug, frequency")
      .eq("company_name", params.company)
      .eq("time_window", params.windowKey);

    if (links) {
      slugFreqMap = new Map(links.map((l) => [l.problem_slug, l.frequency]));
      companySlugs = links.map((l) => l.problem_slug);
      if (companySlugs.length === 0) {
        return {
          totalIndex: 3396,
          totalOffline: 2895,
          totalFiltered: 0,
          items: [],
          companies: companiesRows.map((c) => ({ name: c.name, count: c.total_all })),
        };
      }
    }
  }

  let query = sb
    .from("lc_problems")
    .select(
      "slug, question_id, title, difficulty, category, acceptance_rate, max_frequency, topics, companies, preview",
      { count: "exact" },
    );

  if (params.offlineOnly) query = query.eq("has_offline_content", true);
  if (params.difficulty !== "ALL") query = query.eq("difficulty", params.difficulty);
  if (params.category !== "all") query = query.ilike("category", params.category);
  if (companySlugs) query = query.in("slug", companySlugs);
  if (params.q) {
    query = query.or(
      `title.ilike.%${params.q}%,slug.ilike.%${params.q}%,question_id.ilike.%${params.q}%`,
    );
  }

  const orderCol =
    params.sort === "acceptance"
      ? "acceptance_rate"
      : params.sort === "title"
        ? "title"
        : "max_frequency";
  query = query
    .order(orderCol, { ascending: params.sort === "title" })
    .range(params.offset, params.offset + params.limit - 1);

  const { data: rows, count, error } = await query;
  if (error || !rows) return null;

  const items = rows.map((r) => ({
    slug: r.slug,
    questionId: r.question_id,
    title: r.title,
    difficulty: r.difficulty,
    category: r.category,
    acceptanceRate: r.acceptance_rate,
    maxFrequency: r.max_frequency,
    companyFrequency: slugFreqMap ? (slugFreqMap.get(r.slug) ?? r.max_frequency) : r.max_frequency,
    topics: (r.topics ?? []).slice(0, 4),
    companies: (r.companies ?? []).slice(0, 3),
    preview: r.preview,
  }));

  return {
    totalIndex: 3396,
    totalOffline: 2895,
    totalFiltered: count ?? items.length,
    items,
    companies: companiesRows.map((c) => ({ name: c.name, count: c.total_all })),
  };
}

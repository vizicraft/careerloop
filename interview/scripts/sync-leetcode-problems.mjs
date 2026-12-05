#!/usr/bin/env node
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, "data", "leetcode");
const TMP_REPO = "/tmp/lc-company-problems-sync";
const DETAILS_PATH = path.join(DATA_DIR, "problems-details.json");
const COMPANIES_PATH = path.join(DATA_DIR, "companies.json");
const INDEX_PATH = path.join(DATA_DIR, "problems-index.json");

const WINDOW_FILES = [
  { key: "30d", file: "1. Thirty Days.csv" },
  { key: "3m", file: "2. Three Months.csv" },
  { key: "6m", file: "3. Six Months.csv" },
  { key: "older", file: "4. More Than Six Months.csv" },
  { key: "all", file: "5. All.csv" },
];

function parseCsvLine(line) {
  const fields = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      fields.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  fields.push(cur);
  return fields;
}

function slugFromLink(link) {
  const m = link.trim().match(/leetcode\.com\/problems\/([^/?#]+)/i);
  return m ? m[1].toLowerCase() : null;
}

function htmlToMarkdown(html) {
  if (!html) return "";
  let s = html
    .replace(/\r\n/g, "\n")
    .replace(/<pre[^>]*>([\s\S]*?)<\/pre>/gi, (_, inner) => {
      const clean = inner.replace(/<[^>]+>/g, "");
      return `\n\`\`\`\n${clean.trim()}\n\`\`\`\n`;
    })
    .replace(/<code[^>]*>([\s\S]*?)<\/code>/gi, (_, inner) => `\`${inner.replace(/<[^>]+>/g, "")}\``)
    .replace(/<(strong|b)[^>]*>([\s\S]*?)<\/\1>/gi, "**$2**")
    .replace(/<(em|i)[^>]*>([\s\S]*?)<\/\1>/gi, "*$2*")
    .replace(/<sup[^>]*>([\s\S]*?)<\/sup>/gi, "^$1")
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, "- $1\n")
    .replace(/<\/(p|div|ul|ol|h[1-6])>/gi, "\n\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return s;
}

function makePreview(markdown, title) {
  if (!markdown) return `Practice ${title} with company-tagged interview context.`;
  const firstLine = markdown
    .split(/\n+/)
    .map((l) => l.trim())
    .find((l) => l && !l.startsWith("```") && !l.startsWith("**Example") && !l.startsWith("Example"));
  if (!firstLine) return `Practice ${title}.`;
  const clean = firstLine.replace(/`([^`]+)`/g, "$1").replace(/\*\*([^*]+)\*\*/g, "$1");
  return clean.length > 155 ? `${clean.slice(0, 152).trimEnd()}...` : clean;
}

async function fetchLeetCodeProblem(slug) {
  const query = `
    query questionData($titleSlug: String!) {
      question(titleSlug: $titleSlug) {
        questionId
        title
        titleSlug
        difficulty
        isPaidOnly
        categoryTitle
        content
        hints
        exampleTestcases
        sampleTestCase
        codeSnippets {
          langSlug
          code
        }
      }
    }
  `;

  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch("https://leetcode.com/graphql", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Referer: "https://leetcode.com",
          "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36",
        },
        body: JSON.stringify({ query, variables: { titleSlug: slug } }),
      });

      if (res.status === 429 || res.status >= 500) {
        await new Promise((r) => setTimeout(r, 1200 * (attempt + 1)));
        continue;
      }

      if (!res.ok) return null;
      const json = await res.json();
      const q = json?.data?.question;
      if (!q) return null;

      const jsSnippet = q.codeSnippets?.find((c) => c.langSlug === "javascript")?.code ?? "";
      const pySnippet =
        q.codeSnippets?.find((c) => c.langSlug === "python3")?.code ??
        q.codeSnippets?.find((c) => c.langSlug === "python")?.code ??
        "";
      const promptMd = htmlToMarkdown(q.content);

      return {
        questionId: q.questionId,
        slug: q.titleSlug,
        title: q.title,
        difficulty: q.difficulty,
        isPaidOnly: Boolean(q.isPaidOnly),
        category: q.categoryTitle || "Algorithms",
        prompt: promptMd,
        preview: makePreview(promptMd, q.title),
        hints: Array.isArray(q.hints) ? q.hints.map(htmlToMarkdown).filter(Boolean) : [],
        exampleTestcases: q.exampleTestcases || q.sampleTestCase || "",
        starterCode: {
          javascript: jsSnippet,
          python: pySnippet,
        },
      };
    } catch {
      await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
    }
  }
  return null;
}

async function main() {
  fs.mkdirSync(DATA_DIR, { recursive: true });

  console.log("Cloning liquidslr/leetcode-company-wise-problems...");
  fs.rmSync(TMP_REPO, { recursive: true, force: true });
  execSync(
    `git clone --depth 1 --quiet https://github.com/liquidslr/leetcode-company-wise-problems.git "${TMP_REPO}"`,
    { stdio: "inherit" },
  );

  const companyDirs = fs
    .readdirSync(TMP_REPO)
    .filter((f) => !f.startsWith(".") && fs.statSync(path.join(TMP_REPO, f)).isDirectory())
    .sort((a, b) => a.localeCompare(b));

  const problemsMap = new Map();
  const companiesData = {};

  for (const company of companyDirs) {
    const windows = {};
    for (const { key, file } of WINDOW_FILES) {
      const csvPath = path.join(TMP_REPO, company, file);
      if (!fs.existsSync(csvPath)) continue;
      const lines = fs.readFileSync(csvPath, "utf8").trim().split(/\r?\n/).slice(1).filter(Boolean);
      const entries = [];
      for (const line of lines) {
        const [diffRaw, titleRaw, freqRaw, accRaw, linkRaw, topicsRaw] = parseCsvLine(line);
        const slug = slugFromLink(linkRaw || "");
        if (!slug) continue;
        const frequency = Number.parseFloat(freqRaw) || 0;
        const acceptanceRate = Number.parseFloat(accRaw) || 0;
        const topics = (topicsRaw || "")
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean);
        const difficulty = (diffRaw || "MEDIUM").trim().toUpperCase();

        entries.push({ slug, frequency });

        if (!problemsMap.has(slug)) {
          problemsMap.set(slug, {
            slug,
            title: (titleRaw || slug).trim(),
            difficulty,
            acceptanceRate,
            link: (linkRaw || "").trim(),
            topics,
            companies: new Set([company]),
            maxFrequency: frequency,
          });
        } else {
          const existing = problemsMap.get(slug);
          existing.companies.add(company);
          if (frequency > existing.maxFrequency) existing.maxFrequency = frequency;
        }
      }
      windows[key] = entries;
    }
    companiesData[company] = {
      name: company,
      totalAll: windows.all?.length ?? 0,
      windows,
    };
  }

  fs.rmSync(TMP_REPO, { recursive: true, force: true });
  console.log(`Parsed ${companyDirs.length} companies and ${problemsMap.size} unique problems.`);

  // Load existing details if resuming
  let details = {};
  if (fs.existsSync(DETAILS_PATH)) {
    try {
      details = JSON.parse(fs.readFileSync(DETAILS_PATH, "utf8"));
    } catch {
      details = {};
    }
  }

  const allSlugs = Array.from(problemsMap.keys());
  const missingSlugs = allSlugs.filter((s) => !details[s]);
  console.log(`Already cached: ${allSlugs.length - missingSlugs.length}, fetching: ${missingSlugs.length}`);

  const CONCURRENCY = 10;
  let idx = 0;
  let fetched = 0;
  let failed = 0;

  async function worker() {
    while (idx < missingSlugs.length) {
      const slug = missingSlugs[idx++];
      const data = await fetchLeetCodeProblem(slug);
      if (data) {
        details[slug] = data;
        fetched++;
      } else {
        failed++;
      }
      const done = fetched + failed;
      if (done % 200 === 0 || done === missingSlugs.length) {
        fs.writeFileSync(DETAILS_PATH, JSON.stringify(details));
        console.log(`Progress: ${done}/${missingSlugs.length} (ok=${fetched}, fail=${failed})`);
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
  fs.writeFileSync(DETAILS_PATH, JSON.stringify(details));

  const indexList = allSlugs.map((slug) => {
    const meta = problemsMap.get(slug);
    const det = details[slug];
    return {
      slug,
      questionId: det?.questionId ?? null,
      title: det?.title ?? meta.title,
      difficulty: meta.difficulty,
      acceptanceRate: meta.acceptanceRate,
      maxFrequency: meta.maxFrequency,
      topics: meta.topics,
      companies: Array.from(meta.companies),
      category: det?.category ?? "Algorithms",
      isPaidOnly: det?.isPaidOnly ?? false,
      hasOfflineContent: Boolean(det?.prompt && det.prompt.length > 0),
      preview: det?.preview ?? `Practice ${meta.title}.`,
    };
  });

  fs.writeFileSync(INDEX_PATH, JSON.stringify(indexList));
  fs.writeFileSync(COMPANIES_PATH, JSON.stringify(companiesData));

  const withContent = indexList.filter((p) => p.hasOfflineContent).length;
  const paidOnly = indexList.filter((p) => p.isPaidOnly).length;
  console.log(`Done! Total=${indexList.length}, OfflineContent=${withContent}, PaidOnly=${paidOnly}, Failed=${failed}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

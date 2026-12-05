#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

function loadEnvLocal() {
  const p = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(p)) return;
  for (const line of fs.readFileSync(p, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const k = trimmed.slice(0, eq).trim();
    const v = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[k]) process.env[k] = v;
  }
}

loadEnvLocal();

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local",
  );
  process.exit(1);
}

const supabase = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const DATA_DIR = path.join(process.cwd(), "data", "leetcode");

async function upsertInBatches(table, rows, batchSize, onConflict) {
  for (let i = 0; i < rows.length; i += batchSize) {
    const batch = rows.slice(i, i + batchSize);
    const { error } = await supabase.from(table).upsert(batch, { onConflict });
    if (error) {
      throw new Error(`Upsert ${table} failed at batch ${i}: ${error.message}`);
    }
    if ((i + batch.length) % 1000 === 0 || i + batch.length === rows.length) {
      console.log(`  ${table}: ${i + batch.length}/${rows.length}`);
    }
  }
}

async function main() {
  const index = JSON.parse(
    fs.readFileSync(path.join(DATA_DIR, "problems-index.json"), "utf8"),
  );
  const details = JSON.parse(
    fs.readFileSync(path.join(DATA_DIR, "problems-details.json"), "utf8"),
  );
  const companies = JSON.parse(
    fs.readFileSync(path.join(DATA_DIR, "companies.json"), "utf8"),
  );

  console.log("Preparing lc_problems...");
  const problemRows = index.map((item) => {
    const det = details[item.slug] || {};
    return {
      slug: item.slug,
      question_id: item.questionId ?? det.questionId ?? null,
      title: item.title,
      difficulty: ["EASY", "MEDIUM", "HARD"].includes(item.difficulty)
        ? item.difficulty
        : "MEDIUM",
      category: item.category || det.category || "Algorithms",
      acceptance_rate: item.acceptanceRate ?? 0,
      max_frequency: item.maxFrequency ?? 0,
      topics: item.topics ?? [],
      companies: item.companies ?? [],
      is_paid_only: Boolean(item.isPaidOnly),
      has_offline_content: Boolean(item.hasOfflineContent),
      preview: item.preview ?? "",
      prompt: det.prompt ?? "",
      hints: det.hints ?? [],
      example_testcases: det.exampleTestcases ?? "",
      starter_js: det.starterCode?.javascript ?? "",
      starter_py: det.starterCode?.python ?? "",
    };
  });

  await upsertInBatches("lc_problems", problemRows, 200, "slug");

  console.log("Preparing lc_companies...");
  const companyRows = Object.values(companies).map((c) => ({
    name: c.name,
    total_all: c.totalAll ?? 0,
  }));
  await upsertInBatches("lc_companies", companyRows, 200, "name");

  console.log("Preparing lc_company_problems...");
  const validSlugs = new Set(problemRows.map((p) => p.slug));
  const linkRows = [];
  for (const c of Object.values(companies)) {
    for (const [windowKey, entries] of Object.entries(c.windows || {})) {
      if (!Array.isArray(entries)) continue;
      for (const entry of entries) {
        if (!validSlugs.has(entry.slug)) continue;
        linkRows.push({
          company_name: c.name,
          time_window: windowKey,
          problem_slug: entry.slug,
          frequency: entry.frequency ?? 0,
        });
      }
    }
  }
  await upsertInBatches(
    "lc_company_problems",
    linkRows,
    500,
    "company_name,time_window,problem_slug",
  );

  console.log("Supabase seed complete!");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

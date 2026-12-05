"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Bookmark,
  Building2,
  Clock,
  Search,
  Shuffle,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatProblemCount } from "@/lib/utils";
import type { PracticeQuestion } from "@/lib/practice/questionTypes";

interface IndexItem {
  slug: string;
  questionId: string | null;
  title: string;
  difficulty: "EASY" | "MEDIUM" | "HARD" | string;
  acceptanceRate: number;
  maxFrequency: number;
  companyFrequency: number;
  topics: string[];
  companies: string[];
  category: string;
  isPaidOnly: boolean;
  hasOfflineContent: boolean;
  preview: string;
}

interface CompanySummary {
  name: string;
  count: number;
}

const SAVED_KEY = "careerloop_saved_questions_v1";
const POPULAR_COMPANIES = [
  "all",
  "Google",
  "Amazon",
  "Meta",
  "Microsoft",
  "Bloomberg",
  "Uber",
  "Apple",
  "Netflix",
];

function loadSavedIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(SAVED_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

function difficultyBadgeClass(diff: string): string {
  const u = diff.toUpperCase();
  if (u === "EASY") return "bg-emerald-50 text-[#047857] border-emerald-200";
  if (u === "HARD") return "bg-red-50 text-[#dc2626] border-red-200";
  return "bg-amber-50 text-[#b45309] border-amber-200";
}

export default function QuestionsPage() {
  const router = useRouter();
  const [query, setQuery] = React.useState("");
  const [company, setCompany] = React.useState("all");
  const [category, setCategory] = React.useState("all");
  const [windowKey, setWindowKey] = React.useState("all");
  const [difficulty, setDifficulty] = React.useState("all");
  const [topic, setTopic] = React.useState("all");
  const [sort, setSort] = React.useState("frequency");

  const [items, setItems] = React.useState<IndexItem[]>([]);
  const [companies, setCompanies] = React.useState<CompanySummary[]>([]);
  const [topics, setTopics] = React.useState<string[]>([]);
  const [totalOffline, setTotalOffline] = React.useState(0);
  const [totalFiltered, setTotalFiltered] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [savedIds, setSavedIds] = React.useState<string[]>([]);
  const [selectedSlug, setSelectedSlug] = React.useState<string | null>(null);

  const selectedItem = React.useMemo(
    () => items.find((i) => i.slug === selectedSlug) ?? null,
    [items, selectedSlug],
  );

  React.useEffect(() => {
    setSavedIds(loadSavedIds());
    const params = new URLSearchParams(window.location.search);
    const initialCompany = params.get("company");
    const initialCategory = params.get("category");
    if (initialCompany) setCompany(initialCompany);
    if (initialCategory) setCategory(initialCategory);
  }, []);

  const fetchQuestions = React.useCallback(
    async (offset: number, append: boolean) => {
      if (append) setLoadingMore(true);
      else setLoading(true);
      setError(null);

      try {
        const params = new URLSearchParams({
          q: query,
          company,
          category,
          window: windowKey,
          difficulty,
          topic,
          sort,
          limit: "36",
          offset: String(offset),
        });
        const res = await fetch(`/api/leetcode/questions?${params.toString()}`);
        if (!res.ok) throw new Error(`Failed to load questions (${res.status})`);
        const data = (await res.json()) as {
          items: IndexItem[];
          companies: CompanySummary[];
          topics: string[];
          totalOffline: number;
          totalFiltered: number;
        };
        setItems((prev) => (append ? [...prev, ...data.items] : data.items));
        setCompanies(data.companies);
        setTopics(data.topics);
        setTotalOffline(data.totalOffline);
        setTotalFiltered(data.totalFiltered);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not load offline question bank.");
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [query, company, category, windowKey, difficulty, topic, sort],
  );

  React.useEffect(() => {
    const timer = setTimeout(() => {
      void fetchQuestions(0, false);
    }, 150);
    return () => clearTimeout(timer);
  }, [fetchQuestions]);

  React.useEffect(() => {
    if (!selectedSlug) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedSlug(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedSlug]);

  const toggleSave = (slug: string) => {
    setSavedIds((prev) => {
      const next = prev.includes(slug) ? prev.filter((x) => x !== slug) : [...prev, slug];
      try {
        window.localStorage.setItem(SAVED_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  const handleSurpriseMe = () => {
    if (items.length === 0) return;
    const pick = items[Math.floor(Math.random() * items.length)];
    if (pick) setSelectedSlug(pick.slug);
  };

  const startPractice = (slug: string, mode: "ai" | "peer" = "ai") => {
    router.push(`/new?mode=${mode}&track=dsa&question=${encodeURIComponent(slug)}`);
  };

  return (
    <div className="min-h-dvh bg-[#f7f5f0] text-[#1a1917]">
      <header className="sticky top-0 z-30 border-b border-[#e5dfd3] bg-[#f7f5f0]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 sm:px-8 lg:px-12">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[13px] font-medium text-[#57534e] transition-colors hover:bg-[#efeae0] hover:text-[#1a1917]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Home
            </Link>
            <span className="text-[#cfc7b8]">/</span>
            <span className="text-[14px] font-semibold text-[#1a1917]">
              Company Question Bank
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleSurpriseMe} disabled={items.length === 0}>
              <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
              Surprise me
            </Button>
            <Link href="/reports">
              <Button variant="outline" size="sm">
                Reports
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl px-5 py-8 sm:px-8 lg:px-12">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[#1a1917] sm:text-3xl">
              Offline Company-Wise Coding Bank
            </h1>
            <p className="mt-1 text-sm text-[#57534e]">
              {totalOffline > 0
                ? `${totalOffline.toLocaleString()} offline problems across ${companies.length} companies with full descriptions and starter code.`
                : "Loading offline company-wise problems..."}
            </p>
          </div>
          <div className="font-mono text-xs text-[#57534e]">
            Showing {items.length} of {totalFiltered.toLocaleString()} matching
          </div>
        </div>

        {/* Popular company quick chips */}
        <div className="mb-4 flex flex-wrap items-center gap-1.5">
          {POPULAR_COMPANIES.map((c) => {
            const active = company === c;
            return (
              <button
                key={c}
                type="button"
                onClick={() => setCompany(c)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "border-[#b84a27] bg-[#b84a27] text-white"
                    : "border-[#e5dfd3] bg-white text-[#57534e] hover:border-[#cfc7b8] hover:text-[#1a1917]"
                }`}
              >
                {c === "all" ? "All companies" : c}
              </button>
            );
          })}
        </div>

        {/* Filter bar */}
        <div className="mb-6 rounded-xl border border-[#e5dfd3] bg-white p-4">
          <div className="grid gap-3 md:grid-cols-7">
            <label className="relative md:col-span-2">
              <span className="sr-only">Search problems</span>
              <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#78716c]" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search title, ID, topic, or company..."
                className="h-9 w-full rounded-lg border border-[#e5dfd3] bg-[#f7f5f0]/60 pr-3 pl-9 text-sm text-[#1a1917] placeholder:text-[#78716c] focus:border-[#b84a27] focus:bg-white focus:outline-none"
              />
            </label>

            <select
              aria-label="Filter by company"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              className="h-9 rounded-lg border border-[#e5dfd3] bg-[#f7f5f0]/60 px-2.5 text-xs font-medium text-[#1a1917]"
            >
              <option value="all">All companies ({companies.length})</option>
              {companies.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name} ({formatProblemCount(c.count)})
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="h-9 rounded-lg border border-[#e5dfd3] bg-[#f7f5f0]/60 px-2.5 text-xs font-medium text-[#1a1917]"
            >
              <option value="all">All categories</option>
              <option value="Algorithms">Algorithms ({formatProblemCount(2767)})</option>
              <option value="Database">Database / SQL ({formatProblemCount(84)})</option>
              <option value="JavaScript">JavaScript ({formatProblemCount(26)})</option>
              <option value="pandas">pandas ({formatProblemCount(9)})</option>
              <option value="Concurrency">Concurrency ({formatProblemCount(5)})</option>
              <option value="Shell">Shell ({formatProblemCount(4)})</option>
            </select>

            <select
              aria-label="Filter by time window"
              value={windowKey}
              onChange={(e) => setWindowKey(e.target.value)}
              disabled={company === "all"}
              className="h-9 rounded-lg border border-[#e5dfd3] bg-[#f7f5f0]/60 px-2.5 text-xs font-medium text-[#1a1917] disabled:opacity-50"
            >
              <option value="all">All time</option>
              <option value="30d">Last 30 days</option>
              <option value="3m">Last 3 months</option>
              <option value="6m">Last 6 months</option>
              <option value="older">&gt; 6 months</option>
            </select>

            <select
              aria-label="Filter by difficulty"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value)}
              className="h-9 rounded-lg border border-[#e5dfd3] bg-[#f7f5f0]/60 px-2.5 text-xs font-medium text-[#1a1917]"
            >
              <option value="all">All difficulties</option>
              <option value="EASY">Easy</option>
              <option value="MEDIUM">Medium</option>
              <option value="HARD">Hard</option>
            </select>

            <div className="flex gap-2">
              <select
                aria-label="Filter by topic"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="h-9 min-w-0 flex-1 rounded-lg border border-[#e5dfd3] bg-[#f7f5f0]/60 px-2.5 text-xs font-medium text-[#1a1917]"
              >
                <option value="all">All topics</option>
                {topics.map((t) => (
                  <option key={t} value={t.toLowerCase()}>
                    {t}
                  </option>
                ))}
              </select>

              <select
                aria-label="Sort problems"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="h-9 rounded-lg border border-[#e5dfd3] bg-[#f7f5f0]/60 px-2 text-xs font-medium text-[#1a1917]"
              >
                <option value="frequency">Freq</option>
                <option value="acceptance">Accept</option>
                <option value="title">A-Z</option>
              </select>
            </div>
          </div>
        </div>

        {/* States: Loading / Error / Empty / Grid */}
        {loading ? (
          <div className="rounded-xl border border-[#e5dfd3] bg-white p-12 text-center text-sm text-[#57534e]">
            Loading offline problem index...
          </div>
        ) : error ? (
          <div className="rounded-xl border border-red-200 bg-red-50 p-8 text-center">
            <p className="text-sm font-medium text-red-800">{error}</p>
            <Button variant="outline" size="sm" className="mt-3" onClick={() => void fetchQuestions(0, false)}>
              Retry
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#cfc7b8] bg-white p-12 text-center">
            <p className="text-sm font-medium text-[#1a1917]">No problems match these filters</p>
            <p className="mt-1 text-xs text-[#57534e]">
              Try clearing your search query or switching to All time / All difficulties.
            </p>
            <Button
              variant="outline"
              size="sm"
              className="mt-4"
              onClick={() => {
                setQuery("");
                setCompany("all");
                setWindowKey("all");
                setDifficulty("all");
                setTopic("all");
              }}
            >
              Reset filters
            </Button>
          </div>
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {items.map((item) => {
                const saved = savedIds.includes(item.slug);
                return (
                  <article
                    key={item.slug}
                    className="hover-lift-card group relative flex flex-col justify-between rounded-2xl border border-[#e5dfd3] bg-white p-5 hover:border-[#b84a27]/50 focus-within:ring-2 focus-within:ring-[#1d4ed8] focus-within:ring-offset-2 focus-within:ring-offset-[#f7f5f0]"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={`rounded border px-2 py-0.5 text-[11px] font-medium ${difficultyBadgeClass(item.difficulty)}`}>
                            {item.difficulty}
                          </span>
                          <span className="rounded bg-[#f7f5f0] px-2 py-0.5 font-mono text-[11px] text-[#57534e]">
                            {item.companyFrequency.toFixed(0)}% freq
                          </span>
                          {item.questionId ? (
                            <span className="font-mono text-[11px] text-[#78716c]">
                              #{item.questionId}
                            </span>
                          ) : null}
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleSave(item.slug);
                          }}
                          aria-label={saved ? "Remove bookmark" : "Bookmark question"}
                          className="relative z-10 rounded p-1 text-[#78716c] hover:bg-[#f7f5f0] hover:text-[#1a1917]"
                        >
                          <Bookmark className={`h-4 w-4 ${saved ? "fill-[#b84a27] text-[#b84a27]" : ""}`} />
                        </button>
                      </div>

                      <h2 className="mt-3 text-[16px] font-semibold leading-snug text-[#1a1917]">
                        <button
                          type="button"
                          onClick={() => setSelectedSlug(item.slug)}
                          className="text-left after:absolute after:inset-0 after:content-[''] focus:outline-none"
                        >
                          {item.title}
                        </button>
                      </h2>
                      <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-[#57534e]">
                        {item.preview}
                      </p>

                      {item.topics.length > 0 ? (
                        <div className="mt-3 flex flex-wrap gap-1">
                          {item.topics.slice(0, 3).map((t) => (
                            <span
                              key={t}
                              className="rounded bg-[#efeae0]/70 px-2 py-0.5 text-[11px] text-[#57534e]"
                            >
                              {t}
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-[#efeae0] pt-3 text-xs text-[#57534e]">
                      <span className="inline-flex items-center gap-1 truncate">
                        <Building2 className="h-3.5 w-3.5 shrink-0 text-[#78716c]" aria-hidden="true" />
                        <span className="truncate">
                          {item.companies.slice(0, 2).join(", ")}
                          {item.companies.length > 2 ? ` +${item.companies.length - 2}` : ""}
                        </span>
                      </span>
                      <span className="relative z-10 inline-flex items-center gap-1 font-medium text-[#b84a27]">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        Practice
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>

            {items.length < totalFiltered ? (
              <div className="mt-8 flex justify-center">
                <Button
                  variant="outline"
                  onClick={() => void fetchQuestions(items.length, true)}
                  disabled={loadingMore}
                >
                  {loadingMore
                    ? "Loading more..."
                    : `Load more (${(totalFiltered - items.length).toLocaleString()} remaining)`}
                </Button>
              </div>
            ) : null}
          </>
        )}
      </main>

      {/* Non-spoiler Session Launch Modal */}
      {selectedItem ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs"
          onClick={() => setSelectedSlug(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={selectedItem.title}
            className="w-full max-w-lg rounded-2xl border border-[#e5dfd3] bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#efeae0] pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className={`rounded border px-2 py-0.5 text-[11px] font-medium ${difficultyBadgeClass(selectedItem.difficulty)}`}>
                    {selectedItem.difficulty}
                  </span>
                  <span className="rounded bg-[#f7f5f0] px-2 py-0.5 font-mono text-[11px] text-[#57534e]">
                    {selectedItem.difficulty === "EASY" ? "20m" : selectedItem.difficulty === "HARD" ? "45m" : "30m"}
                  </span>
                  <span className="rounded bg-[#f7f5f0] px-2 py-0.5 font-mono text-[11px] text-[#57534e]">
                    {selectedItem.companyFrequency.toFixed(0)}% freq
                  </span>
                </div>
                <h2 className="mt-2.5 text-xl font-semibold text-[#1a1917]">
                  {selectedItem.title}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setSelectedSlug(null)}
                className="rounded-lg p-1.5 text-[#57534e] hover:bg-[#efeae0] hover:text-[#1a1917]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {selectedItem.topics.length > 0 ? (
              <div className="mt-4 flex flex-wrap gap-1.5">
                {selectedItem.topics.map((t) => (
                  <span
                    key={t}
                    className="rounded-md bg-[#efeae0]/70 px-2.5 py-1 text-xs text-[#57534e]"
                  >
                    {t}
                  </span>
                ))}
              </div>
            ) : null}

            <p className="mt-4 rounded-xl border border-[#e5dfd3] bg-[#f7f5f0] p-4 text-[13px] leading-relaxed text-[#57534e]">
              Full problem statement, examples, constraints, and starter code will open inside the interview workspace once you start.
            </p>

            <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
              <Button variant="outline" onClick={() => startPractice(selectedItem.slug, "peer")}>
                Practice with peer
              </Button>
              <Button variant="accent" onClick={() => startPractice(selectedItem.slug, "ai")}>
                Start AI interview
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

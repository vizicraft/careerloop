"use client";

import * as React from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  Cloud,
  Code2,
  Cpu,
  Database,
  FileText,
  Layers,
  MessageSquare,
  Mic,
  Monitor,
  Pause,
  Play,
  Terminal,
  Users,
} from "lucide-react";
import { listSessions, type StoredSession } from "@/lib/db";
import { QUESTION_BANK } from "@/lib/practice/questions";
import { getTrack, TRACKS, type TrackMeta } from "@/lib/practice/types";
import {
  resolveSessionHref,
  resolveSessionStatus,
  resolveSessionTitle,
  resolveSessionTrackTitle,
} from "@/lib/practice/sessionDisplay";
import { QuestionBrandMark } from "@/components/ui/QuestionBrandMark";
import { formatClock, formatProblemCount } from "@/lib/utils";
import { CompanyLogo } from "@/components/ui/CompanyLogo";

const FEATURED_IDS = [
  "dsa-linked-list-cycle",
  "beh-teammate-disagreement",
  "netflix",
  "sql-top-customers",
  "fe-react-performance",
  "pm-food-onboarding",
];

function TrackIcon({ icon }: { icon: TrackMeta["icon"] }) {
  const cls = "h-4 w-4 stroke-[1.6]";
  switch (icon) {
    case "code":
      return <Code2 className={cls} />;
    case "database":
      return <Database className={cls} />;
    case "users":
      return <Users className={cls} />;
    case "layers":
      return <Layers className={cls} />;
    case "briefcase":
      return <Briefcase className={cls} />;
    case "sparkles":
      return <Cpu className={cls} />;
    case "monitor":
      return <Monitor className={cls} />;
    case "activity":
      return <Activity className={cls} />;
    case "cloud":
      return <Cloud className={cls} />;
    default:
      return <MessageSquare className={cls} />;
  }
}

interface HomeCompanyQuestion {
  slug: string;
  questionId: string | null;
  title: string;
  difficulty: string;
  companyFrequency: number;
  topics: string[];
  companies: string[];
  preview: string;
}

interface HomeCompanySummary {
  name: string;
  count: number;
}

const HOME_COMPANY_CHIPS = [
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

function homeDiffBadge(diff: string): string {
  const u = diff.toUpperCase();
  if (u === "EASY") return "bg-emerald-50 text-[#047857] border-emerald-200";
  if (u === "HARD") return "bg-red-50 text-[#dc2626] border-red-200";
  return "bg-amber-50 text-[#b45309] border-amber-200";
}

export function HomeExperience() {
  const [recent, setRecent] = React.useState<StoredSession[]>([]);
  const [selectedCompany, setSelectedCompany] = React.useState("all");
  const [companyQuestions, setCompanyQuestions] = React.useState<HomeCompanyQuestion[]>([]);
  const [topCompanies, setTopCompanies] = React.useState<HomeCompanySummary[]>([]);
  const [bankStats, setBankStats] = React.useState({ offline: 2895, companies: 470 });
  const [questionsLoading, setQuestionsLoading] = React.useState(true);
  const [autoMotionPaused, setAutoMotionPaused] = React.useState(false);
  const previewCardRef = React.useRef<HTMLDivElement>(null);
  const previewCodeRef = React.useRef<HTMLDivElement>(null);
  const previewNotesRef = React.useRef<HTMLDivElement>(null);
  const pointerActiveRef = React.useRef(false);

  React.useEffect(() => {
    void listSessions(6)
      .then(setRecent)
      .catch(() => setRecent([]));
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    setQuestionsLoading(true);
    const params = new URLSearchParams({
      company: selectedCompany,
      window: "all",
      sort: "frequency",
      limit: "6",
    });
    void fetch(`/api/leetcode/questions?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          data: {
            items?: HomeCompanyQuestion[];
            companies?: HomeCompanySummary[];
            totalOffline?: number;
          } | null,
        ) => {
          if (cancelled || !data) return;
          if (data.items) setCompanyQuestions(data.items);
          if (data.companies) setTopCompanies(data.companies.slice(0, 12));
          if (data.totalOffline && data.companies) {
            setBankStats({
              offline: data.totalOffline,
              companies: data.companies.length,
            });
          }
        },
      )
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setQuestionsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedCompany]);

  const applyPreviewTransform = React.useCallback(
    (nx: number, ny: number, scale: number, instant: boolean) => {
      const card = previewCardRef.current;
      const code = previewCodeRef.current;
      const notes = previewNotesRef.current;
      if (!card || !code || !notes) return;

      const rx = -ny * 6;
      const ry = nx * 7;
      const px = nx * 10;
      const py = ny * 10;

      const cardTransition = instant
        ? "transform 80ms ease-out, box-shadow 200ms ease"
        : "transform 420ms cubic-bezier(0.2, 0.8, 0.2, 1), box-shadow 240ms ease";
      const layerTransition = instant
        ? "transform 80ms ease-out"
        : "transform 420ms cubic-bezier(0.2, 0.8, 0.2, 1)";

      card.style.transition = cardTransition;
      card.style.transform = `perspective(1000px) rotateX(${rx.toFixed(3)}deg) rotateY(${ry.toFixed(3)}deg) scale(${scale})`;

      code.style.transition = layerTransition;
      code.style.transform = `translate3d(${(px * 0.6).toFixed(2)}px, ${(py * 0.6).toFixed(2)}px, 0)`;

      notes.style.transition = layerTransition;
      notes.style.transform = `translate3d(${(px * 1.1).toFixed(2)}px, ${(py * 1.1).toFixed(2)}px, 0)`;
    },
    [],
  );

  const [walletBalance, setWalletBalance] = React.useState<number | null>(null);
  const [walletUrl, setWalletUrl] = React.useState("https://www.careerloop.co.in/#wallet");

  React.useEffect(() => {
    let cancelled = false;
    void fetch("/api/wallet", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { authenticated?: boolean; wallet?: { total_credits: number } | null; rechargeUrl?: string } | null) => {
        if (cancelled || !data?.authenticated || !data.wallet) return;
        setWalletBalance(data.wallet.total_credits);
        if (data.rechargeUrl) setWalletUrl(data.rechargeUrl);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  React.useEffect(() => {
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced || autoMotionPaused) {
      if (!pointerActiveRef.current) {
        applyPreviewTransform(0, 0, 1, false);
      }
      return;
    }

    let raf = 0;
    const start = performance.now();

    const tick = (now: number) => {
      if (!pointerActiveRef.current) {
        const t = (now - start) * 0.00105;
        // Trace a smooth rounded-square orbit around all four corners
        const nx = Math.tanh(1.55 * Math.sin(t)) * 0.45;
        const ny = Math.tanh(1.55 * Math.cos(t)) * 0.45;
        applyPreviewTransform(nx, ny, 1.01, true);
      }
      raf = window.requestAnimationFrame(tick);
    };

    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [autoMotionPaused, applyPreviewTransform]);

  const handlePreviewMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    pointerActiveRef.current = true;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    applyPreviewTransform(nx, ny, 1.018, true);
  };

  const resetPreviewTilt = () => {
    pointerActiveRef.current = false;
    if (autoMotionPaused || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      applyPreviewTransform(0, 0, 1, false);
    }
  };

  const handleSectionGridMove = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType !== "mouse") return;
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--gx", `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty("--gy", `${e.clientY - rect.top}px`);
  };

  const featuredQuestions = React.useMemo(
    () =>
      FEATURED_IDS.map((id) => QUESTION_BANK.find((q) => q.id === id)).filter(
        (q): q is NonNullable<typeof q> => Boolean(q),
      ),
    [],
  );

  return (
    <main className="relative min-h-dvh bg-[#f7f5f0] text-[#1a1917]">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-[#e5dfd3] bg-[#f7f5f0]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8 lg:px-12">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#b84a27] font-mono text-[15px] font-semibold tracking-tight text-white">
              CL
            </span>
            <span className="text-[19px] font-semibold tracking-tight text-[#1a1917]">
              CareerLoop
            </span>
          </Link>

          <nav aria-label="Primary" className="flex flex-wrap items-center gap-1 sm:gap-2">
            <Link
              href="/questions"
              className="rounded-md px-3 py-1.5 text-[13.5px] font-medium text-[#57534e] transition-colors duration-150 hover:bg-[#efeae0] hover:text-[#1a1917]"
            >
              Questions
            </Link>
            <Link
              href="/reports"
              className="rounded-md px-3 py-1.5 text-[13.5px] font-medium text-[#57534e] transition-colors duration-150 hover:bg-[#efeae0] hover:text-[#1a1917]"
            >
              Reports
            </Link>
            <Link
              href="/new?mode=peer"
              className="hidden rounded-md px-3 py-1.5 text-[13.5px] font-medium text-[#57534e] transition-colors duration-150 hover:bg-[#efeae0] hover:text-[#1a1917] sm:inline-flex"
            >
              Peer room
            </Link>
            {walletBalance !== null ? (
              <a
                href={walletUrl}
                target="_blank"
                rel="noopener noreferrer"
                title="CareerLoop Wallet balance"
                className="inline-flex items-center rounded-md border border-[#e5dfd3] bg-white px-2.5 py-1.5 text-[13px] font-semibold text-[#1a1917] transition-colors hover:border-[#b84a27]/40 hover:text-[#b84a27]"
              >
                ${walletBalance}
              </a>
            ) : null}
            <Link
              href="/new?mode=ai"
              className="ml-1 inline-flex items-center gap-1.5 rounded-lg bg-[#b84a27] px-3.5 py-2 text-[13px] font-medium text-white transition-colors duration-150 hover:bg-[#9f3d1e] active:scale-[0.98]"
            >
              Start AI practice
            </Link>
          </nav>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 lg:px-12 lg:py-16">
        {/* Hero — grid background on first section only */}
        <section className="relative -mx-5 -mt-12 px-5 pt-12 pb-8 sm:-mx-8 sm:px-8 lg:-mx-12 lg:-mt-16 lg:px-12 lg:pt-16 lg:pb-10">
          <div
            aria-hidden="true"
            className="hero-grid-bg pointer-events-none absolute inset-0 z-0"
          />
          <div className="relative z-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] lg:items-center lg:gap-14">
            <div>
            <h1 className="text-[36px] font-semibold leading-[1.08] tracking-[-0.03em] text-[#1a1917] sm:text-[46px] lg:text-[50px]">
              Practice interviews.{" "}
              <span className="text-[#57534e]">
                Get feedback you can act on.
              </span>
            </h1>

            <p className="mt-5 max-w-lg text-[15.5px] leading-relaxed text-[#57534e]">
              Pick a real prompt across DSA, system design, SQL, frontend, or
              behavioral tracks. Run a timed session with AI or a peer, then
              review evidence-backed notes tied to your actual answers.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/new?mode=ai"
                className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#b84a27] px-5 text-[14px] font-medium text-white transition-all duration-150 hover:scale-[1.02] hover:bg-[#9f3d1e] hover:shadow-[0_12px_24px_-12px_rgba(184,74,39,0.55)] active:scale-[0.98]"
              >
                Start AI practice
                <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
              <Link
                href="/new?mode=peer"
                className="inline-flex h-11 items-center gap-2 rounded-lg border border-[#cfc7b8] bg-white px-5 text-[14px] font-medium text-[#1a1917] transition-all duration-150 hover:scale-[1.02] hover:border-[#a89f8f] hover:bg-[#efeae0]/50 active:scale-[0.98]"
              >
                Practice with a peer
              </Link>
            </div>
          </div>

          {/* Workspace Preview with automatic corner-orbit & interactive 3D pointer parallax */}
          <div className="parallax-drift-up">
            <div
              ref={previewCardRef}
              onPointerMove={handlePreviewMove}
              onPointerLeave={resetPreviewTilt}
              className="rounded-2xl border border-[#e5dfd3] bg-white p-4 shadow-[0_14px_36px_-24px_rgba(26,25,23,0.18)] will-change-transform hover:border-[#cfc7b8] hover:shadow-[0_24px_52px_-24px_rgba(26,25,23,0.26)] sm:p-5"
            >
              <div className="flex items-center justify-between border-b border-[#efeae0] pb-3">
                <div className="flex items-center gap-2.5 text-[13px] font-medium text-[#1a1917]">
                  <span className="flex h-7 w-7 items-center justify-center rounded-md border border-[#e5dfd3] bg-[#f7f5f0] text-[#1a1917]">
                    <Code2 className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />
                  </span>
                  <span>DSA: Linked List Cycle</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="rounded border border-[#e5dfd3] bg-[#f7f5f0] px-2 py-0.5 font-mono text-[11px] font-medium text-[#57534e]">
                    Sample workspace
                  </span>
                  <button
                    type="button"
                    onClick={() => setAutoMotionPaused((p) => !p)}
                    aria-label={autoMotionPaused ? "Resume preview motion" : "Pause preview motion"}
                    aria-pressed={autoMotionPaused}
                    title={autoMotionPaused ? "Resume preview motion" : "Pause preview motion"}
                    className="inline-flex h-6 w-6 items-center justify-center rounded border border-[#e5dfd3] bg-[#f7f5f0] text-[#57534e] transition-colors hover:border-[#cfc7b8] hover:text-[#1a1917]"
                  >
                    {autoMotionPaused ? (
                      <Play className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <Pause className="h-3 w-3" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <div className="mt-3.5 grid gap-3.5 sm:grid-cols-2">
                <div
                  ref={previewCodeRef}
                  className="flex flex-col justify-between rounded-xl border border-[#2c2a27] bg-[#1a1917] p-3.5 text-[#f7f5f0] will-change-transform"
                >
                  <div className="flex items-center justify-between border-b border-[#2e2c28] pb-2">
                    <span className="flex items-center gap-1.5 font-mono text-[10.5px] text-[#a8a29e]">
                      <Terminal className="h-3 w-3" aria-hidden="true" />
                      solution.js
                    </span>
                    <span className="font-mono text-[10px] text-[#78716c]">
                      JavaScript
                    </span>
                  </div>
                  <pre className="mt-2.5 overflow-x-auto font-mono text-[11.5px] leading-[1.6] text-[#e7e5e4]">
                    <code>
                      <span className="text-[#a8a29e]">function</span>{" "}
                      <span className="text-white">hasCycle</span>(head) {"{\n"}
                      {"  "}
                      <span className="text-[#a8a29e]">let</span> slow = head, fast = head;{"\n"}
                      {"  "}
                      <span className="text-[#a8a29e]">while</span> (fast &amp;&amp; fast.next) {"{\n"}
                      {"    "}slow = slow.next;{"\n"}
                      {"    "}fast = fast.next.next;{"\n"}
                      {"    "}
                      <span className="text-[#a8a29e]">if</span> (slow === fast){" "}
                      <span className="text-[#a8a29e]">return</span>{" "}
                      <span className="text-emerald-400">true</span>;{"\n"}
                      {"  }\n"}
                      {"  "}
                      <span className="text-[#a8a29e]">return</span>{" "}
                      <span className="text-[#a8a29e]">false</span>;{"\n"}
                      {"}"}
                    </code>
                  </pre>
                </div>

                <div
                  ref={previewNotesRef}
                  className="flex flex-col justify-between gap-3 will-change-transform"
                >
                  <div className="rounded-xl border border-[#e5dfd3] bg-[#f7f5f0] p-3.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#57534e]">
                      <MessageSquare className="h-3.5 w-3.5 text-[#b84a27]" aria-hidden="true" />
                      Interviewer follow-up
                    </div>
                    <p className="mt-2 text-[12.5px] leading-relaxed text-[#1a1917]">
                      “How does your loop behave when the list has only one node and no cycle?”
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#e5dfd3] bg-white p-3.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#047857]">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Evidence-linked note
                    </div>
                    <p className="mt-2 text-[12.5px] leading-relaxed text-[#57534e]">
                      <strong className="font-medium text-[#1a1917]">Complexity:</strong>{" "}
                      Identified O(N) time and O(1) space using Floyd’s two-pointer traversal.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
          </div>
        </section>

        {/* Choose how to practice */}
        <section
          onPointerMove={handleSectionGridMove}
          className="hover-grid-section scroll-reveal mt-10 border-t border-[#e5dfd3] pt-12"
        >
          <div aria-hidden="true" className="hover-grid-layer" />
          <div className="relative z-10">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-[20px] font-semibold tracking-tight text-[#1a1917]">
              Two ways to run a session
            </h2>
            <p className="text-[13.5px] text-[#57534e]">
              Voice or text, solo or with a partner.
            </p>
          </div>

          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <article className="hover-lift-card group relative flex flex-col justify-between rounded-2xl border border-[#e5dfd3] bg-white p-6 hover:border-[#b84a27]/60 focus-within:ring-2 focus-within:ring-[#1d4ed8] focus-within:ring-offset-2 focus-within:ring-offset-[#f7f5f0]">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#b84a27]/10 text-[#b84a27] transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-3">
                    <Users className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="font-mono text-[11px] font-medium text-[#57534e]">
                    2-person · Shared room
                  </span>
                </div>
                <h3 className="mt-4 text-[20px] font-semibold tracking-tight text-[#1a1917]">
                  Invite a peer
                </h3>
                <p className="mt-2 max-w-md text-[14px] leading-relaxed text-[#57534e]">
                  Share a room link with a friend for a live mock interview
                  with a private interviewer guide, shared timer, and
                  architecture canvas.
                </p>
              </div>
              <div className="mt-6">
                <Link
                  href="/new?mode=peer"
                  className="inline-flex items-center rounded-lg bg-[#1a1917] px-4 py-2 text-[13px] font-medium text-white transition-colors duration-150 after:absolute after:inset-0 after:content-[''] group-hover:bg-[#b84a27] focus:outline-none"
                >
                  Create peer room
                </Link>
              </div>
            </article>

            <article className="hover-lift-card group relative flex flex-col justify-between rounded-2xl border border-[#e5dfd3] bg-[#efeae0]/55 p-6 hover:border-[#cfc7b8] hover:bg-[#efeae0]/85 focus-within:ring-2 focus-within:ring-[#1d4ed8] focus-within:ring-offset-2 focus-within:ring-offset-[#f7f5f0]">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#cfc7b8] bg-white text-[#1a1917] transition-transform duration-200 group-hover:scale-110 group-hover:rotate-3">
                    <Mic className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="font-mono text-[11px] font-medium text-[#57534e]">
                    Solo · Voice or text
                  </span>
                </div>
                <h3 className="mt-4 text-[20px] font-semibold tracking-tight text-[#1a1917]">
                  AI interview
                </h3>
                <p className="mt-2 max-w-md text-[14px] leading-relaxed text-[#57534e]">
                  Practice on demand with a role-specific interviewer that probes
                  your reasoning, reviews your code or diagram, and generates a
                  structured report.
                </p>
              </div>
              <div className="mt-6">
                <Link
                  href="/new?mode=ai"
                  className="inline-flex items-center rounded-lg border border-[#cfc7b8] bg-white px-4 py-2 text-[13px] font-medium text-[#1a1917] transition-colors duration-150 after:absolute after:inset-0 after:content-[''] group-hover:border-[#1a1917] group-hover:bg-[#1a1917] group-hover:text-white focus:outline-none"
                >
                  Start AI session
                </Link>
              </div>
            </article>
          </div>
          </div>
        </section>

        {/* Offline Company-Wise Questions */}
        <section
          onPointerMove={handleSectionGridMove}
          className="hover-grid-section scroll-reveal mt-16 border-t border-[#e5dfd3] pt-12"
        >
          <div aria-hidden="true" className="hover-grid-layer" />
          <div className="relative z-10">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-[20px] font-semibold tracking-tight text-[#1a1917]">
                Company-wise coding questions
              </h2>
              <p className="mt-1 text-[14px] text-[#57534e]">
                10,000+ company-tagged problems across 500+ companies, ranked by interview frequency.
              </p>
            </div>
            <Link
              href="/questions"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#cfc7b8] bg-white px-3.5 py-2 text-[13px] font-medium text-[#1a1917] transition-colors duration-150 hover:border-[#a89f8f] hover:bg-[#efeae0]/50"
            >
              Browse all 10,000+ problems
            </Link>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-1.5">
            {HOME_COMPANY_CHIPS.map((c) => {
              const active = selectedCompany === c;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => setSelectedCompany(c)}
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

          {questionsLoading && companyQuestions.length === 0 ? (
            <div className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-[224px] rounded-2xl border border-[#e5dfd3] bg-white/70 p-5"
                />
              ))}
            </div>
          ) : (
            <div className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {companyQuestions.map((q) => (
                <article
                  key={q.slug}
                  className="hover-lift-card group relative flex min-h-[224px] flex-col justify-between rounded-2xl border border-[#e5dfd3] bg-white p-5 hover:border-[#b84a27]/50 focus-within:ring-2 focus-within:ring-[#1d4ed8] focus-within:ring-offset-2 focus-within:ring-offset-[#f7f5f0]"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded border px-2 py-0.5 text-[11px] font-medium ${homeDiffBadge(q.difficulty)}`}
                        >
                          {q.difficulty}
                        </span>
                        <span className="rounded bg-[#f7f5f0] px-2 py-0.5 font-mono text-[11px] font-medium text-[#57534e]">
                          {q.companyFrequency.toFixed(0)}% freq
                        </span>
                        {q.questionId ? (
                          <span className="font-mono text-[11px] text-[#78716c]">
                            #{q.questionId}
                          </span>
                        ) : null}
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-md bg-[#f7f5f0] px-2 py-0.5 font-mono text-[11px] font-medium text-[#57534e]">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        {q.difficulty === "EASY" ? "20m" : q.difficulty === "HARD" ? "45m" : "30m"}
                      </span>
                    </div>

                    <h3 className="mt-3.5 text-[16.5px] font-semibold leading-snug tracking-tight text-[#1a1917]">
                      {q.title}
                    </h3>
                    <p className="mt-1.5 line-clamp-2 text-[13.5px] leading-relaxed text-[#57534e]">
                      {q.preview}
                    </p>

                    {q.topics.length > 0 ? (
                      <div className="mt-3 flex flex-wrap gap-1">
                        {q.topics.slice(0, 3).map((t) => (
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

                  <div className="mt-5 flex items-center justify-between gap-2 border-t border-[#efeae0] pt-3.5">
                    <span className="inline-flex min-w-0 items-center gap-1.5 text-[12px] text-[#57534e]">
                      <CompanyLogo
                        name={selectedCompany !== "all" ? selectedCompany : (q.companies[0] ?? "Company")}
                        size="sm"
                      />
                      <span className="truncate">
                        {selectedCompany !== "all"
                          ? selectedCompany
                          : q.companies.slice(0, 2).join(", ")}
                        {selectedCompany === "all" && q.companies.length > 2
                          ? ` +${q.companies.length - 2}`
                          : ""}
                      </span>
                    </span>

                    <Link
                      href={`/new?mode=ai&track=dsa&question=${encodeURIComponent(q.slug)}`}
                      className="inline-flex shrink-0 items-center rounded-md bg-[#f7f5f0] px-3 py-1.5 text-[12.5px] font-medium text-[#1a1917] transition-colors duration-150 after:absolute after:inset-0 after:content-[''] group-hover:bg-[#b84a27] group-hover:text-white focus:outline-none"
                    >
                      Practice
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
          </div>
        </section>

        {/* Top Companies Directory */}
        {topCompanies.length > 0 ? (
          <section
            id="companies"
            onPointerMove={handleSectionGridMove}
            className="hover-grid-section scroll-reveal mt-16 border-t border-[#e5dfd3] pt-12"
          >
            <div aria-hidden="true" className="hover-grid-layer" />
            <div className="relative z-10">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-[20px] font-semibold tracking-tight text-[#1a1917]">
                  Top hiring companies
                </h2>
                <Link
                  href="/questions"
                  className="text-[13.5px] font-medium text-[#b84a27] hover:underline"
                >
                  View all 500+ companies
                </Link>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                {topCompanies.map((c) => (
                  <Link
                    key={c.name}
                    href={`/questions?company=${encodeURIComponent(c.name)}`}
                    className="hover-lift-card group flex min-h-[164px] flex-col justify-between rounded-2xl border border-[#e5dfd3] bg-white p-6 hover:border-[#b84a27]/50"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="transition-transform duration-200 group-hover:scale-110">
                        <CompanyLogo name={c.name} size="lg" />
                      </div>
                      <span className="rounded-md bg-[#f7f5f0] px-2.5 py-1 font-mono text-[11.5px] font-medium text-[#57534e]">
                        {formatProblemCount(c.count)} problems
                      </span>
                    </div>

                    <div className="mt-5 flex items-baseline justify-between gap-2">
                      <span className="text-[17px] font-semibold tracking-tight text-[#1a1917]">
                        {c.name}
                      </span>
                      <span className="text-[12px] font-medium text-[#b84a27] opacity-0 transition-opacity duration-150 group-hover:opacity-100">
                        Practice
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        ) : null}

        {/* All Practice Tracks — compact index */}
        <section
          id="tracks"
          onPointerMove={handleSectionGridMove}
          className="hover-grid-section scroll-reveal mt-16 border-t border-[#e5dfd3] pt-12"
        >
          <div aria-hidden="true" className="hover-grid-layer" />
          <div className="relative z-10">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-[20px] font-semibold tracking-tight text-[#1a1917]">
              Practice tracks
            </h2>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {TRACKS.map((track) => {
              if (track.comingSoon) {
                // TODO: populate full offline question bank for comingSoon tracks
                return (
                  <div
                    key={track.id}
                    aria-disabled="true"
                    className="flex items-start gap-3.5 rounded-xl border border-dashed border-[#e5dfd3] bg-[#f7f5f0]/70 p-4 opacity-75"
                  >
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#e5dfd3] bg-white text-[#78716c]">
                      <TrackIcon icon={track.icon} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="text-[14px] font-semibold text-[#57534e]">
                          {track.shortTitle}
                        </p>
                        <span className="rounded bg-[#efeae0] px-2 py-0.5 font-mono text-[10.5px] font-medium text-[#57534e]">
                          Coming soon
                        </span>
                      </div>
                      <p className="mt-1 text-[12.5px] leading-relaxed text-[#78716c]">
                        {track.description}
                      </p>
                    </div>
                  </div>
                );
              }

              const href = track.leetcodeCategory
                ? `/questions?category=${encodeURIComponent(track.leetcodeCategory)}`
                : `/new?mode=ai&track=${track.id}`;

              return (
                <Link
                  key={track.id}
                  href={href}
                  className="hover-lift-card group flex items-start gap-3.5 rounded-xl border border-[#e5dfd3] bg-white p-4 hover:border-[#b84a27]/50"
                >
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#e5dfd3] bg-[#f7f5f0] text-[#1a1917] transition-all duration-200 group-hover:scale-110 group-hover:-rotate-3 group-hover:border-[#b84a27] group-hover:bg-[#b84a27] group-hover:text-white">
                    <TrackIcon icon={track.icon} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-[14px] font-semibold text-[#1a1917]">
                        {track.shortTitle}
                      </p>
                      <span className="font-mono text-[11px] text-[#57534e]">
                        {track.offlineCount
                          ? `${formatProblemCount(track.offlineCount)} problems`
                          : `${Math.round(track.durationSec / 60)}m`}
                      </span>
                    </div>
                    <p className="mt-1 text-[12.5px] leading-relaxed text-[#57534e]">
                      {track.description}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
          </div>
        </section>

        {/* Recent sessions */}
        {recent.length > 0 ? (
          <section
            onPointerMove={handleSectionGridMove}
            className="hover-grid-section mt-16 border-t border-[#e5dfd3] pt-12"
          >
            <div aria-hidden="true" className="hover-grid-layer" />
            <div className="relative z-10">
            <div className="flex items-center justify-between pb-3">
              <h2 className="text-[18px] font-semibold tracking-tight text-[#1a1917]">
                Recent sessions
              </h2>
              <Link
                href="/reports"
                className="inline-flex items-center gap-1 text-[13px] font-medium text-[#57534e] transition-colors hover:text-[#1a1917] hover:underline"
              >
                All reports
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
            <ul className="divide-y divide-[#efeae0] rounded-xl border border-[#e5dfd3] bg-white px-4">
              {recent.map((row) => {
                const title = resolveSessionTitle(row.payload);
                const trackTitle = resolveSessionTrackTitle(row.payload);
                const status = resolveSessionStatus(row.payload);
                const href = resolveSessionHref(row.payload);
                return (
                  <li key={row.id}>
                    <Link
                      href={href}
                      className="group flex items-center justify-between gap-3 py-3.5 text-[13px] transition-colors hover:bg-[#f7f5f0]/60"
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <FileText className="h-4 w-4 shrink-0 text-[#78716c]" aria-hidden="true" />
                        <span className="rounded bg-[#efeae0] px-2 py-0.5 text-[11px] font-medium text-[#1a1917]">
                          {trackTitle}
                        </span>
                        <span className="truncate font-medium text-[#1a1917] group-hover:underline">
                          {title}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-3 font-mono text-[11.5px] text-[#57534e]">
                        <span>{row.payload.config.mode.toUpperCase()}</span>
                        <span>{formatClock(row.payload.config.durationSec)}</span>
                        <span
                          className={
                            status === "Completed"
                              ? "font-medium text-[#047857]"
                              : status === "Evaluation failed"
                                ? "font-medium text-[#dc2626]"
                                : "text-[#57534e]"
                          }
                        >
                          {status}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
            </div>
          </section>
        ) : null}

        <footer className="mt-16 border-t border-[#e5dfd3] pt-6">
          <div className="flex flex-wrap items-center justify-between gap-3 text-[12.5px] text-[#57534e]">
            <p>CareerLoop · Deliberate interview practice</p>
            <p>Evidence-first feedback · Voice or text · AI or peer</p>
          </div>
        </footer>
      </div>
    </main>
  );
}

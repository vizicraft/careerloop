"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowUpRight,
  Clock,
  FileText,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { deleteSession, listSessions, type StoredSession } from "@/lib/db";
import { formatClock } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  resolveSessionHref,
  resolveSessionStatus,
  resolveSessionTitle,
  resolveSessionTrackTitle,
  type DisplaySessionStatus,
} from "@/lib/practice/sessionDisplay";

const STATUS_BADGE: Record<DisplaySessionStatus, string> = {
  Completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  "In progress": "bg-blue-50 text-blue-700 border-blue-200",
  Incomplete: "bg-slate-100 text-slate-700 border-slate-200",
  "Evaluation failed": "bg-red-50 text-red-700 border-red-200",
};

export default function ReportsPage() {
  const router = useRouter();
  const [sessions, setSessions] = React.useState<StoredSession[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [filter, setFilter] = React.useState<"all" | DisplaySessionStatus>("all");

  React.useEffect(() => {
    let cancelled = false;
    void listSessions(50).then((rows) => {
      if (!cancelled) {
        setSessions(rows);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleDelete = async (id: string) => {
    await deleteSession(id);
    setSessions((prev) => prev.filter((s) => s.id !== id));
  };

  const handleRetry = (row: StoredSession) => {
    const track = row.payload.config.practiceMeta?.track ?? "system-design";
    const questionId = row.payload.config.practiceMeta?.questionId;
    const params = new URLSearchParams({
      mode: row.payload.config.mode,
      track,
    });
    if (questionId) params.set("question", questionId);
    router.push(`/new?${params.toString()}`);
  };

  const completedCount = sessions.filter(
    (s) => resolveSessionStatus(s.payload) === "Completed",
  ).length;
  const uniqueTracks = new Set(
    sessions.map((s) => resolveSessionTrackTitle(s.payload)),
  ).size;

  const filtered = sessions.filter((s) => {
    if (filter === "all") return true;
    return resolveSessionStatus(s.payload) === filter;
  });

  return (
    <div className="min-h-dvh bg-[#f7f5f0] text-[#1a1917]">
      <header className="sticky top-0 z-30 border-b border-[#e5dfd3] bg-[#f7f5f0]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 sm:px-8 lg:px-12">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[13px] font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Home
            </Link>
            <span className="text-slate-300">/</span>
            <span className="text-[14px] font-semibold text-slate-900">
              Reports &amp; history
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/questions">
              <Button variant="outline" size="sm">
                Question library
              </Button>
            </Link>
            <Link href="/new?mode=ai">
              <Button size="sm">New interview</Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl px-5 py-8 sm:px-8 lg:px-12">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-950">
              Practice history &amp; reports
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Review evidence-based feedback, resume unfinished sessions, or retry questions.
            </p>
          </div>

          {sessions.length > 0 ? (
            <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs text-slate-600 shadow-xs">
              <span>
                <strong className="font-semibold text-slate-900">{completedCount}</strong> completed
              </span>
              <span className="text-slate-300">·</span>
              <span>
                <strong className="font-semibold text-slate-900">{uniqueTracks}</strong> tracks practiced
              </span>
            </div>
          ) : null}
        </div>

        {sessions.length > 0 ? (
          <div className="mb-4 flex flex-wrap gap-2">
            {(["all", "Completed", "In progress", "Incomplete", "Evaluation failed"] as const).map(
              (tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                    filter === tab
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  {tab === "all" ? "All sessions" : tab}
                </button>
              ),
            )}
          </div>
        ) : null}

        {loading ? (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-600">
            Loading your sessions…
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white/80 px-6 py-14 text-center">
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-600">
              <FileText className="h-5 w-5" />
            </div>
            <p className="text-base font-medium text-slate-900">
              Your completed interviews will appear here.
            </p>
            <p className="mt-1 max-w-md text-sm text-slate-600">
              Start an AI or peer practice session to get an evidence-based report tied to your answers.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2.5">
              <Link href="/questions">
                <Button variant="outline">Browse questions</Button>
              </Link>
              <Link href="/new?mode=ai">
                <Button>Start AI practice</Button>
              </Link>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
            {filtered.map((row) => {
              const title = resolveSessionTitle(row.payload);
              const track = resolveSessionTrackTitle(row.payload);
              const status = resolveSessionStatus(row.payload);
              const href = resolveSessionHref(row.payload);
              const dateLabel = new Date(row.updatedAt).toLocaleDateString(undefined, {
                month: "short",
                day: "numeric",
                year: "numeric",
              });

              return (
                <div
                  key={row.id}
                  className="flex flex-col gap-3 p-4 transition-colors hover:bg-slate-50/70 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                        {track}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${STATUS_BADGE[status]}`}
                      >
                        {status}
                      </span>
                      <span className="text-xs text-slate-500">
                        {row.payload.config.mode === "peer" ? "Peer" : "AI"} ·{" "}
                        {row.payload.config.format === "text" ? "Text" : "Voice"}
                      </span>
                    </div>
                    <Link
                      href={href}
                      className="mt-1.5 block truncate text-[15px] font-semibold text-slate-900 hover:underline"
                    >
                      {title}
                    </Link>
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                      <span>{dateLabel}</span>
                      <span className="inline-flex items-center gap-1 font-mono">
                        <Clock className="h-3 w-3" />
                        {formatClock(row.payload.config.durationSec)}
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <Link href={href}>
                      <Button variant="outline" size="sm" className="gap-1">
                        {status === "Completed"
                          ? "View report"
                          : status === "Evaluation failed"
                            ? "Retry evaluation"
                            : "Open"}
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Button>
                    </Link>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleRetry(row)}
                      title="Practice this question again"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Retry</span>
                    </Button>
                    <Button
                      variant="ghost"
                      size="iconSm"
                      onClick={() => void handleDelete(row.id)}
                      aria-label={`Delete ${title}`}
                      className="text-slate-500 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

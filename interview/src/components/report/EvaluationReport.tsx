"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  Flag,
  MessageSquare,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import {
  type DimensionScore,
  type Report,
  type ScoreRow,
  SCORE_LABELS,
} from "@/lib/interview/types";
import {
  fetchStoredReport,
  generateReportFromSession,
} from "@/lib/interview/report";
import { loadSession } from "@/lib/db";
import { useInterviewStore } from "@/store/useInterviewStore";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatClock } from "@/lib/utils";
import {
  resolveSessionTitle,
  resolveSessionTrackTitle,
} from "@/lib/practice/sessionDisplay";
import { QUESTION_BANK } from "@/lib/practice/questions";

function AssessmentBadge({ label }: { label: string }) {
  const tone =
    label === "Strong Practice" || label === "Hire" || label === "Strong Hire"
      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
      : label === "Solid Foundation" || label === "Lean Hire"
        ? "border-blue-200 bg-blue-50 text-blue-800"
        : label === "Incomplete Evidence"
          ? "border-slate-200 bg-slate-100 text-slate-700"
          : "border-amber-200 bg-amber-50 text-amber-800";

  return (
    <div className={`rounded-lg border p-4 ${tone}`}>
      <p className="font-mono text-[11px] uppercase tracking-wider opacity-85">
        Practice assessment
      </p>
      <p className="mt-1 text-lg font-semibold">{label}</p>
    </div>
  );
}

function DimensionsTable({ dimensions }: { dimensions: DimensionScore[] }) {
  return (
    <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
      {dimensions.map((d) => (
        <div key={d.key} className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">{d.label}</h3>
            {d.assessed && d.score !== null ? (
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-semibold text-slate-800">
                {d.score} / 5
              </span>
            ) : (
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                Not assessed
              </span>
            )}
          </div>
          <p className="mt-1.5 text-[13px] leading-relaxed text-slate-700">
            {d.rationale}
          </p>
          {d.assessed && d.evidence && d.evidence !== "Not assessed" ? (
            <div className="mt-2 rounded-md border border-slate-200/80 bg-slate-50 px-3 py-2 text-xs text-slate-700">
              <span className="font-semibold text-slate-800">Evidence: </span>
              “{d.evidence}”
            </div>
          ) : null}
          {d.improvement ? (
            <p className="mt-2 text-xs text-slate-600">
              <span className="font-semibold text-slate-800">Next step: </span>
              {d.improvement}
            </p>
          ) : null}
        </div>
      ))}
    </div>
  );
}

function LegacyScoreTable({ scores }: { scores: ScoreRow[] }) {
  return (
    <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
      {scores.map((s) => (
        <div key={s.key} className="flex items-start justify-between gap-4 p-4">
          <div>
            <p className="text-sm font-semibold text-slate-900">
              {SCORE_LABELS[s.key] ?? s.key}
            </p>
            <p className="mt-1 text-[13px] text-slate-600">{s.rationale}</p>
          </div>
          <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-semibold text-slate-800">
            {s.score} / 5
          </span>
        </div>
      ))}
    </div>
  );
}

export function EvaluationReportView({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const storeConfig = useInterviewStore((s) => s.config);
  const storeTurns = useInterviewStore((s) => s.turns);
  const storeEvaluationError = useInterviewStore((s) => s.evaluationError);

  const [report, setReport] = React.useState<Report | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [generating, setGenerating] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [showTranscript, setShowTranscript] = React.useState(false);
  const [reportedIssue, setReportedIssue] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const saved = await loadSession(sessionId);
      if (cancelled) return;
      if (saved) {
        useInterviewStore.getState().hydrate(saved);
        if (saved.report) {
          setReport(saved.report);
          setError(null);
        } else if (saved.evaluationError) {
          setError(saved.evaluationError);
        } else {
          const r = await fetchStoredReport(sessionId);
          if (!cancelled && r) setReport(r);
        }
      }
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [sessionId]);

  const handleGenerate = async () => {
    setGenerating(true);
    setError(null);
    const result = await generateReportFromSession(sessionId);
    setGenerating(false);
    if (result) {
      setReport(result);
    } else {
      const latestError = useInterviewStore.getState().evaluationError;
      setError(
        latestError || "We couldn't evaluate this session reliably. Please retry.",
      );
    }
  };

  const handleRetryQuestion = () => {
    const track = report?.track ?? storeConfig?.practiceMeta?.track ?? "system-design";
    const questionId = report?.questionId ?? storeConfig?.practiceMeta?.questionId;
    const params = new URLSearchParams({
      mode: storeConfig?.mode ?? "ai",
      track,
    });
    if (questionId) params.set("question", questionId);
    router.push(`/new?${params.toString()}`);
  };

  const handlePracticeSimilar = () => {
    const track = report?.track ?? storeConfig?.practiceMeta?.track ?? "system-design";
    const currentQ = report?.questionId ?? storeConfig?.practiceMeta?.questionId;
    const candidates = QUESTION_BANK.filter(
      (q) => q.track === track && q.id !== currentQ,
    );
    const nextQ = candidates[0];
    if (nextQ) {
      router.push(`/new?mode=ai&track=${track}&question=${nextQ.id}`);
    } else {
      router.push(`/questions`);
    }
  };

  const handleSaveJson = () => {
    if (!report) return;
    const blob = new Blob([JSON.stringify(report, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `careerloop-report-${sessionId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleReportIncorrect = () => {
    setReportedIssue(true);
    try {
      const existing = JSON.parse(
        window.localStorage.getItem("careerloop_eval_flags") ?? "[]",
      ) as unknown[];
      existing.push({
        sessionId,
        track: report?.track ?? storeConfig?.practiceMeta?.track,
        questionId: report?.questionId ?? storeConfig?.practiceMeta?.questionId,
        ts: Date.now(),
      });
      window.localStorage.setItem("careerloop_eval_flags", JSON.stringify(existing));
    } catch {
      /* ignore */
    }
  };

  const sessionState = useInterviewStore.getState();
  const persistedSnapshot = storeConfig
    ? {
        config: storeConfig,
        status: sessionState.status,
        startedAt: sessionState.startedAt,
        pausedElapsedSec: sessionState.pausedElapsedSec,
        phase: sessionState.phase,
        milestones: sessionState.milestones,
        decisionLog: sessionState.decisionLog,
        directive: sessionState.directive,
        turns: storeTurns,
        graph: { nodes: [], edges: [] },
        updatedAt: 0,
      }
    : null;

  const displayTitle =
    report?.questionTitle ??
    (persistedSnapshot ? resolveSessionTitle(persistedSnapshot) : "Practice session");
  const displayTrack =
    persistedSnapshot
      ? resolveSessionTrackTitle(persistedSnapshot)
      : report?.track ?? "Interview";
  const assessmentLabel =
    report?.practiceAssessment ?? report?.hireSignal ?? "Practice Assessment";
  const activeError = error ?? storeEvaluationError;

  return (
    <div className="min-h-dvh bg-[linear-gradient(180deg,#f8fafc_0%,#f1f5f9_100%)] text-slate-900">
      <header className="border-b border-slate-200/80 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/reports"
            className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[13px] font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All reports
          </Link>
          <div className="flex items-center gap-2">
            {report ? (
              <Button variant="outline" size="sm" onClick={handleSaveJson}>
                <Download className="h-3.5 w-3.5" />
                Save report
              </Button>
            ) : null}
            <Button size="sm" onClick={handleRetryQuestion}>
              <RotateCcw className="h-3.5 w-3.5" />
              Retry question
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        {loading ? (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-600">
            Loading report…
          </div>
        ) : !report ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-xs">
            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-amber-50 text-amber-700">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h1 className="text-lg font-semibold text-slate-900">
              {activeError
                ? "We couldn't evaluate this session reliably. Please retry."
                : "Report not generated yet"}
            </h1>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
              {activeError
                ? "The session context or evaluator returned an error, so we avoided showing an unreliable score."
                : "Generate an evidence-based practice report from your session transcript and work."}
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2.5">
              <Button onClick={handleGenerate} disabled={generating}>
                {generating ? "Evaluating…" : "Retry evaluation"}
              </Button>
              <Link href="/reports">
                <Button variant="outline">Back to reports</Button>
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* A. Session summary */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="flex flex-wrap items-center gap-2">
                <Badge>{displayTrack}</Badge>
                {storeConfig?.durationSec ? (
                  <span className="font-mono text-xs text-slate-500">
                    {formatClock(storeConfig.durationSec)}
                  </span>
                ) : null}
                <span className="text-xs text-slate-500">
                  Completed on{" "}
                  {new Date(report.generatedAt).toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </span>
              </div>
              <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">
                {displayTitle}
              </h1>

              {/* B. Overall assessment */}
              <div className="mt-5 grid gap-4 sm:grid-cols-[220px_1fr]">
                <AssessmentBadge label={assessmentLabel} />
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                  <p className="font-mono text-[11px] uppercase tracking-wider text-slate-500">
                    Summary
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-800">
                    {report.summary}
                  </p>
                </div>
              </div>

              <p className="mt-3 text-xs text-slate-500">
                {report.disclaimer ??
                  "Practice assessment generated by AI from your session evidence. Not an official hiring decision."}
              </p>
            </section>

            {/* C. Track-specific scorecard */}
            <section className="space-y-3">
              <h2 className="text-base font-semibold text-slate-900">
                {displayTrack} scorecard
              </h2>
              {report.dimensions && report.dimensions.length > 0 ? (
                <DimensionsTable dimensions={report.dimensions} />
              ) : (
                <LegacyScoreTable scores={report.scores ?? []} />
              )}
            </section>

            {/* D. Observed facts vs AI suggestions */}
            <section className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Observed facts
                </h2>
                <ul className="mt-3 space-y-2 text-[13px] leading-relaxed text-slate-700">
                  {(report.observedFacts?.length
                    ? report.observedFacts
                    : report.strengths.map((s) =>
                        s.evidence ? `${s.point} (“${s.evidence}”)` : s.point,
                      )
                  ).map((fact, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600" />
                      <span>{fact}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Sparkles className="h-4 w-4 text-blue-600" />
                  AI suggestions
                </h2>
                <div className="mt-3 space-y-3">
                  {(report.aiSuggestions?.length
                    ? report.aiSuggestions
                    : report.weaknesses.map((w) => ({
                        label: w.point,
                        detail: w.evidence ? `Observed: “${w.evidence}”` : "",
                        trySaying: undefined,
                      }))
                  ).map((sug, idx) => (
                    <div key={idx} className="rounded-lg bg-slate-50 p-3 text-[13px]">
                      <p className="font-semibold text-slate-900">{sug.label}</p>
                      {sug.detail ? (
                        <p className="mt-1 text-slate-700">{sug.detail}</p>
                      ) : null}
                      {sug.trySaying ? (
                        <p className="mt-1.5 border-l-2 border-blue-500 pl-2.5 text-xs italic text-slate-700">
                          Try saying: “{sug.trySaying}”
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* System design architecture critique ONLY for system-design */}
            {report.architectureCritique &&
            (report.track === "system-design" || !report.track) ? (
              <section className="rounded-xl border border-slate-200 bg-white p-5">
                <h2 className="text-sm font-semibold text-slate-900">
                  Architecture critique
                </h2>
                <p className="mt-1.5 text-[13px] leading-relaxed text-slate-700">
                  {report.architectureCritique.summary}
                </p>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Missing components
                    </p>
                    <ul className="mt-1.5 space-y-1 text-[13px] text-slate-700">
                      {report.architectureCritique.missingComponents.length > 0 ? (
                        report.architectureCritique.missingComponents.map((m, i) => (
                          <li key={i}>• {m}</li>
                        ))
                      ) : (
                        <li className="text-slate-500">None flagged</li>
                      )}
                    </ul>
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Risks
                    </p>
                    <ul className="mt-1.5 space-y-1 text-[13px] text-slate-700">
                      {report.architectureCritique.risks.length > 0 ? (
                        report.architectureCritique.risks.map((r, i) => (
                          <li key={i}>• {r}</li>
                        ))
                      ) : (
                        <li className="text-slate-500">None flagged</li>
                      )}
                    </ul>
                  </div>
                </div>
              </section>
            ) : null}

            {/* E. Next actions */}
            <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-center gap-2">
                <Button onClick={handleRetryQuestion}>
                  <RotateCcw className="h-3.5 w-3.5" />
                  Retry this question
                </Button>
                <Button variant="outline" onClick={handlePracticeSimilar}>
                  Practice a similar question
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setShowTranscript((v) => !v)}
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  {showTranscript ? "Hide transcript" : "Review transcript"}
                </Button>
              </div>

              <Button
                variant="ghost"
                size="sm"
                onClick={handleReportIncorrect}
                disabled={reportedIssue}
                className="text-slate-600"
              >
                <Flag className="h-3.5 w-3.5" />
                {reportedIssue
                  ? "Feedback logged — thank you"
                  : "Report an incorrect evaluation"}
              </Button>
            </section>

            {showTranscript ? (
              <section className="rounded-xl border border-slate-200 bg-white p-5">
                <h2 className="mb-3 text-sm font-semibold text-slate-900">
                  Session transcript
                </h2>
                {storeTurns.length === 0 ? (
                  <p className="text-xs text-slate-500">No transcript recorded.</p>
                ) : (
                  <div className="space-y-3">
                    {storeTurns.map((t) => (
                      <div key={t.id} className="text-[13px]">
                        <span className="font-mono text-[11px] font-semibold uppercase text-slate-500">
                          {t.speaker}:{" "}
                        </span>
                        <span className="text-slate-800">{t.text}</span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            ) : null}
          </div>
        )}
      </main>
    </div>
  );
}

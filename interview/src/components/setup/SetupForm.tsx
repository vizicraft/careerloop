"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Loader2,
  MessageSquare,
  Mic,
  Shuffle,
  Sparkles,
  Users,
} from "lucide-react";
import { PracticeModal } from "@/components/practice/PracticeModal";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { saveSession } from "@/lib/db";
import { NETFLIX, SCENARIO_POOL } from "@/lib/interview/scenarios";
import type { InterviewerGuide, InterviewMode } from "@/lib/interview/types";
import {
  getDefaultQuestionForTrack,
  getQuestionById,
  getQuestionsForTrack,
  type PracticeQuestion,
} from "@/lib/practice/questions";
import { getTrack, TRACKS, type PracticeTrack } from "@/lib/practice/types";
import { toPersisted, useInterviewStore } from "@/store/useInterviewStore";
import { cn, shortId } from "@/lib/utils";

export function SetupForm({
  initialMode,
  initialTrack,
  initialQuestionId,
}: {
  initialMode: InterviewMode;
  initialTrack?: string;
  initialQuestionId?: string;
}) {
  const router = useRouter();
  const init = useInterviewStore((s) => s.init);
  const setGuide = useInterviewStore((s) => s.setGuide);

  const initialQ = getQuestionById(initialQuestionId);
  const resolvedInitialTrack = initialQ?.track ?? getTrack(initialTrack).id;

  const [mode, setMode] = React.useState<InterviewMode>(initialMode);
  const [track, setTrack] = React.useState<PracticeTrack>(resolvedInitialTrack);
  const [questionId, setQuestionId] = React.useState<string>(
    initialQ?.id ?? getDefaultQuestionForTrack(resolvedInitialTrack).id,
  );
  const [duration, setDuration] = React.useState<number>(
    initialQ?.durationMin ?? Math.round(getTrack(resolvedInitialTrack).durationSec / 60),
  );
  const [format, setFormat] = React.useState<"voice" | "text">("voice");
  const [hintsEnabled, setHintsEnabled] = React.useState(true);
  const [trackPickerOpen, setTrackPickerOpen] = React.useState(false);
  const [starting, setStarting] = React.useState(false);
  const [remoteQuestion, setRemoteQuestion] = React.useState<PracticeQuestion | null>(null);
  const [walletState, setWalletState] = React.useState<{
    loaded: boolean;
    authenticated: boolean;
    totalCredits: number;
    dailyFree: number;
    paid: number;
    loginUrl: string;
    rechargeUrl: string;
  }>({
    loaded: false,
    authenticated: false,
    totalCredits: 0,
    dailyFree: 0,
    paid: 0,
    loginUrl: "https://www.careerloop.co.in/login",
    rechargeUrl: "https://www.careerloop.co.in/account#wallet",
  });
  const [walletError, setWalletError] = React.useState<{
    message: string;
    actionUrl?: string;
    actionLabel?: string;
  } | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    async function syncWallet() {
      const res = await fetch("/api/wallet", { cache: "no-store" }).catch(() => null);
      if (!res || !res.ok || cancelled) return;
      const data = (await res.json()) as {
        authenticated?: boolean;
        wallet?: { total_credits: number; daily_free_credits: number; paid_credits: number } | null;
        loginUrl?: string;
        rechargeUrl?: string;
      };
      if (cancelled) return;
      setWalletState({
        loaded: true,
        authenticated: Boolean(data.authenticated),
        totalCredits: data.wallet?.total_credits ?? 0,
        dailyFree: data.wallet?.daily_free_credits ?? 0,
        paid: data.wallet?.paid_credits ?? 0,
        loginUrl: data.loginUrl || "https://www.careerloop.co.in/login",
        rechargeUrl: data.rechargeUrl || "https://www.careerloop.co.in/account#wallet",
      });
    }
    void syncWallet();
    return () => {
      cancelled = true;
    };
  }, []);

  React.useEffect(() => {
    if (!initialQuestionId || initialQ) return;
    let cancelled = false;
    void fetch(`/api/leetcode/questions/${encodeURIComponent(initialQuestionId)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { question?: PracticeQuestion } | null) => {
        if (!cancelled && data?.question) {
          setRemoteQuestion(data.question);
          setTrack("dsa");
          setQuestionId(data.question.id);
          setDuration(data.question.durationMin);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [initialQuestionId, initialQ]);

  const selectedTrack = getTrack(track);
  const trackQuestions = React.useMemo(() => {
    const base = getQuestionsForTrack(track);
    if (remoteQuestion && track === "dsa" && !base.some((q) => q.id === remoteQuestion.id)) {
      return [remoteQuestion, ...base];
    }
    return base;
  }, [track, remoteQuestion]);
  const selectedQuestion =
    (remoteQuestion && remoteQuestion.id === questionId ? remoteQuestion : undefined) ??
    getQuestionById(questionId) ??
    getDefaultQuestionForTrack(track);

  const recommendedMinutes =
    selectedQuestion?.durationMin ?? Math.round(selectedTrack.durationSec / 60);
  const durationOptions = React.useMemo(
    () =>
      Array.from(new Set([recommendedMinutes, 10, 20, 30, 45])).sort(
        (a, b) => a - b,
      ),
    [recommendedMinutes],
  );

  const handleSelectTrack = (nextTrack: PracticeTrack) => {
    setTrack(nextTrack);
    const defaultQ = getDefaultQuestionForTrack(nextTrack);
    setQuestionId(defaultQ.id);
    setDuration(defaultQ.durationMin);
  };

  const handleSurpriseQuestion = () => {
    if (trackQuestions.length <= 1) return;
    const others = trackQuestions.filter((q) => q.id !== selectedQuestion.id);
    const pick = others[Math.floor(Math.random() * others.length)] ?? trackQuestions[0];
    if (pick) {
      setQuestionId(pick.id);
      setDuration(pick.durationMin);
    }
  };

  const start = async () => {
    setStarting(true);
    setWalletError(null);
    if (
      typeof document !== "undefined" &&
      !document.fullscreenElement &&
      document.documentElement.requestFullscreen
    ) {
      void document.documentElement.requestFullscreen().catch(() => {});
    }
    try {
      const id = crypto.randomUUID();
      const consumeRes = await fetch("/api/wallet/consume", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          interviewId: id,
          mode,
          track: mode === "peer" ? "system-design" : track,
          questionId: selectedQuestion.id,
        }),
      });
      if (!consumeRes.ok) {
        const errData = (await consumeRes.json().catch(() => ({}))) as {
          error?: string;
          code?: string;
          loginUrl?: string;
          rechargeUrl?: string;
        };
        if (consumeRes.status === 402 || errData.code === "INSUFFICIENT_CREDITS") {
          if (document.fullscreenElement) {
            void document.exitFullscreen().catch(() => {});
          }
          window.location.href = errData.rechargeUrl || walletState.rechargeUrl;
          return;
        }
        if (document.fullscreenElement) {
          void document.exitFullscreen().catch(() => {});
        }
        setWalletError({
          message: errData.error || "Unable to verify wallet credits.",
          actionUrl:
            errData.code === "UNAUTHENTICATED"
              ? errData.loginUrl || walletState.loginUrl
              : errData.rechargeUrl || walletState.rechargeUrl,
          actionLabel:
            errData.code === "UNAUTHENTICATED"
              ? "Sign in on CareerLoop"
              : "Recharge Wallet",
        });
        setStarting(false);
        return;
      }
      const consumeData = (await consumeRes.json().catch(() => ({}))) as {
        wallet?: { total_credits: number; daily_free_credits: number; paid_credits: number };
      };
      if (consumeData.wallet) {
        setWalletState((prev) => ({
          ...prev,
          totalCredits: consumeData.wallet!.total_credits,
          dailyFree: consumeData.wallet!.daily_free_credits,
          paid: consumeData.wallet!.paid_credits,
        }));
      }
      let scenarioId =
        track === "system-design" &&
        SCENARIO_POOL.some((s) => s.id === selectedQuestion.id)
          ? selectedQuestion.id
          : NETFLIX.id;
      let guide: InterviewerGuide | null = null;

      if (mode === "peer") {
        const res = await fetch("/api/interview/select", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        });
        if (res.ok) {
          const data = (await res.json()) as {
            guide?: InterviewerGuide & { scenarioId?: string };
          };
          if (data.guide?.scenarioId) {
            scenarioId = data.guide.scenarioId;
            guide = {
              focusAreas: data.guide.focusAreas ?? [],
              probeQuestions: data.guide.probeQuestions ?? [],
              redFlags: data.guide.redFlags ?? [],
              timeline: data.guide.timeline ?? [],
            };
          }
        }
      }

      init({
        id,
        mode,
        scenarioId,
        durationSec: duration * 60,
        format: format === "text" ? "text" : "voice",
        roomCode: mode === "peer" ? shortId() : undefined,
        practiceMeta: {
          track: mode === "peer" ? "system-design" : track,
          targetRole: selectedTrack.title,
          questionId:
            mode === "peer" ? scenarioId : selectedQuestion.id,
          questionTitle:
            mode === "peer"
              ? (SCENARIO_POOL.find((s) => s.id === scenarioId)?.title ?? NETFLIX.title)
              : selectedQuestion.title,
          questionPrompt:
            mode === "peer"
              ? (SCENARIO_POOL.find((s) => s.id === scenarioId)?.prompt ?? NETFLIX.prompt)
              : selectedQuestion.prompt,
          rubric:
            mode === "peer"
              ? (SCENARIO_POOL.find((s) => s.id === scenarioId)?.rubric ?? NETFLIX.rubric)
              : selectedQuestion.rubric,
          hintsEnabled,
          difficulty: selectedQuestion.difficulty,
        },
        createdAt: Date.now(),
      });
      if (guide) setGuide(guide);

      const persisted = toPersisted(useInterviewStore.getState());
      if (persisted) await saveSession(persisted);

      if (mode === "ai") {
        router.push(`/practice/session/${track}/${id}`);
      } else {
        router.push(`/interview/${id}`);
      }
    } catch (error) {
      console.error(error);
      toast({
        variant: "error",
        title: "Could not create the session",
        description: "Check your connection and try again.",
      });
      setStarting(false);
    }
  };

  const summaryTitle =
    mode === "peer" ? "System Design (Random / Matched)" : selectedQuestion.title;
  const summaryTrack = mode === "peer" ? "Peer System Design" : selectedTrack.shortTitle;
  const summaryFormat =
    mode === "peer" ? "Voice" : format === "text" ? "Text" : "Voice";

  return (
    <main className="flex min-h-dvh flex-col bg-[#f7f5f0] text-[#1a1917]">
      <div className="mx-auto w-full max-w-2xl px-6 py-8">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-md py-1.5 text-xs font-medium text-[#57534e] transition-colors hover:text-[#1a1917]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to home
          </Link>
          <Link
            href="/questions"
            className="text-xs font-medium text-[#b84a27] hover:underline"
          >
            Browse all questions
          </Link>
        </div>

        <h1 className="mt-5 text-2xl font-semibold tracking-tight text-[#1a1917]">
          Set up your practice session
        </h1>
        <p className="mt-1 text-sm text-[#57534e]">
          Choose your mode, question, and settings. Your timer will not start until you click Begin.
        </p>

        {/* Step 1: Practice mode */}
        <section className="mt-8">
          <StepHeading number="Step 1" title="Choose practice mode" />
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <SelectCard
              active={mode === "ai"}
              onClick={() => setMode("ai")}
              icon={<Sparkles className="h-4 w-4 text-blue-600" />}
              title="AI interviewer"
              description="Practice right now with an AI interviewer tailored to your chosen track and question."
            />
            <SelectCard
              active={mode === "peer"}
              onClick={() => setMode("peer")}
              icon={<Users className="h-4 w-4 text-slate-700" />}
              title="Peer interview"
              description="Invite a friend via a room link to run a live mock interview with shared canvas and guide."
            />
          </div>
        </section>

        {/* Step 2: Question */}
        <section className="mt-8">
          <div className="flex items-center justify-between">
            <StepHeading number="Step 2" title="Choose question" />
            {mode === "ai" && trackQuestions.length > 1 ? (
              <button
                type="button"
                onClick={handleSurpriseQuestion}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
              >
                <Shuffle className="h-3 w-3" />
                Surprise me
              </button>
            ) : null}
          </div>

          {mode === "ai" ? (
            <div className="mt-3 space-y-3">
              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-2xs">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                    Track
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900">
                    {selectedTrack.title}
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setTrackPickerOpen(true)}
                >
                  Change track
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
                <label
                  htmlFor="question-select"
                  className="block text-[11px] font-medium uppercase tracking-wider text-slate-500"
                >
                  Selected question
                </label>
                <select
                  id="question-select"
                  value={selectedQuestion.id}
                  onChange={(e) => {
                    const q = getQuestionById(e.target.value);
                    if (q) {
                      setQuestionId(q.id);
                      setDuration(q.durationMin);
                    }
                  }}
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-900 focus:border-slate-400 focus:bg-white focus:outline-none"
                >
                  {trackQuestions.map((q) => (
                    <option key={q.id} value={q.id}>
                      {q.title} ({q.difficulty} · {q.durationMin} min)
                    </option>
                  ))}
                </select>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  {selectedQuestion.nonSpoilerPreview}
                </p>
              </div>
            </div>
          ) : (
            <div className="mt-3 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
              <p className="text-sm font-semibold text-slate-900">
                System design scenario ({SCENARIO_POOL.length} in pool)
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                A scenario and private interviewer guide are prepared when you create the room. Share the invite link with your peer once inside.
              </p>
            </div>
          )}
        </section>

        {/* Step 3: Settings */}
        <section className="mt-8">
          <StepHeading number="Step 3" title="Choose settings" />

          <div className="mt-3 space-y-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-800">
                  Duration
                </span>
                <span className="text-xs text-slate-500">
                  Recommended for this question: {recommendedMinutes} min
                </span>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {durationOptions.map((mins) => {
                  const active = duration === mins;
                  return (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => setDuration(mins)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-xs font-medium transition-colors",
                        active
                          ? "border-blue-600 bg-blue-50 text-blue-900"
                          : "border-slate-200 bg-white text-slate-700 hover:border-slate-300",
                      )}
                    >
                      {active ? <Check className="h-3 w-3 text-blue-600" /> : null}
                      {mins} min
                    </button>
                  );
                })}
              </div>
            </div>

            {mode === "ai" ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <SelectCard
                  active={format === "voice"}
                  onClick={() => setFormat("voice")}
                  icon={<Mic className="h-4 w-4 text-slate-700" />}
                  title="Voice conversation"
                  description="Speak naturally with live captions and a mic check before starting."
                />
                <SelectCard
                  active={format === "text"}
                  onClick={() => setFormat("text")}
                  icon={<MessageSquare className="h-4 w-4 text-slate-700" />}
                  title="Text only"
                  description="Type your responses without microphone access or voice models."
                />
              </div>
            ) : null}

            {mode === "ai" && selectedQuestion.hintsAvailable ? (
              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-2xs">
                <div>
                  <p className="text-xs font-semibold text-slate-900">
                    Hints during session
                  </p>
                  <p className="text-xs text-slate-500">
                    Allow viewing progressive hints if you get stuck.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={hintsEnabled}
                  onClick={() => setHintsEnabled((v) => !v)}
                  className={cn(
                    "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors",
                    hintsEnabled
                      ? "border-blue-600 bg-blue-600"
                      : "border-slate-300 bg-slate-200",
                  )}
                >
                  <span
                    className={cn(
                      "inline-block h-4 w-4 rounded-full bg-white shadow-xs transition-transform",
                      hintsEnabled ? "translate-x-5" : "translate-x-1",
                    )}
                  />
                </button>
              </div>
            ) : null}
          </div>
        </section>

        {/* Step 4: Review and start */}
        <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <StepHeading number="Step 4" title="Review and start" />
          <p className="mt-2.5 text-sm font-semibold text-slate-950">
            {summaryTrack} · {summaryTitle} · {summaryFormat} · {duration} min
          </p>
          <p className="mt-1 text-xs text-slate-600">
            {mode === "peer"
              ? "Your timer starts only after your peer joins and you begin the interview."
              : format === "text"
                ? "Text-only mode: no microphone permission will be requested. Your timer starts when you click Begin."
                : "Your microphone and speaker check runs first; your timer starts when you begin."}
          </p>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
            <span className="text-slate-700">
              Cost: <strong className="font-semibold text-slate-900">$1</strong> per interview
              {walletState.loaded && walletState.authenticated ? (
                <>
                  {" · "}Balance:{" "}
                  <strong className="font-semibold text-slate-900">
                    ${walletState.totalCredits}
                  </strong>{" "}
                  <span className="text-slate-500">
                    (${walletState.dailyFree} daily + ${walletState.paid} paid)
                  </span>
                </>
              ) : walletState.loaded ? (
                <span className="text-slate-500"> · Sign in required</span>
              ) : null}
            </span>
            <a
              href={
                walletState.loaded && !walletState.authenticated
                  ? walletState.loginUrl
                  : walletState.rechargeUrl
              }
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-blue-600 hover:underline"
            >
              {walletState.loaded && !walletState.authenticated
                ? "Sign in"
                : "Recharge"}
            </a>
          </div>

          {walletError ? (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
              <span>{walletError.message}</span>
              {walletError.actionUrl ? (
                <a
                  href={walletError.actionUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-red-900 underline"
                >
                  {walletError.actionLabel}
                </a>
              ) : null}
            </div>
          ) : null}

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <Link href="/">
              <Button variant="outline" disabled={starting}>
                Back
              </Button>
            </Link>
            <Button size="lg" onClick={start} disabled={starting}>
              {starting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Preparing session…
                </>
              ) : mode === "peer" ? (
                "Create peer room"
              ) : (
                "Continue to interview"
              )}
            </Button>
          </div>
        </section>
      </div>

      <PracticeModal
        open={trackPickerOpen}
        onClose={() => setTrackPickerOpen(false)}
        title="Choose a practice track"
        eyebrow="Tracks"
        width="lg"
      >
        <div className="grid gap-2.5 sm:grid-cols-2">
          {TRACKS.map((t) => {
            const active = t.id === track;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  handleSelectTrack(t.id);
                  setTrackPickerOpen(false);
                }}
                className={cn(
                  "flex items-start justify-between rounded-lg border p-3 text-left transition-colors",
                  active
                    ? "border-blue-600 bg-blue-50/60"
                    : "border-slate-200 bg-white hover:border-slate-300",
                )}
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">{t.title}</p>
                  <p className="mt-0.5 text-xs text-slate-600">{t.description}</p>
                </div>
                {active ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" /> : null}
              </button>
            );
          })}
        </div>
      </PracticeModal>
    </main>
  );
}

function StepHeading({ number, title }: { number: string; title: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="rounded bg-slate-200/80 px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-700">
        {number}
      </span>
      <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
    </div>
  );
}

function SelectCard({
  active,
  onClick,
  icon,
  title,
  description,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "relative flex flex-col items-start rounded-xl border p-4 text-left transition-all",
        active
          ? "border-blue-600 bg-blue-50/50 ring-1 ring-blue-600"
          : "border-slate-200 bg-white hover:border-slate-300",
      )}
    >
      <div className="flex w-full items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {icon}
          <span className="text-sm font-semibold text-slate-950">{title}</span>
        </div>
        {active ? (
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-white">
            <Check className="h-3 w-3" />
          </span>
        ) : (
          <span className="h-5 w-5 rounded-full border border-slate-300" />
        )}
      </div>
      <p className="mt-2 text-xs leading-relaxed text-slate-600">
        {description}
      </p>
    </button>
  );
}

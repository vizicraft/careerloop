"use client";

import * as React from "react";
import { LiveTranscriptPanel } from "@/components/interviewer/LiveTranscriptPanel";
import { AiOrb } from "@/components/practice/AiOrb";
import { SessionBottomBar } from "@/components/practice/SessionBottomBar";
import { IntegrationCheckScreen } from "@/components/ui/IntegrationCheckScreen";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useInterviewSession } from "@/lib/hooks/useInterviewSession";
import {
  VOICE_STAGE_QUESTION_BANK,
  VOICE_STAGE_QUESTIONS,
  type PracticeTrack,
} from "@/lib/practice/types";

interface VoiceStageWorkspaceProps {
  id: string;
  track: PracticeTrack;
  role?: string;
}

export function VoiceStageWorkspace({ id, track, role }: VoiceStageWorkspaceProps) {
  const s = useInterviewSession(id);
  const [questionIndex, setQuestionIndex] = React.useState(0);
  const [overrideQuestion, setOverrideQuestion] = React.useState<string | null>(null);
  const [feedbackOpen, setFeedbackOpen] = React.useState(false);
  const [feedback, setFeedback] = React.useState("");
  const [feedbackSent, setFeedbackSent] = React.useState(false);
  const bank = VOICE_STAGE_QUESTION_BANK[track] ?? [
    VOICE_STAGE_QUESTIONS[track] ?? "Walk me through your approach.",
  ];

  const interviewerTurns = s.turns.filter((t) => t.speaker === "interviewer");
  const latest = interviewerTurns[interviewerTurns.length - 1];
  const question =
    overrideQuestion ||
    latest?.spokenText ||
    latest?.text ||
    s.config?.practiceMeta?.questionPrompt ||
    VOICE_STAGE_QUESTIONS[track] ||
    bank[0];

  const nextQuestion = () => {
    const next = (questionIndex + 1) % bank.length;
    setQuestionIndex(next);
    setOverrideQuestion(bank[next]);
    s.engineRef.current?.interrupt();
  };

  if (s.loading || !s.config) {
    return (
      <div className="flex h-screen items-center justify-center font-mono text-[11px] text-slate-500">
        Loading session…
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-background">
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-line px-5">
        <span className="text-[14px] font-semibold tracking-tight text-slate-900">CareerLoop</span>
        <button
          type="button"
          onClick={() => {
            setFeedbackSent(false);
            setFeedbackOpen(true);
          }}
          className="rounded-full border border-line px-3 py-1.5 text-[11px] text-slate-500 transition hover:border-line-strong hover:bg-slate-100 hover:text-slate-900"
        >
          Send feedback
        </button>
      </header>

      <main className="relative flex min-h-0 flex-1 flex-col lg:flex-row">
        <div className="relative z-10 flex min-h-0 flex-1 flex-col items-center justify-center px-6 text-center">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
            The interviewer asks…
          </p>
          <h1 className="mt-5 max-w-2xl text-[28px] font-medium leading-tight tracking-tight text-slate-900 md:text-[38px]">
            {question}
          </h1>
          {role ? (
            <p className="mt-3 font-mono text-[10px] uppercase tracking-wider text-muted">
              Target role · {role}
            </p>
          ) : null}

          <button
            type="button"
            onClick={() => {
              if (!s.begun) {
                s.begin();
                return;
              }
              if (s.speechState === "listening") s.engineRef.current?.interrupt();
              else s.engineRef.current?.beginPTT();
            }}
            aria-label="Speak answer"
            className="mt-10 rounded-full outline-none focus-visible:ring-1 focus-visible:ring-zinc-500"
          >
            <AiOrb
              active={s.begun}
              speaking={s.speechState === "speaking" || s.speechState === "listening"}
              level={s.micLevel}
              size="hero"
            />
          </button>
          <p className="mt-5 font-mono text-[10px] text-muted">
            {!s.begun
              ? "Click the mic to enable your microphone and begin"
              : s.speechState === "listening"
                ? "Listening — click to stop"
                : s.speechState === "speaking"
                  ? "Interviewer speaking — click to interrupt"
                  : "Click to answer"}
          </p>
          {s.tentative ? (
            <p className="mt-4 max-w-xl text-[12px] italic text-slate-500">{s.tentative}</p>
          ) : null}
        </div>

        <LiveTranscriptPanel
          turns={s.turns}
          tentative={s.tentative}
          className="h-[32vh] shrink-0 border-t border-line lg:h-auto lg:w-[320px] lg:border-t-0 lg:border-l"
        />
      </main>

      <SessionBottomBar
        remainingSec={s.remaining || s.config.durationSec}
        onSubmit={() => void s.handleEnd()}
        variant="voice"
        showSubmit={false}
        center={
          <>
            <button
              type="button"
              onClick={nextQuestion}
              className="rounded-full border border-line px-3 py-1.5 text-[11px] text-slate-500 transition hover:border-line-strong hover:text-slate-900"
            >
              Try a different question
            </button>
            <Button variant="subtle" size="sm" onClick={() => void s.handleEnd()}>
              Submit interview
            </Button>
          </>
        }
      />

      {!s.begun ? (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-lg border border-line-strong bg-panel-2 p-5 text-center shadow-2xl shadow-slate-900/15">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-slate-500">
              Practice with AI
            </p>
            <h2 className="mt-2 text-[18px] font-medium tracking-tight text-slate-900">
              {question}
            </h2>
            <p className="mt-2 text-[12px] leading-relaxed text-slate-500">
              A {s.config.durationSec / 60}-minute voice conversation. Speak naturally; the
              interviewer will follow up and provide feedback when you submit.
            </p>
            <Button size="lg" className="mt-5 w-full" onClick={s.begin}>
              Enable mic &amp; begin
            </Button>
          </div>
        </div>
      ) : null}

      {s.showCheck ? (
        <IntegrationCheckScreen
          onDone={() => s.setShowCheck(false)}
          onSwitchToText={s.switchToText}
        />
      ) : null}

      <Dialog
        open={feedbackOpen}
        onOpenChange={setFeedbackOpen}
        title="Send feedback"
        description="Tell us what felt wrong or missing in this session. Feedback is saved locally in this browser."
        footer={
          feedbackSent ? (
            <Button onClick={() => setFeedbackOpen(false)}>Done</Button>
          ) : (
            <>
              <Button variant="ghost" onClick={() => setFeedbackOpen(false)}>
                Cancel
              </Button>
              <Button
                disabled={!feedback.trim()}
                onClick={() => {
                  try {
                    const existing = JSON.parse(
                      window.localStorage.getItem("careerloop-feedback") ?? "[]",
                    ) as unknown[];
                    existing.push({
                      track,
                      sessionId: id,
                      message: feedback.trim(),
                      at: Date.now(),
                    });
                    window.localStorage.setItem(
                      "careerloop-feedback",
                      JSON.stringify(existing),
                    );
                  } catch {
                    window.localStorage.setItem(
                      "careerloop-feedback",
                      JSON.stringify([
                        { track, sessionId: id, message: feedback.trim(), at: Date.now() },
                      ]),
                    );
                  }
                  setFeedback("");
                  setFeedbackSent(true);
                }}
              >
                Submit feedback
              </Button>
            </>
          )
        }
      >
        {feedbackSent ? (
          <p className="text-[12px] text-emerald-700">Thanks — your feedback was saved.</p>
        ) : (
          <textarea
            autoFocus
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            rows={5}
            placeholder="What could be better?"
            aria-label="Feedback"
            className="w-full rounded-md border border-line-strong bg-panel px-3 py-2 text-[12px] text-slate-900 outline-none placeholder:text-slate-400 focus:border-slate-400"
          />
        )}
      </Dialog>
    </div>
  );
}

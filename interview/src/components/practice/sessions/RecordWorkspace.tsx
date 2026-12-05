"use client";

import * as React from "react";
import { Mic, Square } from "lucide-react";
import { LiveTranscriptPanel } from "@/components/interviewer/LiveTranscriptPanel";
import { AiOrb } from "@/components/practice/AiOrb";
import { SessionBottomBar } from "@/components/practice/SessionBottomBar";
import { IntegrationCheckScreen } from "@/components/ui/IntegrationCheckScreen";
import { Button } from "@/components/ui/button";
import { useInterviewSession } from "@/lib/hooks/useInterviewSession";
import {
  VOICE_STAGE_QUESTION_BANK,
  VOICE_STAGE_QUESTIONS,
  type PracticeTrack,
} from "@/lib/practice/types";
import { cn } from "@/lib/utils";

interface RecordWorkspaceProps {
  id: string;
  track: PracticeTrack;
  role?: string;
}

export function RecordWorkspace({ id, track, role }: RecordWorkspaceProps) {
  const s = useInterviewSession(id);
  const [answer, setAnswer] = React.useState("");
  const [recording, setRecording] = React.useState(false);
  const [submitted, setSubmitted] = React.useState(false);

  const bank = VOICE_STAGE_QUESTION_BANK[track] ?? [
    VOICE_STAGE_QUESTIONS[track] ?? "Walk me through your approach.",
  ];
  const question = s.config?.practiceMeta?.questionPrompt ?? bank[0];
  const isTextMode = s.config?.format === "text";

  if (s.loading || !s.config) {
    return (
      <div className="flex h-screen items-center justify-center font-mono text-[11px] text-slate-500">
        Loading session…
      </div>
    );
  }

  const toggleRecording = () => {
    if (!s.begun) {
      s.begin();
      return;
    }
    if (recording) {
      s.engineRef.current?.endPTT();
      setRecording(false);
    } else {
      s.engineRef.current?.beginPTT();
      setRecording(true);
    }
  };

  const submitAnswer = () => {
    const text = answer.trim();
    if (!text) return;
    s.engineRef.current?.submitCandidateText(text);
    setAnswer("");
    setSubmitted(true);
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-background">
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-line px-5">
        <span className="text-[14px] font-semibold tracking-tight text-slate-900">CareerLoop</span>
        <span className="font-mono text-[9.5px] uppercase tracking-wider text-muted">
          Recorded answer
        </span>
      </header>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <main className="flex min-w-0 flex-1 flex-col overflow-y-auto px-6 py-8 lg:px-12">
          <div className="max-w-2xl">
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
              Your question
            </p>
            <h1 className="mt-4 text-[24px] font-medium leading-snug tracking-tight text-slate-900 md:text-[30px]">
              {question}
            </h1>
            {role ? (
              <p className="mt-2 font-mono text-[10px] uppercase tracking-wider text-muted">
                Target role · {role}
              </p>
            ) : null}

            <div className="mt-8 rounded-xl border border-line-strong bg-panel-2 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[12px] font-semibold text-slate-800">
                  {isTextMode ? "Write your answer" : "Record or write your answer"}
                </p>
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      "rounded px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider",
                      isTextMode
                        ? "bg-blue-50 text-blue-700"
                        : "bg-slate-100 text-slate-700",
                    )}
                  >
                    {isTextMode ? "Text mode" : "Voice mode"}
                  </span>
                  {!isTextMode ? (
                    <button
                      type="button"
                      onClick={s.switchToText}
                      className="text-[11px] font-medium text-slate-600 hover:text-slate-900 hover:underline"
                    >
                      Switch to text
                    </button>
                  ) : null}
                </div>
              </div>

              {!isTextMode ? (
                <div className="mt-5 flex items-center gap-4">
                  <button
                    type="button"
                    onClick={toggleRecording}
                    aria-label={recording ? "Stop recording" : "Start recording"}
                    className={cn(
                      "flex h-11 w-11 items-center justify-center rounded-full border transition",
                      recording
                        ? "border-red-500/50 bg-red-600/15 text-red-600"
                        : "border-line-strong bg-slate-100 text-slate-700 hover:border-slate-300",
                    )}
                  >
                    {recording ? (
                      <Square className="h-4 w-4 fill-current" />
                    ) : (
                      <Mic className="h-4 w-4" />
                    )}
                  </button>
                  <div>
                    <p className="text-[12px] text-slate-700">
                      {recording ? "Recording…" : "Ready to record"}
                    </p>
                    <p className="mt-0.5 font-mono text-[10px] text-muted">
                      {recording ? "Click square to stop" : "Click the mic to start"}
                    </p>
                  </div>
                  <div className="ml-auto">
                    <AiOrb active={s.begun} speaking={recording} level={s.micLevel} />
                  </div>
                </div>
              ) : null}

              <div className={isTextMode ? "mt-3" : "mt-5"}>
                <label htmlFor="written-answer" className="text-[11.5px] text-slate-600">
                  {isTextMode ? "Your response" : "Or write your answer"}
                </label>
                <textarea
                  id="written-answer"
                  value={answer}
                  onChange={(e) => {
                    setAnswer(e.target.value);
                    setSubmitted(false);
                  }}
                  rows={7}
                  placeholder="Structure your answer: context, action, result…"
                  className="mt-2 w-full resize-none rounded-lg border border-line bg-panel px-3 py-2.5 text-[12.5px] leading-relaxed text-slate-800 outline-none placeholder:text-slate-400 focus:border-slate-400"
                />
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <Button
                    onClick={submitAnswer}
                    disabled={!answer.trim() || s.speechState === "thinking"}
                  >
                    {s.speechState === "thinking" ? "Sending…" : "Send answer"}
                  </Button>
                  {s.speechState === "thinking" ? (
                    <span className="font-mono text-[11px] text-blue-700">
                      Interviewer is thinking…
                    </span>
                  ) : submitted ? (
                    <span className="font-mono text-[11px] text-emerald-700">
                      Answer saved &amp; sent to interviewer
                    </span>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        </main>

        <LiveTranscriptPanel
          turns={s.turns}
          tentative={s.tentative}
          className="h-[32vh] shrink-0 border-t border-line lg:h-auto lg:w-[300px] lg:border-t-0 lg:border-l"
        />
      </div>

      <SessionBottomBar
        remainingSec={s.remaining || s.config.durationSec}
        onSubmit={() => void s.handleEnd()}
      />

      {!s.begun ? (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-lg border border-line-strong bg-panel-2 p-5 text-center shadow-2xl shadow-slate-900/15">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-slate-500">
              Practice with AI · {isTextMode ? "Text mode" : "Voice mode"}
            </p>
            <h2 className="mt-2 text-[18px] font-medium tracking-tight text-slate-900">
              {question}
            </h2>
            <p className="mt-2 text-[12px] leading-relaxed text-slate-600">
              {isTextMode
                ? `Write your ${Math.round(s.config.durationSec / 60)}-minute response in text mode. Your timer starts when you click Begin.`
                : `Record a ${Math.round(s.config.durationSec / 60)}-minute response and get structured feedback when you submit.`}
            </p>
            <Button size="lg" className="mt-5 w-full" onClick={s.begin}>
              {isTextMode ? "Begin interview" : "Enable mic & begin"}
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
    </div>
  );
}

"use client";

import * as React from "react";
import { CircleStop, Pause, Play } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { PHASE_LABEL, type PhaseKey } from "@/lib/interview/fsm";
import { formatClock } from "@/lib/utils";
import type { SessionStatus } from "@/lib/interview/types";

export function TopControlBar({
  remainingSec,
  phase,
  status,
  ttfaMs,
  roleLine,
  title = "System Design Interview",
  modeLabel,
  formatLabel,
  connectionStatus,
  onSwitchToText,
  onPause,
  onResume,
  onEnd,
}: {
  remainingSec: number;
  phase: PhaseKey;
  status: SessionStatus;
  ttfaMs: number | null;
  roleLine: string;
  title?: string;
  modeLabel?: string;
  formatLabel?: string;
  connectionStatus?: string;
  onSwitchToText?: () => void;
  onPause: () => void;
  onResume: () => void;
  onEnd: () => void;
}) {
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const live = status === "live";
  const ready = status === "ready";
  const oneMinWarning = live && remainingSec > 0 && remainingSec <= 60;
  const fiveMinWarning = live && remainingSec > 60 && remainingSec <= 300;

  return (
    <header className="flex min-h-12 shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-b border-line bg-panel px-3 py-2 md:h-12 md:flex-nowrap md:py-0">
      <div className="flex min-w-0 items-center gap-2.5">
        <Badge
          className={
            live
              ? "border-emerald-500/30 text-emerald-700"
              : ready
                ? "border-blue-500/30 text-blue-700"
                : "border-line text-slate-600"
          }
        >
          <span
            className={
              live
                ? "h-1.5 w-1.5 rounded-full bg-emerald-600 animate-live"
                : ready
                  ? "h-1.5 w-1.5 rounded-full bg-blue-600"
                  : "h-1.5 w-1.5 rounded-full bg-slate-400"
            }
          />
          {live ? "Running" : ready ? "Ready" : status === "paused" ? "Paused" : "Ended"}
        </Badge>
        <span className="truncate font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-800">
          {title}
        </span>
        {modeLabel || formatLabel ? (
          <span className="hidden rounded border border-line bg-slate-50 px-2 py-0.5 font-mono text-[10px] text-slate-600 sm:inline">
            {[modeLabel, formatLabel].filter(Boolean).join(" · ")}
          </span>
        ) : null}
        <span className="hidden truncate text-[11px] text-slate-500 lg:inline">
          {roleLine}
        </span>
      </div>

      <div className="flex items-center gap-2.5">
        <span
          className={`font-mono text-[15px] font-semibold tabular-nums tracking-tight ${
            oneMinWarning
              ? "text-red-600"
              : fiveMinWarning
                ? "text-amber-600"
                : "text-slate-900"
          }`}
        >
          {formatClock(remainingSec)}
        </span>
        {oneMinWarning ? (
          <span className="rounded bg-red-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-red-700">
            1m left
          </span>
        ) : fiveMinWarning ? (
          <span className="rounded bg-amber-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-700">
            5m left
          </span>
        ) : null}
        <span className="rounded border border-line bg-panel px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-slate-600">
          {PHASE_LABEL[phase]}
        </span>
        {connectionStatus ? (
          <span className="hidden rounded border border-line bg-slate-50 px-2 py-0.5 font-mono text-[10px] text-slate-600 md:inline">
            {connectionStatus}
          </span>
        ) : null}
      </div>

      <div className="ml-auto flex items-center gap-2 md:ml-0">
        {onSwitchToText && formatLabel === "Voice" ? (
          <Button variant="ghost" size="sm" onClick={onSwitchToText}>
            Switch to text
          </Button>
        ) : null}
        <span className="hidden rounded border border-line bg-panel px-2 py-0.5 font-mono text-[10px] tracking-tight text-slate-500 xl:inline">
          TTFA: {ttfaMs ? `${ttfaMs}ms` : "—"}
        </span>
        {status === "paused" ? (
          <Button variant="subtle" size="sm" onClick={onResume}>
            <Play className="h-3 w-3" />
            Resume
          </Button>
        ) : (
          <Button
            variant="subtle"
            size="sm"
            onClick={onPause}
            disabled={!live}
          >
            <Pause className="h-3 w-3" />
            Pause
          </Button>
        )}
        <Button
          variant="destructive"
          size="sm"
          onClick={() => setConfirmOpen(true)}
        >
          <CircleStop className="h-3 w-3" />
          End interview
        </Button>
      </div>

      <Dialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="End the interview?"
        description="The session will stop, the transcript is sealed, and the evaluator will generate a debrief report. This cannot be undone."
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmOpen(false)}>
              Keep going
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                setConfirmOpen(false);
                onEnd();
              }}
            >
              End & evaluate
            </Button>
          </>
        }
      />
    </header>
  );
}

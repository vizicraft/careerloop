"use client";

import * as React from "react";
import { TranscriptFeed } from "@/components/interviewer/TranscriptFeed";
import type { Turn } from "@/lib/interview/types";
import { cn } from "@/lib/utils";

/**
 * Persistent live transcript used across the AI practice workspaces.
 * The conversation stays on screen instead of being hidden behind a tab.
 */
export function LiveTranscriptPanel({
  turns,
  tentative,
  className,
}: {
  turns: Turn[];
  tentative?: string;
  className?: string;
}) {
  return (
    <section className={cn("flex min-h-0 flex-col bg-panel", className)}>
      <div className="flex h-10 shrink-0 items-center gap-2 border-b border-line px-3">
        <span
          className="h-1.5 w-1.5 animate-live rounded-full bg-red-600"
          aria-hidden="true"
        />
        <p className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
          Live transcript
        </p>
      </div>
      <TranscriptFeed turns={turns} tentative={tentative} />
    </section>
  );
}

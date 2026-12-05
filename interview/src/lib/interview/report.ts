"use client";

import { serializeCanvasForLLM } from "@/lib/canvas/serializeCanvas";
import { loadSession, saveSession } from "@/lib/db";
import { elapsedSeconds, toPersisted, useInterviewStore } from "@/store/useInterviewStore";
import type { Report } from "@/lib/interview/types";

export async function fetchStoredReport(sessionId: string) {
  const session = await loadSession(sessionId);
  return session?.report ?? null;
}

/**
 * Generate the debrief report for a session directly from the local
 * transcript + final canvas. Returns null when there is no session or the
 * API call fails.
 */
export async function generateReportFromSession(
  sessionId: string,
): Promise<Report | null> {
  const state = useInterviewStore.getState();
  const payload = toPersisted(state);
  if (!payload) return null;

  const turns = state.turns
    .filter((t) => t.text.trim())
    .map((t) => ({
      speaker: t.speaker,
      text: t.interrupted ? (t.spokenText ?? t.text) : t.text,
      interrupted: t.interrupted,
    }));

  try {
    const track = payload.config.practiceMeta?.track ?? "system-design";
    const canvasSummary =
      track === "system-design"
        ? serializeCanvasForLLM(payload.graph, null)
        : undefined;

    const res = await fetch("/api/interview/report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scenarioId: payload.config.scenarioId,
        turns,
        decisionLog: payload.decisionLog,
        canvasSummary,
        elapsedSec: elapsedSeconds(state),
        track,
        questionId: payload.config.practiceMeta?.questionId,
        questionTitle: payload.config.practiceMeta?.questionTitle,
        questionPrompt: payload.config.practiceMeta?.questionPrompt,
        rubric: payload.config.practiceMeta?.rubric,
        code: state.code || payload.code,
        codeLanguage: state.codeLanguage || payload.codeLanguage,
      }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      throw new Error(data?.error ?? "We couldn't evaluate this session reliably. Please retry.");
    }
    const data = (await res.json()) as { report: Report };
    const report = data.report;
    useInterviewStore.getState().setEvaluationError(null);
    useInterviewStore.getState().setReport(report);
    useInterviewStore.getState().setStatus("completed");
    await saveSession(toPersisted(useInterviewStore.getState()));
    return report;
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "We couldn't evaluate this session reliably. Please retry.";
    console.error("[report] evaluation failed for session", sessionId, error);
    useInterviewStore.getState().setEvaluationError(message);
    useInterviewStore.getState().setStatus("evaluation_failed");
    await saveSession(toPersisted(useInterviewStore.getState()));
    return null;
  }
}

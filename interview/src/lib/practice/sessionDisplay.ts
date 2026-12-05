import type { PersistedSession } from "@/lib/interview/types";
import { getScenario } from "@/lib/interview/scenarios";
import { getTrack } from "@/lib/practice/types";
import { getQuestionById } from "@/lib/practice/questions";

export type DisplaySessionStatus =
  | "Completed"
  | "In progress"
  | "Incomplete"
  | "Evaluation failed";

export function resolveSessionTitle(session: PersistedSession): string {
  const meta = session.config.practiceMeta;
  if (meta?.questionTitle) return meta.questionTitle;
  const question = getQuestionById(meta?.questionId);
  if (question) return question.title;
  const track = meta?.track;
  if (track && track !== "system-design") {
    return `${getTrack(track).title} practice`;
  }
  return getScenario(session.config.scenarioId).title;
}

export function resolveSessionTrackTitle(session: PersistedSession): string {
  const track = session.config.practiceMeta?.track ?? "system-design";
  return getTrack(track).shortTitle;
}

export function resolveSessionStatus(session: PersistedSession): DisplaySessionStatus {
  if (session.status === "evaluation_failed" || session.evaluationError) {
    return "Evaluation failed";
  }
  if (session.status === "completed") {
    return session.report ? "Completed" : "Evaluation failed";
  }
  if (session.turns.length === 0 && !session.code?.trim()) {
    return "Incomplete";
  }
  return "In progress";
}

export function resolveSessionHref(session: PersistedSession): string {
  const id = session.config.id;
  if (session.status === "completed" || session.status === "evaluation_failed") {
    return `/report/${id}`;
  }
  const track = session.config.practiceMeta?.track;
  if (session.config.mode === "ai" && track && track !== "system-design") {
    return `/practice/session/${track}/${id}`;
  }
  return `/interview/${id}`;
}

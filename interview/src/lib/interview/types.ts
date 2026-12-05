import type { CanvasGraph } from "@/lib/canvas/types";
import type {
  PhaseKey,
} from "./fsm";
import type {
  MilestoneKey,
  MilestoneStatus,
} from "./scenarios";

export type Speaker = "interviewer" | "candidate" | "system";
export type InterviewMode = "ai" | "peer";
export type SessionStatus = "ready" | "live" | "paused" | "completed" | "evaluation_failed";
export type SpeechState =
  | "idle"
  | "listening"
  | "transcribing"
  | "thinking"
  | "speaking";

export interface Turn {
  id: string;
  speaker: Speaker;
  text: string;
  /** What was actually spoken before a barge-in, if truncated. */
  spokenText?: string;
  interrupted?: boolean;
  ts: number;
  pending?: boolean;
}

export interface InterviewerGuide {
  focusAreas: string[];
  probeQuestions: string[];
  redFlags: string[];
  timeline: string[];
}

export interface SessionConfig {
  id: string;
  mode: InterviewMode;
  scenarioId: string;
  durationSec: number;
  format: "voice" | "text";
  role?: "interviewer" | "candidate";
  roomCode?: string;
  practiceMeta?: {
    track?: string;
    focusArea?: string;
    targetRole?: string;
    questionId?: string;
    questionTitle?: string;
    questionPrompt?: string;
    rubric?: string[];
    hintsEnabled?: boolean;
    difficulty?: string;
  };
  createdAt: number;
}

export interface ScoreRow {
  key:
    | "requirements"
    | "highLevel"
    | "scalability"
    | "dataModeling"
    | "communication";
  score: number;
  rationale: string;
}

export interface DimensionScore {
  key: string;
  label: string;
  score: number | null;
  assessed: boolean;
  rationale: string;
  evidence: string;
  improvement: string;
}

export interface Report {
  track?: string;
  questionId?: string;
  questionTitle?: string;
  practiceAssessment?:
    | "Strong Practice"
    | "Solid Foundation"
    | "Developing"
    | "Needs More Practice"
    | "Incomplete Evidence";
  /** @deprecated Legacy field kept only for reading old stored reports. */
  hireSignal?:
    | "Strong No Hire"
    | "No Hire"
    | "Lean Hire"
    | "Hire"
    | "Strong Hire";
  summary: string;
  dimensions?: DimensionScore[];
  scores: ScoreRow[];
  observedFacts?: string[];
  aiSuggestions?: {
    label: string;
    detail: string;
    trySaying?: string;
  }[];
  strengths: { point: string; evidence: string }[];
  weaknesses: { point: string; evidence: string }[];
  architectureCritique?: {
    summary: string;
    missingComponents: string[];
    risks: string[];
  };
  disclaimer?: string;
  generatedAt: number;
}

export interface PersistedSession {
  config: SessionConfig;
  status: SessionStatus;
  startedAt: number | null;
  pausedElapsedSec: number;
  phase: PhaseKey;
  milestones: Record<MilestoneKey, MilestoneStatus>;
  decisionLog: string;
  directive: string;
  turns: Turn[];
  graph: CanvasGraph;
  code?: string;
  codeLanguage?: "javascript" | "python" | "cpp";
  interviewerGuide?: InterviewerGuide;
  report?: Report;
  evaluationError?: string;
  updatedAt: number;
}

export const SCORE_LABELS: Record<ScoreRow["key"], string> = {
  requirements: "Requirements & Scope",
  highLevel: "High-Level Architecture",
  scalability: "Scalability & Bottlenecks",
  dataModeling: "Data Modeling & Storage",
  communication: "Communication & Trade-offs",
};

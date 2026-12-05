import "server-only";

import type { FsmSnapshot, PhaseKey } from "@/lib/interview/fsm";
import type { Scenario } from "@/lib/interview/scenarios";
import type { PracticeQuestion } from "@/lib/practice/questionTypes";
import type { PracticeTrack } from "@/lib/practice/types";

export type PersonaId =
  | "collaborative-mentor"
  | "rigorous-bar-raiser"
  | "minimalist-observer";

export interface PersonaConfig {
  id: PersonaId;
  label: string;
  toneInstruction: string;
  complimentStyle: string;
  probingStyle: string;
}

export interface TagModifier {
  id: string;
  label: string;
  probeHints: string[];
  redFlags: string[];
}

export interface InterviewProfile {
  id: PracticeTrack | "system-design-legacy";
  title: string;
  defaultPersona: PersonaId;
  roleTitle: string;
  allowedTools: ("canvas" | "code" | "sql" | "voice")[];
  phaseGuidance: Partial<Record<PhaseKey, string>>;
  coreRules: string[];
}

export interface ComposeTurnPromptInput {
  track?: string;
  persona?: PersonaId;
  tags?: string[];
  phase: PhaseKey;
  format?: "voice" | "text";
  scenario?: Scenario;
  question?: PracticeQuestion;
  questionTitle?: string;
  questionPrompt?: string;
  fsmState: FsmSnapshot;
  directive?: string;
}

import type { PracticeTrack } from "./types";
import {
  TRACK_SCORECARD_CRITERIA,
  type DsaTestCase,
  type PracticeQuestion,
  type QuestionDifficulty,
  type ScorecardCriterion,
} from "./questionTypes";
import { DSA_QUESTIONS } from "./modules/dsa";
import { BEHAVIORAL_QUESTIONS } from "./modules/behavioral";
import { SYSTEM_DESIGN_QUESTIONS } from "./modules/system-design";
import { SQL_QUESTIONS } from "./modules/sql";
import { FRONTEND_QUESTIONS } from "./modules/frontend";
import { PM_QUESTIONS } from "./modules/product-management";
import { ML_QUESTIONS } from "./modules/machine-learning";
import { DS_QUESTIONS } from "./modules/data-science";
import { DEVOPS_QUESTIONS } from "./modules/devops";
import { IB_QUESTIONS } from "./modules/investment-banking";

export {
  TRACK_SCORECARD_CRITERIA,
  type DsaTestCase,
  type PracticeQuestion,
  type QuestionDifficulty,
  type ScorecardCriterion,
};

export const QUESTION_MODULES: Record<PracticeTrack, PracticeQuestion[]> = {
  dsa: DSA_QUESTIONS,
  behavioral: BEHAVIORAL_QUESTIONS,
  "system-design": SYSTEM_DESIGN_QUESTIONS,
  sql: SQL_QUESTIONS,
  frontend: FRONTEND_QUESTIONS,
  "product-management": PM_QUESTIONS,
  "machine-learning": ML_QUESTIONS,
  "data-science": DS_QUESTIONS,
  devops: DEVOPS_QUESTIONS,
  "investment-banking": IB_QUESTIONS,
};

export const QUESTION_BANK: PracticeQuestion[] = [
  ...DSA_QUESTIONS,
  ...BEHAVIORAL_QUESTIONS,
  ...SYSTEM_DESIGN_QUESTIONS,
  ...SQL_QUESTIONS,
  ...FRONTEND_QUESTIONS,
  ...PM_QUESTIONS,
  ...ML_QUESTIONS,
  ...DS_QUESTIONS,
  ...DEVOPS_QUESTIONS,
  ...IB_QUESTIONS,
];

export function getQuestionById(id: string | undefined): PracticeQuestion | undefined {
  if (!id) return undefined;
  return QUESTION_BANK.find((q) => q.id === id);
}

export function getDefaultQuestionForTrack(track: PracticeTrack): PracticeQuestion {
  return QUESTION_MODULES[track]?.[0] ?? QUESTION_BANK[0];
}

export function getQuestionsForTrack(track: PracticeTrack): PracticeQuestion[] {
  return QUESTION_MODULES[track] ?? [];
}

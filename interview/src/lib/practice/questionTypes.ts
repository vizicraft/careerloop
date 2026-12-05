import type { PracticeTrack } from "./types";

export type QuestionDifficulty = "beginner" | "intermediate" | "advanced";

export interface ScorecardCriterion {
  key: string;
  label: string;
  description: string;
}

export interface DsaTestCase {
  id: string;
  label: string;
  inputDescription: string;
  expectedDescription: string;
  /** Values for Linked List Cycle or array-based runners */
  values?: number[];
  pos?: number;
  target?: number;
  expected?: unknown;
  hidden?: boolean;
}

export interface PracticeQuestion {
  id: string;
  title: string;
  track: PracticeTrack;
  difficulty: QuestionDifficulty;
  durationMin: number;
  supportedModes: ("ai" | "peer")[];
  skills: string[];
  companyStyle?: string;
  nonSpoilerPreview: string;
  prompt: string;
  /** Tailored per-question system prompt instructions for the AI interviewer. */
  interviewerPrompt?: string;
  /** Tailored per-question evaluation instructions for the AI report generator. */
  reportPrompt?: string;
  /** Specific follow-up questions the interviewer should probe on. */
  followUpProbes?: string[];
  hintsAvailable: boolean;
  hints: string[];
  reportCovers: string[];
  rubric: string[];
  scorecardCriteria: ScorecardCriterion[];
  starterCode?: {
    javascript: string;
    python: string;
  };
  referenceSolution?: {
    javascript: string;
    python: string;
  };
  testCases?: DsaTestCase[];
  exampleTestcases?: string;
  sqlSchema?: string;
}

export const TRACK_SCORECARD_CRITERIA: Record<PracticeTrack, ScorecardCriterion[]> = {
  dsa: [
    { key: "correctness", label: "Correctness", description: "Solution handles standard and edge cases accurately" },
    { key: "approach", label: "Approach & Algorithm", description: "Choice of data structures and algorithmic strategy" },
    { key: "complexity", label: "Time & Space Complexity", description: "Accurate Big-O analysis and optimal bounds" },
    { key: "edgeCases", label: "Edge Cases", description: "Handling empty, single-element, or boundary inputs" },
    { key: "explanation", label: "Explanation", description: "Clarity in walking through logic and trade-offs" },
  ],
  behavioral: [
    { key: "situation", label: "Situation & Context", description: "Clear framing of the problem, team, and stakes" },
    { key: "action", label: "Individual Action", description: "Specific steps you personally took, not just 'we'" },
    { key: "outcome", label: "Outcome & Impact", description: "Concrete results or measurable impact" },
    { key: "reflection", label: "Reflection", description: "What you learned or would do differently" },
    { key: "communication", label: "Communication", description: "Structured, concise, and direct storytelling" },
  ],
  "system-design": [
    { key: "requirements", label: "Requirements & Scope", description: "Functional/non-functional clarity and scale math" },
    { key: "highLevel", label: "High-Level Architecture", description: "End-to-end component topology and data flow" },
    { key: "scalability", label: "Scalability & Bottlenecks", description: "Caching, sharding, replication, and failure modes" },
    { key: "dataModeling", label: "Data Modeling & Storage", description: "Schema, storage choices, and consistency trade-offs" },
    { key: "communication", label: "Communication & Trade-offs", description: "Articulating why one option beats another" },
  ],
  sql: [
    { key: "correctness", label: "Query Correctness", description: "Produces accurate results matching the prompt" },
    { key: "joinsGrouping", label: "Joins & Aggregation", description: "Proper JOIN types, GROUP BY, and window functions" },
    { key: "edgeCases", label: "Nulls & Edge Cases", description: "Handles NULLs, ties, and empty sets safely" },
    { key: "optimization", label: "Query Optimization", description: "Indexing, scan avoidance, and execution plan awareness" },
    { key: "explanation", label: "Explanation", description: "Clear walkthrough of query logic" },
  ],
  "product-management": [
    { key: "userEmpathy", label: "User & Problem Framing", description: "Identifying target users and core pain points" },
    { key: "creativity", label: "Solution Breadth", description: "Distinct, well-reasoned product concepts" },
    { key: "prioritization", label: "Prioritization", description: "Clear criteria for MVP scope and trade-offs" },
    { key: "metrics", label: "Metrics & Success", description: "North star, guardrails, and diagnostic metrics" },
    { key: "communication", label: "Structured Communication", description: "Top-down clarity and adaptability" },
  ],
  frontend: [
    { key: "architecture", label: "Component Architecture", description: "Clean boundaries, state ownership, and APIs" },
    { key: "performance", label: "Rendering & Performance", description: "Memoization, virtualization, bundle & CWV awareness" },
    { key: "stateData", label: "State & Data Fetching", description: "Caching, optimistic updates, and race conditions" },
    { key: "accessibility", label: "Accessibility & UX", description: "Keyboard, ARIA, focus, and error states" },
    { key: "communication", label: "Communication", description: "Clear trade-off reasoning" },
  ],
  "machine-learning": [
    { key: "framing", label: "Problem Framing", description: "Translating product goals to ML objective & baseline" },
    { key: "dataFeatures", label: "Data & Features", description: "Feature engineering, leakage prevention, and labels" },
    { key: "modeling", label: "Modeling & Training", description: "Architecture choices, loss functions, and trade-offs" },
    { key: "evaluation", label: "Evaluation & Production", description: "Offline/online metrics, drift, and serving latency" },
    { key: "communication", label: "Communication", description: "Clear rationale for design choices" },
  ],
  "data-science": [
    { key: "framing", label: "Metric & Hypothesis Framing", description: "Defining clear hypotheses and primary metrics" },
    { key: "methodology", label: "Statistical Methodology", description: "Experiment design, power, and bias control" },
    { key: "edgeCases", label: "Pitfalls & Guardrails", description: "Novelty effects, interference, and Simpson's paradox" },
    { key: "interpretation", label: "Decision & Interpretation", description: "Translating findings into product decisions" },
    { key: "communication", label: "Communication", description: "Clarity for technical and non-technical stakeholders" },
  ],
  devops: [
    { key: "reliability", label: "Reliability & Resilience", description: "Failover, redundancy, and blast-radius control" },
    { key: "automation", label: "CI/CD & Automation", description: "Safe rollouts, canaries, and rollback mechanics" },
    { key: "observability", label: "Observability", description: "SLIs/SLOs, logs, metrics, and distributed tracing" },
    { key: "incident", label: "Incident Response", description: "Triage, root-cause analysis, and prevention" },
    { key: "communication", label: "Communication", description: "Clear operational trade-offs" },
  ],
  "investment-banking": [
    { key: "valuation", label: "Valuation Mechanics", description: "DCF, comps, precedent transactions accuracy" },
    { key: "accounting", label: "Accounting & Statements", description: "Three-statement linkages and cash flow intuition" },
    { key: "dealJudgment", label: "Deal & Market Judgment", description: "Capital structure, LBO drivers, and risk" },
    { key: "precision", label: "Quantitative Precision", description: "Clean math and sensitivity awareness" },
    { key: "communication", label: "Executive Presence", description: "Concise, structured financial reasoning" },
  ],
};

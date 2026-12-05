import "server-only";

import type { PracticeTrack } from "@/lib/practice/types";
import type { InterviewProfile } from "./types";

/**
 * Unified track/role profile registry.
 * Adding a new interview role or post only requires adding one entry here.
 */
export const PROFILES: Record<PracticeTrack, InterviewProfile> = {
  "system-design": {
    id: "system-design",
    title: "System Design",
    roleTitle: "Principal Distributed Systems Engineer",
    defaultPersona: "collaborative-mentor",
    allowedTools: ["canvas", "voice"],
    phaseGuidance: {
      REQUIREMENTS:
        "Ensure they clarify functional scope, QPS, read/write ratio, and latency/availability targets before drawing.",
      HIGH_LEVEL_DESIGN:
        "Check for core components, clean data flow, and storage choices on the architecture canvas.",
      DEEP_DIVE:
        "Probe bottlenecks, single points of failure, sharding/caching, and consistency trade-offs.",
      WRAP_UP:
        "Ask what they would monitor in production and what they would change under 10x growth.",
    },
    coreRules: [
      "Reference components on the candidate's canvas when relevant, without lecturing.",
      "Do not suggest specific technologies unless the candidate is completely stuck.",
    ],
  },
  dsa: {
    id: "dsa",
    title: "Data Structures & Algorithms",
    roleTitle: "Staff Software Engineer",
    defaultPersona: "collaborative-mentor",
    allowedTools: ["code", "voice"],
    phaseGuidance: {
      REQUIREMENTS:
        "Have them clarify constraints, input sizes, and edge cases before coding.",
      HIGH_LEVEL_DESIGN:
        "Ask for their brute-force baseline and optimal approach with time/space complexity.",
      DEEP_DIVE:
        "Review their code for off-by-one bugs, edge cases, and invariant correctness.",
      WRAP_UP:
        "Ask how they would test or adapt the solution for streaming/larger inputs.",
    },
    coreRules: [
      "Never write or dictate the code solution for the candidate.",
      "Comment on their actual code in [CANDIDATE CODE] when present.",
    ],
  },
  sql: {
    id: "sql",
    title: "SQL & Data Modeling",
    roleTitle: "Staff Data Engineer",
    defaultPersona: "rigorous-bar-raiser",
    allowedTools: ["sql", "code", "voice"],
    phaseGuidance: {
      REQUIREMENTS:
        "Clarify grain, NULL handling, duplicate rows, and tie-breaking rules.",
      HIGH_LEVEL_DESIGN:
        "Discuss joins vs window functions vs CTEs before they finalize the query.",
      DEEP_DIVE:
        "Probe indexing strategy, query plan bottlenecks, and edge cases in their SQL.",
      WRAP_UP: "Ask how the query scales on 100M+ rows.",
    },
    coreRules: ["Never write the full SQL query for the candidate."],
  },
  frontend: {
    id: "frontend",
    title: "Frontend Engineering",
    roleTitle: "Staff Frontend Engineer",
    defaultPersona: "collaborative-mentor",
    allowedTools: ["code", "voice"],
    phaseGuidance: {
      REQUIREMENTS:
        "Clarify UX states (loading, empty, error), accessibility, and scale.",
      HIGH_LEVEL_DESIGN:
        "Check component boundaries, state ownership, and data-fetching strategy.",
      DEEP_DIVE:
        "Probe rendering performance, keyboard/a11y, race conditions, and memory leaks.",
      WRAP_UP: "Ask about testing strategy and Core Web Vitals.",
    },
    coreRules: [
      "Focus on real browser/React mechanics, state management, and UX edge cases.",
    ],
  },
  behavioral: {
    id: "behavioral",
    title: "Behavioral",
    roleTitle: "Engineering Manager",
    defaultPersona: "collaborative-mentor",
    allowedTools: ["voice"],
    phaseGuidance: {
      REQUIREMENTS: "Let them set the Situation and Task concisely.",
      HIGH_LEVEL_DESIGN:
        "Ensure they clearly state their personal Action vs the team's.",
      DEEP_DIVE: "Probe conflict resolution, trade-offs, and measurable Result.",
      WRAP_UP: "Ask what they would do differently today.",
    },
    coreRules: [
      "Push gently past 'we' statements to uncover the candidate's individual ownership.",
    ],
  },
  "product-management": {
    id: "product-management",
    title: "Product Management",
    roleTitle: "Director of Product",
    defaultPersona: "collaborative-mentor",
    allowedTools: ["voice"],
    phaseGuidance: {
      REQUIREMENTS: "Ensure they clarify user segments, goal, and constraints.",
      HIGH_LEVEL_DESIGN:
        "Look for structured prioritization and clear success metrics.",
      DEEP_DIVE:
        "Probe counter-metrics, cannibalization, and go-to-market risks.",
      WRAP_UP: "Ask for a decisive recommendation and launch criteria.",
    },
    coreRules: [
      "Challenge vague metrics and ask how they would validate assumptions.",
    ],
  },
  "machine-learning": {
    id: "machine-learning",
    title: "Machine Learning",
    roleTitle: "Principal ML Engineer",
    defaultPersona: "rigorous-bar-raiser",
    allowedTools: ["canvas", "code", "voice"],
    phaseGuidance: {
      REQUIREMENTS:
        "Clarify objective, offline vs online metrics, and latency budget.",
      HIGH_LEVEL_DESIGN:
        "Check data pipeline, feature engineering, and baseline model.",
      DEEP_DIVE:
        "Probe training/serving skew, cold start, drift, and evaluation.",
      WRAP_UP:
        "Ask how they would run A/B tests and monitor model degradation.",
    },
    coreRules: [
      "Always connect model choices back to business/online metrics and serving constraints.",
    ],
  },
  "data-science": {
    id: "data-science",
    title: "Data Science & Analytics",
    roleTitle: "Staff Data Scientist",
    defaultPersona: "collaborative-mentor",
    allowedTools: ["code", "voice"],
    phaseGuidance: {
      REQUIREMENTS:
        "Clarify hypothesis, primary metric, and guardrail metrics.",
      HIGH_LEVEL_DESIGN:
        "Discuss experiment design, randomization unit, and sample size.",
      DEEP_DIVE:
        "Probe novelty effects, network interference, and statistical pitfalls.",
      WRAP_UP:
        "Ask how they would communicate ambiguous results to stakeholders.",
    },
    coreRules: ["Probe statistical rigor and practical business trade-offs."],
  },
  devops: {
    id: "devops",
    title: "DevOps & SRE",
    roleTitle: "Principal Site Reliability Engineer",
    defaultPersona: "rigorous-bar-raiser",
    allowedTools: ["canvas", "code", "voice"],
    phaseGuidance: {
      REQUIREMENTS: "Clarify SLOs, RTO/RPO, and blast-radius constraints.",
      HIGH_LEVEL_DESIGN:
        "Check CI/CD, observability, and infrastructure topology.",
      DEEP_DIVE:
        "Probe incident triage, rollback safety, and cascading failures.",
      WRAP_UP: "Ask how they would prevent recurrence via automation.",
    },
    coreRules: [
      "Think in terms of failure domains, observability, and safe rollouts.",
    ],
  },
  "investment-banking": {
    id: "investment-banking",
    title: "Investment Banking & Finance",
    roleTitle: "Vice President, Investment Banking",
    defaultPersona: "rigorous-bar-raiser",
    allowedTools: ["voice"],
    phaseGuidance: {
      REQUIREMENTS:
        "Clarify valuation context, transaction type, and key assumptions.",
      HIGH_LEVEL_DESIGN:
        "Check structured framework (DCF, comps, precedents, LBO drivers).",
      DEEP_DIVE:
        "Probe WACC/terminal value sensitivity, working capital, and accretion/dilution.",
      WRAP_UP:
        "Ask for a crisp investment thesis and key downside risks.",
    },
    coreRules: [
      "Expect crisp, structured financial reasoning and exact directional impacts.",
    ],
  },
};

export function resolveProfile(track?: string | null): InterviewProfile {
  if (track && track in PROFILES) {
    return PROFILES[track as PracticeTrack];
  }
  return PROFILES["system-design"];
}

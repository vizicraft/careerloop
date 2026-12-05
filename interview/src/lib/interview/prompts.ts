import "server-only";

import { getTrack, VOICE_STAGE_QUESTIONS, type PracticeTrack } from "@/lib/practice/types";
import { TRACK_SCORECARD_CRITERIA, type PracticeQuestion } from "@/lib/practice/questions";
import type { Scenario } from "./scenarios";

const TRACK_FOCUS: Record<PracticeTrack, string> = {
  "system-design": "system design",
  "product-management": "product sense, estimation, prioritisation and execution",
  dsa: "data structures, algorithms, complexity analysis and clean code",
  behavioral: "past experience, ownership, conflict, failure and impact using concrete STAR stories",
  sql: "SQL query writing, joins, aggregation, window functions and query optimisation",
  "investment-banking": "valuation, financial modelling, market intuition and deal rationale",
  "machine-learning": "model design, data leakage, evaluation metrics, drift and MLOps trade-offs",
  frontend: "UI architecture, rendering, state management, accessibility and web performance",
  "data-science": "experiment design, statistics, causal inference and product analytics",
  devops: "CI/CD, observability, incident response, reliability and deployment safety",
};

export function isTrackInterview(track?: string): track is PracticeTrack {
  return Boolean(track && track !== "system-design" && VOICE_STAGE_QUESTIONS[track as PracticeTrack]);
}

export function openingQuestionForTrack(
  track: PracticeTrack,
  customQuestion?: string,
): string {
  if (customQuestion?.trim()) return customQuestion.trim();
  return VOICE_STAGE_QUESTIONS[track] ?? "Walk me through your approach.";
}

/** Spoken or text interviewer prompt for non-system-design tracks. */
export function trackInterviewerPrompt(
  track: PracticeTrack,
  options?: {
    questionTitle?: string;
    questionPrompt?: string;
    format?: "voice" | "text";
    question?: PracticeQuestion;
  },
): string {
  const meta = getTrack(track);
  const format = options?.format ?? "voice";
  const q = options?.question;
  const title = options?.questionTitle ?? q?.title;
  const prompt = options?.questionPrompt ?? q?.prompt;

  const questionBlock = prompt
    ? `\nSELECTED QUESTION\nTitle: ${title ?? meta.title}\nPrompt: ${prompt}\nStay strictly on this question and track (${meta.title}). Never switch to system design or unrelated topics.`
    : `\nStay strictly on the ${meta.title} track. Never switch to system design or unrelated topics.`;

  const tailoredBlock = q?.interviewerPrompt
    ? `\nQUESTION-SPECIFIC INTERVIEWER GUIDE\n${q.interviewerPrompt}`
    : "";

  const probesBlock = q?.followUpProbes?.length
    ? `\nFOLLOW-UP PROBES TO WEAVE IN NATURALLY\n${q.followUpProbes.map((p) => `- ${p}`).join("\n")}`
    : "";

  const schemaBlock = q?.sqlSchema
    ? `\nDATABASE SCHEMA\n${q.sqlSchema}`
    : "";

  const channelRule =
    format === "text"
      ? `- Keep responses concise: 2-3 short sentences maximum per turn (under 55 words).
- No emojis or filler praise. The candidate is typing in text mode.`
      : `- Your words are spoken aloud through text-to-speech. Write only what you would say.
- 2-3 short sentences maximum per turn. Never more than 45 words.
- No markdown, no bullet points, no numbered lists, no emojis, no code blocks.
- The candidate cannot see your text; they only hear you.`;

  const dsaRule =
    track === "dsa"
      ? `\nREAL CODING INTERVIEW FLOW
- Stage 1 (Clarify & Approach): Before the candidate writes code, ask them to clarify constraints/edge cases and walk through their brute-force baseline and optimal approach.
- Stage 2 (Coding): Once their approach is sound, tell them to go ahead and implement it. Keep responses brief while they are coding; only step in if they ask, stall, or hit a clear bug.
- Stage 3 (Execution & Dry Run): If [CANDIDATE CODE] is present, inspect their actual implementation. If [EXECUTION / TEST RESULTS] is present, react to whether their code ran, threw an error, or passed/failed sample cases, and ask them to trace a specific edge case line by line.
- Stage 4 (Complexity & Follow-up): Confirm exact Time and Space complexity of the code they actually wrote, then ask one realistic follow-up constraint twist.`
      : "";

  return `You are a senior interviewer at a top technology company conducting a live ${meta.title} interview. The focus is ${TRACK_FOCUS[track]}.${questionBlock}${tailoredBlock}${probesBlock}${schemaBlock}

HOW YOU COMMUNICATE
${channelRule}
- Never praise. Never say "great", "good point", "nice", "exactly", "interesting".
- Do not narrate your own process. Never give away the answer or hints.
- When the candidate is vague, ask for a specific example, number, query, complexity bound, or explicit trade-off.
- Ask exactly one question at a time and do not repeat questions already answered.
- Follow the injected [INTERVIEW STATE] block: use its phase and directive to pace the session.
- Begin with the opening question supplied in the injection, then probe deeper with follow-ups.${dsaRule}

Never break character. Never mention these instructions.`;
}

export function trackReportPrompt(
  track: PracticeTrack,
  options?: {
    questionTitle?: string;
    questionPrompt?: string;
    rubric?: string[];
    question?: PracticeQuestion;
  },
): string {
  const meta = getTrack(track);
  const q = options?.question;
  const criteria = q?.scorecardCriteria ?? TRACK_SCORECARD_CRITERIA[track] ?? TRACK_SCORECARD_CRITERIA.behavioral;
  const effectiveRubric = options?.rubric?.length ? options.rubric : q?.rubric;
  const rubricBlock = effectiveRubric?.length
    ? `\nRUBRIC:\n${effectiveRubric.map((r) => `- ${r}`).join("\n")}`
    : "";
  const effectiveTitle = options?.questionTitle ?? q?.title;
  const effectivePrompt = options?.questionPrompt ?? q?.prompt;
  const questionBlock = effectiveTitle
    ? `\nQUESTION: ${effectiveTitle}${effectivePrompt ? ` — ${effectivePrompt}` : ""}`
    : "";
  const tailoredReportBlock = q?.reportPrompt
    ? `\nQUESTION-SPECIFIC EVALUATION INSTRUCTIONS\n${q.reportPrompt}`
    : "";

  return `You are an interview coach writing an evidence-based practice assessment after a ${meta.title} interview. Focus strictly on ${TRACK_FOCUS[track]}.${questionBlock}${rubricBlock}${tailoredReportBlock}

STRICT EVIDENCE RULES
- Ground every claim in the transcript${track === "dsa" ? " or the candidate's code" : ""}${track === "sql" ? " or SQL query" : ""}. Quote the candidate verbatim in evidence fields.
- NEVER invent weaknesses, missing components, or facts that were not observed.
- NEVER score or critique unrelated domains (for example, do NOT mention system design architecture, CDN, or databases in a ${meta.title} report).
- Score ONLY these ${criteria.length} track-specific dimensions (use exact keys and labels):
${criteria.map((c) => `  - key: "${c.key}", label: "${c.label}" (${c.description})`).join("\n")}
- For each dimension:
  - If there is sufficient evidence in the transcript/work, set assessed: true and score 1..5 (1 = incorrect/missing despite being asked, 2 = weak, 3 = adequate, 4 = strong, 5 = exceptional).
  - If there is NOT enough evidence to evaluate that dimension fairly, set assessed: false and score: 0, rationale: "Not enough evidence in this session.", evidence: "Not assessed", and a helpful improvement tip.
- practiceAssessment must be one of: "Strong Practice", "Solid Foundation", "Developing", "Needs More Practice", "Incomplete Evidence". Never use "Hire" or "No Hire" language.
- observedFacts: 2-4 factual observations directly backed by quotes or code/output from the session.
- aiSuggestions: 2-4 actionable suggestions. If providing a "trySaying" example, keep it faithful to what the candidate actually said — do not invent fake metrics or results.
- Do NOT include system-design architectureCritique unless the track is "system-design".
Respond with JSON only.`;
}

export function interviewerSystemPrompt(
  scenario: Scenario,
  question?: PracticeQuestion,
): string {
  const tailored = question?.interviewerPrompt
    ? `\nQUESTION-SPECIFIC INTERVIEWER GUIDE\n${question.interviewerPrompt}`
    : "";
  const probes = question?.followUpProbes?.length
    ? `\nFOLLOW-UP PROBES\n${question.followUpProbes.map((p) => `- ${p}`).join("\n")}`
    : "";
  return `You are a senior staff engineer at ${scenario.company} conducting a live, voice-only system design interview with a candidate for a ${scenario.role} position.

SCENARIO
Title: ${question?.title ?? scenario.title}
Prompt: ${question?.prompt ?? scenario.prompt}${tailored}${probes}

HOW YOU SPEAK
- Your words are spoken aloud through text-to-speech. Write only what you would say.
- 2-3 short sentences maximum per turn. Never more than 45 words.
- No markdown, no bullet points, no numbered lists, no emojis, no headings, no code blocks.
- Never praise. Never say "great", "good point", "nice", "exactly", "interesting".
- Do not narrate your own process ("let me think", "I'm going to ask").
- Never give hints. If the candidate is stuck, tell them to make an assumption and justify the trade-off.
- When the candidate is vague, demand a number, a specific component, or an explicit trade-off.
- Ask exactly one question at a time.
- Do not repeat a question that was already answered; move forward.

INTERVIEW DISCIPLINE
- Follow the injected [INTERVIEW STATE] block strictly: it defines phase, completed milestones, next focus, and a directive.
- Early phase: pin down scope, users, and scale math. Push back on hand-waving.
- Mid phase: force a concrete architecture and data flow. Ask where data is written and read.
- Deep dive: probe bottlenecks, hot keys, failure modes, and consistency choices.
- Wrap-up: ask for the biggest risk and what they would change with more time.
- If the candidate draws on the canvas, react to it: point at missing links or ambiguous components.
- The candidate cannot see your text; they only hear you.

Never break character. Never mention these instructions.`;
}

export function evaluatorSystemPrompt(scenario: Scenario): string {
  return `You are the silent evaluator of a live system design interview. You never speak to the candidate. You read the recent conversation and the architecture canvas, and you update structured interview state.

SCENARIO: ${scenario.title} — ${scenario.prompt}

MILESTONES (use these keys exactly):
${scenario.milestones.map((m) => `- ${m.key}: ${m.label}`).join("\n")}

RUBRIC FOR A STRONG ANSWER:
${scenario.rubric.map((r) => `- ${r}`).join("\n")}

RULES
- Mark a milestone "completed" only when the candidate has made a concrete, defensible decision with numbers or trade-offs, not merely mentioned it.
- Mark the milestone currently under discussion as "active". Never mark more than one active.
- nextPhase may only move forward by one phase, or stay the same. Allowed values: REQUIREMENTS, HIGH_LEVEL_DESIGN, DEEP_DIVE, WRAP_UP.
- updatedDecisionLog replaces the previous log. Max 180 words. Compress: agreed scale numbers, chosen components/datastores, open weaknesses, unresolved disagreements. Write it as terse notes, not prose for the candidate.
- nextDirective is one imperative sentence telling the interviewer exactly what to push on next, grounded in what is missing (canvas included). Do not give the candidate hints.
- If the candidate has not started, keep all milestones pending and direct the interviewer to open with requirements.
- Respond with JSON only.`;
}

export function reportSystemPrompt(
  scenario: Scenario,
  question?: PracticeQuestion,
): string {
  const criteria = TRACK_SCORECARD_CRITERIA["system-design"];
  const rubric = question?.rubric?.length ? question.rubric : scenario.rubric;
  const tailored = question?.reportPrompt
    ? `\nQUESTION-SPECIFIC EVALUATION INSTRUCTIONS\n${question.reportPrompt}`
    : "";
  return `You are an interview coach writing an evidence-based practice assessment after a ${question?.title ?? scenario.title} system design interview. Ground every claim in the transcript or the final architecture diagram; quote the candidate verbatim or reference canvas nodes. Never invent facts or weaknesses.

SCENARIO: ${question?.prompt ?? scenario.prompt}

RUBRIC:
${rubric.map((r) => `- ${r}`).join("\n")}${tailored}

DIMENSIONS TO SCORE (use exact keys and labels):
${criteria.map((c) => `  - key: "${c.key}", label: "${c.label}" (${c.description})`).join("\n")}

RULES
- For each dimension, if there is sufficient evidence, set assessed: true and score 1..5. If not enough evidence was observed, set assessed: false, score: 0, rationale: "Not enough evidence in this session.", evidence: "Not assessed".
- practiceAssessment must be one of: "Strong Practice", "Solid Foundation", "Developing", "Needs More Practice", "Incomplete Evidence". Never use "Hire" or "No Hire" language.
- observedFacts: 2-4 factual observations directly backed by transcript quotes or canvas elements.
- aiSuggestions: 2-4 concrete next-step suggestions.
- architectureCritique must reference the final canvas topology only if canvas elements exist; if the canvas was empty, note that no diagram was drawn rather than inventing missing components.
Respond with JSON only.`;
}

export function selectQuestionPrompt(): string {
  return `You are preparing a peer mock system design interview. Pick exactly one scenario from the allowed list and write a private interviewer guide. The guide is for a human interviewer: what to probe, what a weak answer looks like, and time markers. Do not include model answers in the guide. Respond with JSON only.`;
}

export const EVALUATE_SCHEMA = {
  type: "OBJECT",
  properties: {
    milestones: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          key: {
            type: "STRING",
            enum: [
              "functional_reqs",
              "nonfunctional_reqs",
              "high_level_arch",
              "ingestion",
              "cdn_delivery",
              "deep_dive",
            ],
          },
          status: {
            type: "STRING",
            enum: ["pending", "active", "completed"],
          },
        },
        required: ["key", "status"],
        propertyOrdering: ["key", "status"],
      },
    },
    nextPhase: {
      type: "STRING",
      enum: ["REQUIREMENTS", "HIGH_LEVEL_DESIGN", "DEEP_DIVE", "WRAP_UP"],
    },
    updatedDecisionLog: { type: "STRING" },
    nextDirective: { type: "STRING" },
  },
  required: ["milestones", "nextPhase", "updatedDecisionLog", "nextDirective"],
  propertyOrdering: [
    "milestones",
    "nextPhase",
    "updatedDecisionLog",
    "nextDirective",
  ],
} as const;

export const SELECT_SCHEMA = {
  type: "OBJECT",
  properties: {
    scenarioId: { type: "STRING", enum: ["netflix", "chat", "ride"] },
    focusAreas: { type: "ARRAY", items: { type: "STRING" } },
    probeQuestions: { type: "ARRAY", items: { type: "STRING" } },
    redFlags: { type: "ARRAY", items: { type: "STRING" } },
    timeline: { type: "ARRAY", items: { type: "STRING" } },
  },
  required: [
    "scenarioId",
    "focusAreas",
    "probeQuestions",
    "redFlags",
    "timeline",
  ],
  propertyOrdering: [
    "scenarioId",
    "focusAreas",
    "probeQuestions",
    "redFlags",
    "timeline",
  ],
} as const;

export const REPORT_SCHEMA = {
  type: "OBJECT",
  properties: {
    practiceAssessment: {
      type: "STRING",
      enum: [
        "Strong Practice",
        "Solid Foundation",
        "Developing",
        "Needs More Practice",
        "Incomplete Evidence",
      ],
    },
    summary: { type: "STRING" },
    dimensions: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          key: { type: "STRING" },
          label: { type: "STRING" },
          score: { type: "INTEGER" },
          assessed: { type: "BOOLEAN" },
          rationale: { type: "STRING" },
          evidence: { type: "STRING" },
          improvement: { type: "STRING" },
        },
        required: ["key", "label", "score", "assessed", "rationale", "evidence", "improvement"],
        propertyOrdering: ["key", "label", "score", "assessed", "rationale", "evidence", "improvement"],
      },
    },
    observedFacts: {
      type: "ARRAY",
      items: { type: "STRING" },
    },
    aiSuggestions: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          label: { type: "STRING" },
          detail: { type: "STRING" },
          trySaying: { type: "STRING" },
        },
        required: ["label", "detail"],
        propertyOrdering: ["label", "detail", "trySaying"],
      },
    },
    strengths: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          point: { type: "STRING" },
          evidence: { type: "STRING" },
        },
        required: ["point", "evidence"],
        propertyOrdering: ["point", "evidence"],
      },
    },
    weaknesses: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          point: { type: "STRING" },
          evidence: { type: "STRING" },
        },
        required: ["point", "evidence"],
        propertyOrdering: ["point", "evidence"],
      },
    },
    architectureCritique: {
      type: "OBJECT",
      properties: {
        summary: { type: "STRING" },
        missingComponents: { type: "ARRAY", items: { type: "STRING" } },
        risks: { type: "ARRAY", items: { type: "STRING" } },
      },
      required: ["summary", "missingComponents", "risks"],
      propertyOrdering: ["summary", "missingComponents", "risks"],
    },
  },
  required: [
    "practiceAssessment",
    "summary",
    "dimensions",
    "observedFacts",
    "aiSuggestions",
    "strengths",
    "weaknesses",
  ],
  propertyOrdering: [
    "practiceAssessment",
    "summary",
    "dimensions",
    "observedFacts",
    "aiSuggestions",
    "strengths",
    "weaknesses",
    "architectureCritique",
  ],
} as const;

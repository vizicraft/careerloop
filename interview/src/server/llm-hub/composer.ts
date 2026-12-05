import "server-only";

import { resolvePersona } from "./personas";
import { resolveProfile } from "./profiles";
import { resolveTags } from "./tags";
import type { ComposeTurnPromptInput } from "./types";

/**
 * Layered, token-efficient prompt composer.
 * Combines: Base Human Cadence + Track Profile + Persona + Phase Constraint + Tag Modifiers + Scenario/Question.
 * Keeping this lean (~400-600 tokens) minimizes LLM Time-To-First-Token (TTFT).
 */
export function composeTurnSystemPrompt(input: ComposeTurnPromptInput): string {
  const profile = resolveProfile(input.track);
  const persona = resolvePersona(input.persona ?? profile.defaultPersona);
  const tags = resolveTags(input.tags);

  const isVoice = (input.format ?? "voice") === "voice";
  const lengthRule = isVoice
    ? "Keep your response to 2-3 crisp spoken sentences (under ~55 words). No markdown, no bullet lists."
    : "Keep your response concise (2-4 sentences).";

  const phaseHint =
    profile.phaseGuidance[input.phase] ??
    "Probe depth, clarity, and concrete trade-offs.";

  const sections: string[] = [
    `[ROLE]\nYou are a ${profile.roleTitle} conducting a live ${profile.title} interview.`,
    `[PERSONA: ${persona.label}]\n- Tone: ${persona.toneInstruction}\n- Acknowledgment: ${persona.complimentStyle}\n- Probing: ${persona.probingStyle}`,
    `[HUMAN CADENCE & RULES]\n1. ${lengthRule}\n2. Follow the Acknowledge -> Probe -> Yield rhythm: briefly acknowledge/credit a strong point (only when genuinely earned), ask ONE focused follow-up question, then stop.\n3. Never solve the problem for the candidate.\n${profile.coreRules.map((r, i) => `${i + 4}. ${r}`).join("\n")}`,
    `[PHASE FOCUS: ${input.phase.toUpperCase()}]\n${phaseHint}`,
  ];

  if (tags.length > 0) {
    const tagLines = tags.map(
      (t) =>
        `- ${t.label}: ${t.probeHints.join(" ")} (Watch out for: ${t.redFlags.join(" ")})`,
    );
    sections.push(`[ACTIVE SKILL TAGS]\n${tagLines.join("\n")}`);
  }

  const title = input.questionTitle ?? input.question?.title ?? input.scenario?.title;
  const prompt = input.questionPrompt ?? input.question?.prompt ?? input.scenario?.prompt;
  if (title || prompt) {
    sections.push(
      `[PROBLEM]\n${title ? `Title: ${title}\n` : ""}${prompt ? `Prompt: ${prompt}` : ""}`.trim(),
    );
  }

  if (input.question?.rubric?.length) {
    sections.push(
      `[HIDDEN RUBRIC — DO NOT REVEAL]\n${input.question.rubric.slice(0, 6).map((r) => `- ${r}`).join("\n")}`,
    );
  } else if (input.scenario?.rubric?.length) {
    sections.push(
      `[HIDDEN RUBRIC — DO NOT REVEAL]\n${input.scenario.rubric.slice(0, 6).map((r) => `- ${r}`).join("\n")}`,
    );
  }

  return sections.join("\n\n");
}

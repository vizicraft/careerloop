import type { FsmSnapshot, PhaseKey } from "@/lib/interview/fsm";
import {
  EVALUATE_SCHEMA,
  evaluatorSystemPrompt,
  isTrackInterview,
} from "@/lib/interview/prompts";
import {
  getScenario,
  type MilestoneKey,
  type MilestoneStatus,
} from "@/lib/interview/scenarios";
import {
  errorResponse,
  generateWithFallback,
  getGenAI,
  parseJsonResponse,
} from "@/lib/server/genai";
import { requireAuthResponse } from "@/lib/server/wallet";


interface EvaluateBody {
  scenarioId?: string;
  track?: string;
  recentMessages?: { role: "interviewer" | "candidate"; text: string }[];
  runningDecisionLog?: string;
  fsmState?: FsmSnapshot;
  canvasSummary?: string;
}

interface EvaluateResult {
  milestones: { key: MilestoneKey; status: MilestoneStatus }[];
  nextPhase: PhaseKey;
  updatedDecisionLog: string;
  nextDirective: string;
}

const PHASES = new Set<PhaseKey>([
  "REQUIREMENTS",
  "HIGH_LEVEL_DESIGN",
  "DEEP_DIVE",
  "WRAP_UP",
]);

export async function POST(req: Request) {
  const unauth = requireAuthResponse(req);
  if (unauth) return unauth;
  let body: EvaluateBody;
  try {
    body = (await req.json()) as EvaluateBody;
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!body.fsmState) {
    return Response.json({ error: "fsmState is required" }, { status: 400 });
  }

  // Non-system-design tracks use track-specific prompts and do not use system-design milestones.
  if (isTrackInterview(body.track)) {
    const ratio =
      body.fsmState.durationSec > 0
        ? body.fsmState.elapsedSec / body.fsmState.durationSec
        : 0;
    const nextPhase: PhaseKey =
      ratio >= 0.85
        ? "WRAP_UP"
        : ratio >= 0.45
          ? "DEEP_DIVE"
          : ratio >= 0.15
            ? "HIGH_LEVEL_DESIGN"
            : "REQUIREMENTS";
    return Response.json({
      milestones: [],
      nextPhase,
      updatedDecisionLog: body.runningDecisionLog ?? "",
      nextDirective:
        nextPhase === "WRAP_UP"
          ? "Ask for final edge cases, trade-offs, or reflection."
          : "Probe deeper into the candidate's reasoning and concrete evidence.",
    });
  }

  const scenario = getScenario(body.scenarioId ?? "netflix");
  const transcript = (body.recentMessages ?? [])
    .slice(-12)
    .map((m) => `${m.role === "interviewer" ? "INTERVIEWER" : "CANDIDATE"}: ${m.text}`)
    .join("\n");

  const prompt = [
    "[TRANSCRIPT SO FAR]",
    transcript || "(interview has not started)",
    "",
    "[RUNNING DECISION LOG]",
    body.runningDecisionLog?.trim() || "(empty)",
    "",
    body.canvasSummary?.trim() || "[ARCHITECTURE CANVAS]\n(empty)",
    "",
    "[FSM STATE]",
    JSON.stringify({
      elapsedSec: Math.round(body.fsmState.elapsedSec),
      durationSec: Math.round(body.fsmState.durationSec),
      phase: body.fsmState.phase,
      milestones: body.fsmState.milestones,
    }),
  ].join("\n");

  try {
    const ai = getGenAI();
    const response = await generateWithFallback((model) =>
      ai.models.generateContent({
        model,
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        config: {
          systemInstruction: evaluatorSystemPrompt(scenario),
          temperature: 0.2,
          maxOutputTokens: 900,
          responseMimeType: "application/json",
          responseSchema: EVALUATE_SCHEMA,
        },
      }),
    );

    const parsed = parseJsonResponse<EvaluateResult>(response.text);

    const validKeys = new Set(scenario.milestones.map((m) => m.key));
    const milestones = (parsed.milestones ?? []).filter((m) =>
      validKeys.has(m.key),
    );

    return Response.json({
      milestones,
      nextPhase: PHASES.has(parsed.nextPhase)
        ? parsed.nextPhase
        : body.fsmState.phase,
      updatedDecisionLog: (parsed.updatedDecisionLog ?? "").slice(0, 2400),
      nextDirective: (parsed.nextDirective ?? "").slice(0, 400),
    });
  } catch (error) {
    return errorResponse(error);
  }
}

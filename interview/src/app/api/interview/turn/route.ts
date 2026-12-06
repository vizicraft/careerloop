import type { Content } from "@google/genai";
import { buildInterviewStateBlock, type FsmSnapshot } from "@/lib/interview/fsm";
import {
  isTrackInterview,
  openingQuestionForTrack,
} from "@/lib/interview/prompts";
import { getScenario } from "@/lib/interview/scenarios";
import { errorResponse } from "@/lib/server/genai";
import { requireAuthResponse } from "@/lib/server/wallet";
import { getQuestionById } from "@/lib/practice/questions";
import { getLeetCodeQuestionBySlugAsync } from "@/lib/server/leetcodeBank";
import { getTrack } from "@/lib/practice/types";
import {
  composeTurnSystemPrompt,
  streamTurnResponse,
  type PersonaId,
} from "@/server/llm-hub";

interface TurnBody {
  scenarioId?: string;
  recentMessages?: { role: "interviewer" | "candidate"; text: string }[];
  runningDecisionLog?: string;
  fsmState?: FsmSnapshot;
  canvasSummary?: string;
  directive?: string;
  userMessage?: string;
  track?: string;
  persona?: PersonaId;
  tags?: string[];
  questionId?: string;
  questionTitle?: string;
  questionPrompt?: string;
  format?: "voice" | "text";
  code?: string;
  codeLanguage?: string;
  lastRunOutput?: string;
  lastTestSummary?: string;
}

export async function POST(req: Request) {
  const unauth = requireAuthResponse(req);
  if (unauth) return unauth;
  let body: TurnBody;
  try {
    body = (await req.json()) as TurnBody;
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const scenario = getScenario(body.scenarioId ?? "netflix");
  const recent = (body.recentMessages ?? []).slice(-8);
  const userMessage = (body.userMessage ?? "").trim();

  if (!body.fsmState) {
    return Response.json({ error: "fsmState is required" }, { status: 400 });
  }

  const trackInterview = isTrackInterview(body.track);
  const question =
    getQuestionById(body.questionId) ??
    (await getLeetCodeQuestionBySlugAsync(body.questionId));
  const questionTitle = body.questionTitle ?? question?.title;
  const questionPrompt = body.questionPrompt ?? question?.prompt;

  const stateBlock = trackInterview
    ? `[INTERVIEW STATE]\nTrack: ${getTrack(body.track).title}\nPhase: ${body.fsmState.phase}\nElapsed: ${Math.round(body.fsmState.elapsedSec / 60)}m / ${Math.round(body.fsmState.durationSec / 60)}m\nDirective: ${body.directive || "Probe depth, clarity, and concrete trade-offs."}`
    : buildInterviewStateBlock(
        body.fsmState,
        scenario,
        body.directive ?? "",
      );

  const contents: Content[] = recent
    .filter((m) => m.text?.trim())
    .map((m) => ({
      role: m.role === "interviewer" ? "model" : "user",
      parts: [{ text: m.text.trim() }],
    }));

  const decisionLog = body.runningDecisionLog?.trim()
    ? `[RUNNING DECISION LOG]\n${body.runningDecisionLog.trim()}`
    : "[RUNNING DECISION LOG]\n(empty)";

  const canvas = !trackInterview
    ? body.canvasSummary?.trim() || "[ARCHITECTURE CANVAS]\n(empty)"
    : "";

  const codeBlock = body.code?.trim()
    ? `[CANDIDATE CODE (${body.codeLanguage ?? "javascript"})]\n${body.code.trim().slice(0, 6000)}`
    : "";
  const execParts = [
    body.lastRunOutput?.trim() ? `Run output:\n${body.lastRunOutput.trim().slice(0, 1200)}` : "",
    body.lastTestSummary?.trim() ? `Test results:\n${body.lastTestSummary.trim().slice(0, 1200)}` : "",
  ].filter(Boolean);
  const execBlock = execParts.length
    ? `[EXECUTION / TEST RESULTS]\n${execParts.join("\n\n")}`
    : "";

  const openingQ = trackInterview
    ? openingQuestionForTrack(
        body.track as Parameters<typeof openingQuestionForTrack>[0],
        questionPrompt,
      )
    : "";

  const injectionParts = [
    stateBlock,
    decisionLog,
    canvas,
    codeBlock,
    execBlock,
    userMessage
      ? `[CANDIDATE SAID]\n${userMessage}`
      : body.track === "dsa" && questionTitle
        ? `[SYSTEM]\nThe interview is starting for "${questionTitle}". The candidate already sees the full problem statement on the left pane. Open with a short greeting, and ask them what clarifying questions they have and how they are thinking about solving it before writing any code.`
        : trackInterview
          ? `[SYSTEM]\nThe interview is starting. Open with a short greeting, then ask: ${openingQ}`
          : "[SYSTEM]\nThe interview is starting. Open with a short greeting and your first requirements question.",
  ].filter(Boolean);

  const injection = injectionParts.join("\n\n");

  const last = contents[contents.length - 1];
  if (last && last.role === "user") {
    last.parts = [{ text: `${last.parts?.[0]?.text ?? ""}\n\n${injection}` }];
  } else {
    contents.push({ role: "user", parts: [{ text: injection }] });
  }

  const systemInstruction = composeTurnSystemPrompt({
    track: body.track ?? "system-design",
    persona: body.persona,
    tags: body.tags,
    phase: body.fsmState.phase,
    format: body.format,
    scenario: trackInterview ? undefined : scenario,
    question,
    questionTitle,
    questionPrompt,
    fsmState: body.fsmState,
    directive: body.directive,
  });

  try {
    return streamTurnResponse({
      systemInstruction,
      contents,
      signal: req.signal,
    });
  } catch (error) {
    return errorResponse(error);
  }
}

import {
  REPORT_SCHEMA,
  isTrackInterview,
  reportSystemPrompt,
  trackReportPrompt,
} from "@/lib/interview/prompts";
import {
  errorResponse,
  generateWithFallback,
  getGenAI,
  parseJsonResponse,
} from "@/lib/server/genai";
import { getScenario } from "@/lib/interview/scenarios";
import { getQuestionById } from "@/lib/practice/questions";
import { getLeetCodeQuestionBySlugAsync } from "@/lib/server/leetcodeBank";
import { requireAuthResponse } from "@/lib/server/wallet";
import type { DimensionScore, Report } from "@/lib/interview/types";


interface ReportBody {
  scenarioId?: string;
  turns?: { speaker: string; text: string; interrupted?: boolean }[];
  canvasSummary?: string;
  decisionLog?: string;
  elapsedSec?: number;
  hireSignalHint?: string;
  track?: string;
  questionId?: string;
  questionTitle?: string;
  questionPrompt?: string;
  rubric?: string[];
  code?: string;
  codeLanguage?: string;
  lastRunOutput?: string;
  lastTestSummary?: string;
}

export async function POST(req: Request) {
  const unauth = requireAuthResponse(req);
  if (unauth) return unauth;
  let body: ReportBody;
  try {
    body = (await req.json()) as ReportBody;
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const effectiveTrack = body.track ?? "system-design";
  const question =
    getQuestionById(body.questionId) ??
    (await getLeetCodeQuestionBySlugAsync(body.questionId));
  if (question && question.track !== effectiveTrack) {
    console.error("[report] Track/question mismatch", {
      track: effectiveTrack,
      questionId: body.questionId,
      questionTrack: question.track,
    });
    return Response.json(
      { error: "We couldn't evaluate this session reliably. Please retry." },
      { status: 422 },
    );
  }

  const scenario = getScenario(body.scenarioId ?? "netflix");
  const turns = body.turns ?? [];
  const hasCode = Boolean(body.code?.trim());
  if (turns.length === 0 && !hasCode) {
    return Response.json(
      { error: "Cannot evaluate an empty session" },
      { status: 400 },
    );
  }

  const transcript = turns
    .map(
      (t) =>
        `${t.speaker === "interviewer" ? "INTERVIEWER" : "CANDIDATE"}: ${t.text}${
          t.interrupted ? " [interrupted]" : ""
        }`,
    )
    .join("\n")
    .slice(0, 80_000);

  const elapsedMin = Math.round((body.elapsedSec ?? 0) / 60);
  const trackInterview = isTrackInterview(effectiveTrack);
  const questionTitle = body.questionTitle ?? question?.title ?? (!trackInterview ? scenario.title : undefined);
  const questionPrompt = body.questionPrompt ?? question?.prompt ?? (!trackInterview ? scenario.prompt : undefined);
  const rubric = body.rubric ?? question?.rubric;

  const promptParts = [
    `Interview length: ${elapsedMin} minutes.`,
    `Track: ${effectiveTrack}`,
    questionTitle ? `Question: ${questionTitle}` : "",
    "",
    "[FULL TRANSCRIPT]",
    transcript || "(no spoken/written conversation)",
  ];

  if (hasCode) {
    promptParts.push(
      "",
      `[CANDIDATE CODE (${body.codeLanguage ?? "javascript"})]`,
      body.code!.trim().slice(0, 12_000),
    );
  }

  if (body.lastRunOutput?.trim() || body.lastTestSummary?.trim()) {
    promptParts.push(
      "",
      "[EXECUTION / TEST RESULTS]",
      body.lastRunOutput?.trim() ? `Run output:\n${body.lastRunOutput.trim().slice(0, 2000)}` : "",
      body.lastTestSummary?.trim() ? `Test results:\n${body.lastTestSummary.trim().slice(0, 2000)}` : "",
    );
  }

  if (!trackInterview) {
    promptParts.push(
      "",
      "[RUNNING DECISION LOG]",
      body.decisionLog?.trim() || "(empty)",
      "",
      "[FINAL ARCHITECTURE CANVAS]",
      body.canvasSummary?.trim() || "(empty)",
    );
  }

  const prompt = promptParts.filter((p) => p !== undefined).join("\n");

  try {
    const ai = getGenAI();
    const response = await generateWithFallback((model) =>
      ai.models.generateContent({
        model,
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        config: {
          systemInstruction: trackInterview
            ? trackReportPrompt(
                effectiveTrack as Parameters<typeof trackReportPrompt>[0],
                { questionTitle, questionPrompt, rubric, question },
              )
            : reportSystemPrompt(scenario, question),
          temperature: 0.3,
          maxOutputTokens: 2800,
          responseMimeType: "application/json",
          responseSchema: REPORT_SCHEMA,
        },
      }),
    );

    const parsed = parseJsonResponse<
      Omit<Report, "generatedAt" | "scores"> & { dimensions?: DimensionScore[] }
    >(response.text);

    const dimensions: DimensionScore[] = (parsed.dimensions ?? []).map((d) => ({
      ...d,
      score: d.assessed ? Math.max(1, Math.min(5, Math.round(d.score ?? 3))) : null,
    }));

    const report: Report = {
      track: effectiveTrack,
      questionId: body.questionId ?? question?.id,
      questionTitle,
      practiceAssessment: parsed.practiceAssessment ?? "Developing",
      summary: parsed.summary,
      dimensions,
      scores: [],
      observedFacts: parsed.observedFacts ?? [],
      aiSuggestions: parsed.aiSuggestions ?? [],
      strengths: parsed.strengths ?? [],
      weaknesses: parsed.weaknesses ?? [],
      architectureCritique: trackInterview ? undefined : parsed.architectureCritique,
      disclaimer:
        "Practice assessment generated by AI from your session transcript and work. Not an official hiring decision.",
      generatedAt: Date.now(),
    };

    return Response.json({ report });
  } catch (error) {
    console.error("[report] Evaluation failed", error);
    return errorResponse(error);
  }
}

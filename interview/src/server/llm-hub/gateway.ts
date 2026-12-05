import "server-only";

import type { Content } from "@google/genai";
import {
  ApiError,
  generateWithFallback,
  getGenAI,
} from "@/lib/server/genai";

export interface StreamTurnParams {
  systemInstruction: string;
  contents: Content[];
  signal: AbortSignal;
  temperature?: number;
  maxOutputTokens?: number;
}

/**
 * Unified SSE streaming gateway for foreground interviewer turns.
 * Wraps model fallback, TTFT telemetry, and immediate abort on client barge-in.
 */
export function streamTurnResponse(params: StreamTurnParams): Response {
  const ai = getGenAI();
  const encoder = new TextEncoder();
  const startedAt = Date.now();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      const send = (payload: unknown) => {
        if (closed) return;
        try {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(payload)}\n\n`),
          );
        } catch {
          closed = true;
        }
      };

      try {
        const response = await generateWithFallback((model) =>
          ai.models.generateContentStream({
            model,
            contents: params.contents,
            config: {
              systemInstruction: params.systemInstruction,
              temperature: params.temperature ?? 0.8,
              topP: 0.9,
              maxOutputTokens: params.maxOutputTokens ?? 260,
            },
          }),
        );

        let first = true;
        let full = "";
        for await (const chunk of response) {
          if (params.signal.aborted) break;
          const text = chunk.text;
          if (!text) continue;
          if (first) {
            first = false;
            send({ type: "start", ttftMs: Date.now() - startedAt });
          }
          full += text;
          send({ type: "delta", text });
        }
        send({ type: "done", chars: full.length });
      } catch (error) {
        if (!params.signal.aborted) {
          const message =
            error instanceof ApiError
              ? error.message
              : error instanceof Error
                ? error.message
                : "Upstream model error";
          send({ type: "error", message });
        }
      } finally {
        closed = true;
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}

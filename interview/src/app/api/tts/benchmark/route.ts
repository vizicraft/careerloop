import { getGenAI } from "@/lib/server/genai";

function wrapPcm16ToWav(pcm: Buffer, sampleRate = 24000, channels = 1): Buffer {
  const header = Buffer.alloc(44);
  const byteRate = sampleRate * channels * 2;
  const blockAlign = channels * 2;

  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16); // PCM
  header.writeUInt16LE(1, 20); // AudioFormat = 1
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(16, 34); // BitsPerSample
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);

  return Buffer.concat([header, pcm]);
}

export async function POST(req: Request) {
  let body: { provider?: string; text?: string; voice?: string };
  try {
    body = (await req.json()) as { provider?: string; text?: string; voice?: string };
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const provider = body.provider ?? "groq";
  const text = (body.text ?? "").trim().slice(0, 1200);
  const voice = (body.voice ?? "").trim();

  if (!text) {
    return Response.json({ error: "text is required" }, { status: 400 });
  }

  if (provider === "groq") {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      return Response.json({ error: "GROQ_API_KEY is not configured." }, { status: 503 });
    }
    const res = await fetch("https://api.groq.com/openai/v1/audio/speech", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "canopylabs/orpheus-v1-english",
        input: text,
        voice: voice || "troy",
        response_format: "wav",
      }),
      signal: AbortSignal.timeout(20_000),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      return Response.json(
        { error: errText || `Groq TTS failed (${res.status})` },
        { status: res.status },
      );
    }

    const buf = await res.arrayBuffer();
    return new Response(buf, {
      headers: { "Content-Type": "audio/wav", "Cache-Control": "no-store" },
    });
  }

  if (provider === "gemini") {
    try {
      const ai = getGenAI();
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash-preview-tts",
        contents: [{ role: "user", parts: [{ text }] }],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: voice || "Kore",
              },
            },
          },
        },
      });

      const part = response.candidates?.[0]?.content?.parts?.find(
        (p) => p.inlineData?.data,
      );
      const b64 = part?.inlineData?.data;
      const mime = part?.inlineData?.mimeType ?? "audio/L16;rate=24000";
      if (!b64) {
        return Response.json({ error: "Gemini TTS returned no audio data." }, { status: 502 });
      }

      const raw = Buffer.from(b64, "base64");
      const wav = mime.includes("wav") ? raw : wrapPcm16ToWav(raw, 24000, 1);
      return new Response(new Uint8Array(wav), {
        headers: { "Content-Type": "audio/wav", "Cache-Control": "no-store" },
      });
    } catch (err) {
      return Response.json(
        { error: err instanceof Error ? err.message : "Gemini TTS failed" },
        { status: 500 },
      );
    }
  }

  return Response.json({ error: `Unsupported provider: ${provider}` }, { status: 400 });
}

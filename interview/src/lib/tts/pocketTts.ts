"use client";

/**
 * Browser-side Kyutai Pocket TTS (`pocket-tts-js` ONNX Web Worker).
 *
 * Uses the conversational `michal` preset voice with INT8 quantization and
 * Cache Storage persistence so subsequent visits load from disk.
 * Falls back to Piper WASM in `engine.ts` if Pocket TTS is unavailable.
 */

import type { PocketTTS, ProgressInfo } from "pocket-tts-js";

export const POCKET_DEFAULT_VOICE = "alba";
const VOICE_FALLBACK_ORDER = ["alba", "michal", "michael", "marius"];

export type PocketTtsStatus =
  | "unsupported"
  | "idle"
  | "downloading"
  | "warming"
  | "ready"
  | "error";

export interface PocketTtsSnapshot {
  status: PocketTtsStatus;
  voiceId: string;
  loaded: number;
  total: number;
  error?: string;
}

const listeners = new Set<() => void>();

let snapshot: PocketTtsSnapshot = {
  status: "idle",
  voiceId: POCKET_DEFAULT_VOICE,
  loaded: 0,
  total: 0,
};

let ttsInstance: PocketTTS | null = null;
let loadedVoiceRef: string | null = null;
let warming: Promise<boolean> | null = null;
let synthChain: Promise<unknown> = Promise.resolve();

function emit() {
  for (const fn of listeners) fn();
}

function patch(next: Partial<PocketTtsSnapshot>) {
  snapshot = { ...snapshot, ...next };
  emit();
}

export function getPocketTtsSnapshot(): PocketTtsSnapshot {
  return snapshot;
}

export function subscribePocketTts(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function isPocketTtsSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof WebAssembly !== "undefined" &&
    typeof Worker !== "undefined" &&
    "caches" in window
  );
}

export function isPocketTtsReady(): boolean {
  return Boolean(ttsInstance?.ready && loadedVoiceRef);
}

/** Encodes raw Float32 PCM samples into a 16-bit mono WAV ArrayBuffer. */
function encodePcmWav(chunks: Float32Array[], sampleRate: number): ArrayBuffer {
  let totalSamples = 0;
  for (const c of chunks) totalSamples += c.length;

  const dataSize = totalSamples * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (const chunk of chunks) {
    for (let i = 0; i < chunk.length; i++) {
      const clamped = Math.max(-1, Math.min(1, chunk[i]));
      view.setInt16(
        offset,
        clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff,
        true,
      );
      offset += 2;
    }
  }
  return buffer;
}

async function resolveAndLoadVoice(
  tts: PocketTTS,
  preferred: string,
): Promise<string> {
  const available = tts.predefinedVoices ?? [];
  const candidates = [
    preferred,
    ...VOICE_FALLBACK_ORDER.filter((v) => v !== preferred),
    ...available,
  ];

  for (const candidate of candidates) {
    if (available.length > 0 && !available.includes(candidate)) continue;
    try {
      const ref = await tts.loadVoice(candidate);
      if (ref) {
        patch({ voiceId: candidate });
        return ref;
      }
    } catch {
      /* try next candidate */
    }
  }
  throw new Error(`Unable to load Pocket TTS voice '${preferred}'.`);
}

/**
 * Downloads (once, cached in Cache Storage) and warms up Pocket TTS with `michal`.
 */
export async function warmUpPocketTts(
  voiceId: string = POCKET_DEFAULT_VOICE,
  onProgress?: (loaded: number, total: number) => void,
): Promise<boolean> {
  if (!isPocketTtsSupported()) {
    patch({ status: "unsupported", voiceId });
    return false;
  }
  if (isPocketTtsReady() && snapshot.voiceId === voiceId) return true;
  if (warming) return warming;

  const run = async (): Promise<boolean> => {
    try {
      patch({ status: "downloading", voiceId, loaded: 0, total: 140_000_000, error: undefined });
      const loadPocketModule = new Function(
        "url",
        "return import(url)",
      ) as (url: string) => Promise<typeof import("pocket-tts-js")>;
      const { PocketTTS } = await loadPocketModule("/pocket-tts/index.js");
      const tts = new PocketTTS({
        language: "english_2026-04",
        quantized: true,
        voiceCloning: false,
        cache: true,
      });

      const fileProgress = new Map<string, { loaded: number; total: number }>();
      await tts.load((info: ProgressInfo) => {
        if (info.type === "progress" && info.label && typeof info.loaded === "number") {
          fileProgress.set(info.label, {
            loaded: info.loaded,
            total: info.total ?? info.loaded,
          });
          let loadedSum = 0;
          let totalSum = 0;
          for (const entry of fileProgress.values()) {
            loadedSum += entry.loaded;
            totalSum += entry.total;
          }
          const total = Math.max(totalSum, 140_000_000);
          patch({ status: "downloading", loaded: loadedSum, total });
          onProgress?.(loadedSum, total);
        }
      });

      patch({ status: "warming" });
      const voiceRef = await resolveAndLoadVoice(tts, voiceId);
      ttsInstance = tts;
      loadedVoiceRef = voiceRef;
      patch({
        status: "ready",
        loaded: snapshot.total || 140_000_000,
        total: snapshot.total || 140_000_000,
      });
      return true;
    } catch (error) {
      console.warn("[pocket-tts] warm-up failed", error);
      patch({
        status: "error",
        error: error instanceof Error ? error.message : "Pocket TTS warm-up failed",
      });
      return false;
    }
  };

  const promise = run();
  warming = promise;
  try {
    return await promise;
  } finally {
    warming = null;
  }
}

/**
 * Synthesizes `text` using Pocket TTS (`michal`) and returns a WAV ArrayBuffer,
 * or null if Pocket TTS is unavailable/fails (caller falls back to Piper WASM).
 */
export function streamPocketSpeech(
  text: string,
  onChunkPcm: (samples: Float32Array, sampleRate: number) => void | Promise<void>,
  options?: { prebufferSec?: number },
): Promise<boolean> {
  const task = synthChain.then(async (): Promise<boolean> => {
    const clean = text.trim();
    if (!clean) return false;
    if (!isPocketTtsReady()) {
      const ok = await warmUpPocketTts(snapshot.voiceId);
      if (!ok) return false;
    }
    if (!ttsInstance || !loadedVoiceRef) return false;

    const sampleRate = ttsInstance.sampleRate || 24_000;
    const prebufferSamples = Math.round((options?.prebufferSec ?? 0.9) * sampleRate);
    let buffered: Float32Array[] = [];
    let bufferedLen = 0;
    let flushedPrebuffer = prebufferSamples <= 0;
    let emittedAny = false;

    const concatChunks = (parts: Float32Array[], totalLen: number) => {
      const merged = new Float32Array(totalLen);
      let off = 0;
      for (const p of parts) {
        merged.set(p, off);
        off += p.length;
      }
      return merged;
    };

    try {
      await ttsInstance.generate(clean, {
        voice: loadedVoiceRef,
        onChunk: (audio) => {
          if (!audio?.length) return;
          emittedAny = true;
          if (!flushedPrebuffer) {
            buffered.push(audio);
            bufferedLen += audio.length;
            if (bufferedLen >= prebufferSamples) {
              flushedPrebuffer = true;
              const merged = concatChunks(buffered, bufferedLen);
              buffered = [];
              bufferedLen = 0;
              void onChunkPcm(merged, sampleRate);
            }
          } else {
            void onChunkPcm(audio, sampleRate);
          }
        },
      });
      if (!flushedPrebuffer && bufferedLen > 0) {
        void onChunkPcm(concatChunks(buffered, bufferedLen), sampleRate);
      }
      return emittedAny;
    } catch (error) {
      console.warn("[pocket-tts] streaming synthesis failed", error);
      return emittedAny;
    }
  });

  synthChain = task.catch(() => null);
  return task;
}

export function synthesizePocketSpeech(text: string): Promise<ArrayBuffer | null> {
  const task = synthChain.then(async (): Promise<ArrayBuffer | null> => {
    const clean = text.trim();
    if (!clean) return null;
    if (!isPocketTtsReady()) {
      const ok = await warmUpPocketTts(snapshot.voiceId);
      if (!ok) return null;
    }
    if (!ttsInstance || !loadedVoiceRef) return null;

    try {
      const chunks: Float32Array[] = [];
      await ttsInstance.generate(clean, {
        voice: loadedVoiceRef,
        onChunk: (audio) => {
          if (audio?.length) chunks.push(audio);
        },
      });
      if (chunks.length === 0) return null;
      return encodePcmWav(chunks, ttsInstance.sampleRate || 24_000);
    } catch (error) {
      console.warn("[pocket-tts] synthesis failed", error);
      return null;
    }
  });

  synthChain = task.catch(() => null);
  return task;
}

export function resetPocketTts() {
  try {
    ttsInstance?.destroy();
  } catch {
    /* ignore */
  }
  ttsInstance = null;
  loadedVoiceRef = null;
  patch({ status: "idle", loaded: 0, total: 0, error: undefined });
}

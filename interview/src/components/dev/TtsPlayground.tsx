"use client";

import * as React from "react";
import { AudioQueue } from "@/lib/audio/audioQueue";

const GROQ_VOICES = ["troy", "diana", "hannah", "autumn", "austin", "daniel"];
const GEMINI_VOICES = ["Kore", "Puck", "Charon", "Fenrir", "Aoede", "Achernar"];

interface BrowserVoiceInfo {
  voiceURI: string;
  name: string;
  lang: string;
  localService: boolean;
  default: boolean;
}

export function TtsPlayground() {
  const [text, setText] = React.useState(
    "Before writing any code, walk me through how you are thinking about solving this problem.",
  );
  const [voices, setVoices] = React.useState<BrowserVoiceInfo[]>([]);
  const [englishOnly, setEnglishOnly] = React.useState(true);
  const [voiceFilter, setVoiceFilter] = React.useState("");
  const [rate, setRate] = React.useState(1.0);
  const [pitch, setPitch] = React.useState(1.0);
  const [activeVoiceUri, setActiveVoiceUri] = React.useState<string | null>(null);

  const [groqVoice, setGroqVoice] = React.useState("troy");
  const [geminiVoice, setGeminiVoice] = React.useState("Kore");
  const [busy, setBusy] = React.useState(false);
  const [log, setLog] = React.useState<string[]>([]);
  const [synthMs, setSynthMs] = React.useState<number | null>(null);
  const [lastEngine, setLastEngine] = React.useState<string>("—");

  const queueRef = React.useRef<AudioQueue | null>(null);
  const append = (line: string) =>
    setLog((prev) => [
      `${new Date().toISOString().slice(11, 19)}  ${line}`,
      ...prev.slice(0, 50),
    ]);

  React.useEffect(() => {
    if (!queueRef.current) queueRef.current = new AudioQueue();
    return () => {
      queueRef.current?.destroy();
      queueRef.current = null;
    };
  }, []);

  React.useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices().map((v) => ({
        voiceURI: v.voiceURI,
        name: v.name,
        lang: v.lang,
        localService: v.localService,
        default: v.default,
      }));
      setVoices(list);
    };
    loadVoices();
    window.speechSynthesis.addEventListener("voiceschanged", loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", loadVoices);
    };
  }, []);

  const filteredVoices = React.useMemo(() => {
    const q = voiceFilter.trim().toLowerCase();
    return voices.filter((v) => {
      if (englishOnly && !v.lang.toLowerCase().startsWith("en")) return false;
      if (!q) return true;
      return v.name.toLowerCase().includes(q) || v.lang.toLowerCase().includes(q);
    });
  }, [voices, englishOnly, voiceFilter]);

  const handleSpeakBrowserVoice = (info: BrowserVoiceInfo) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const rawVoice = window.speechSynthesis
      .getVoices()
      .find((v) => v.voiceURI === info.voiceURI);
    if (!rawVoice) return;

    const started = performance.now();
    const utter = new SpeechSynthesisUtterance(text);
    utter.voice = rawVoice;
    utter.rate = rate;
    utter.pitch = pitch;

    setActiveVoiceUri(info.voiceURI);
    utter.onstart = () => {
      const elapsed = Math.round(performance.now() - started);
      setSynthMs(elapsed);
      setLastEngine(`${info.name} (${info.lang})`);
      append(`browser voice "${info.name}" started in ${elapsed} ms`);
    };
    utter.onend = () => {
      setActiveVoiceUri((cur) => (cur === info.voiceURI ? null : cur));
    };
    utter.onerror = (e) => {
      setActiveVoiceUri((cur) => (cur === info.voiceURI ? null : cur));
      append(`browser voice "${info.name}" error: ${e.error}`);
    };
    window.speechSynthesis.speak(utter);
  };

  const handleSpeakCloud = async (provider: "groq" | "gemini", voice: string) => {
    const queue = queueRef.current;
    if (!queue) return;
    setBusy(true);
    await queue.resume();
    const started = performance.now();
    try {
      const res = await fetch("/api/tts/benchmark", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider, text, voice }),
      });
      const elapsed = Math.round(performance.now() - started);
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as { error?: string } | null;
        append(`${provider} error (${res.status}, ${elapsed} ms): ${err?.error ?? "failed"}`);
        setBusy(false);
        return;
      }
      const wav = await res.arrayBuffer();
      const kb = Math.round(wav.byteLength / 1024);
      setSynthMs(elapsed);
      setLastEngine(`${provider.toUpperCase()} (${voice})`);
      append(`${provider} (${voice}) ok · ${elapsed} ms · ${kb} KB`);
      await queue.enqueueAudio(`${provider}-${Date.now()}`, text, wav);
    } catch (err) {
      append(`${provider} network error: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-dvh bg-[#f7f5f0] p-6 text-[#1a1917] sm:p-10">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#e5dfd3] pb-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Browser &amp; Server TTS Playground</h1>
            <p className="mt-1 text-sm text-[#57534e]">
              Audition all {voices.length} available browser voices alongside server-side TTS—zero browser hang.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              queueRef.current?.flush();
              window.speechSynthesis?.cancel();
              setActiveVoiceUri(null);
            }}
            className="rounded-lg border border-[#cfc7b8] bg-white px-3.5 py-2 text-xs font-medium text-[#1a1917] hover:bg-[#efeae0]"
          >
            Stop all audio
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-[#e5dfd3] bg-white p-4">
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#78716c]">
              Last Played
            </p>
            <p className="mt-1.5 font-mono text-lg font-semibold">
              {synthMs !== null ? `${synthMs} ms` : "—"}
            </p>
            <p className="mt-1 truncate text-xs text-[#57534e]">Engine: {lastEngine}</p>
          </div>

          <div className="rounded-xl border border-[#e5dfd3] bg-white p-4">
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#78716c]">
              Available Browser Voices
            </p>
            <p className="mt-1.5 font-mono text-lg font-semibold">
              {filteredVoices.length} shown ({voices.length} total)
            </p>
            <p className="mt-1 text-xs text-[#57534e]">
              Cloud/Network voices in Chrome often sound much more natural than local OS voices.
            </p>
          </div>
        </div>

        {/* Test sentence + sliders */}
        <div className="space-y-4 rounded-xl border border-[#e5dfd3] bg-white p-5">
          <label className="block">
            <span className="text-xs font-medium text-[#57534e]">Test sentence</span>
            <textarea
              rows={2}
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#e5dfd3] bg-[#f7f5f0]/60 p-3 text-sm text-[#1a1917] focus:border-[#b84a27] focus:bg-white focus:outline-none"
            />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex items-center justify-between gap-3 rounded-lg border border-[#e5dfd3] bg-[#f7f5f0]/50 px-3 py-2 text-xs">
              <span className="font-medium text-[#57534e]">Rate: {rate.toFixed(2)}x</span>
              <input
                type="range"
                min="0.7"
                max="1.3"
                step="0.05"
                value={rate}
                onChange={(e) => setRate(Number(e.target.value))}
                className="w-36 accent-[#b84a27]"
              />
            </label>
            <label className="flex items-center justify-between gap-3 rounded-lg border border-[#e5dfd3] bg-[#f7f5f0]/50 px-3 py-2 text-xs">
              <span className="font-medium text-[#57534e]">Pitch: {pitch.toFixed(2)}</span>
              <input
                type="range"
                min="0.8"
                max="1.2"
                step="0.05"
                value={pitch}
                onChange={(e) => setPitch(Number(e.target.value))}
                className="w-36 accent-[#b84a27]"
              />
            </label>
          </div>
        </div>

        {/* Browser Web Speech Voices List */}
        <section className="space-y-3 rounded-xl border border-[#e5dfd3] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold">All Available Browser Voices</h2>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="search"
                value={voiceFilter}
                onChange={(e) => setVoiceFilter(e.target.value)}
                placeholder="Filter voices..."
                className="h-8 rounded-lg border border-[#e5dfd3] bg-[#f7f5f0]/60 px-2.5 text-xs focus:border-[#b84a27] focus:bg-white focus:outline-none"
              />
              <label className="inline-flex items-center gap-1.5 text-xs text-[#57534e]">
                <input
                  type="checkbox"
                  checked={englishOnly}
                  onChange={(e) => setEnglishOnly(e.target.checked)}
                  className="accent-[#b84a27]"
                />
                English only
              </label>
            </div>
          </div>

          {filteredVoices.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#57534e]">
              No matching browser voices found. Try unchecking &ldquo;English only&rdquo; or refreshing.
            </p>
          ) : (
            <div className="grid max-h-[380px] gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
              {filteredVoices.map((v) => {
                const isPlaying = activeVoiceUri === v.voiceURI;
                return (
                  <div
                    key={v.voiceURI}
                    className={`flex items-center justify-between gap-2 rounded-xl border p-3 transition-colors ${
                      isPlaying
                        ? "border-[#b84a27] bg-[#b84a27]/5"
                        : "border-[#e5dfd3] bg-[#f7f5f0]/40 hover:bg-[#f7f5f0]"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[#1a1917]">{v.name}</p>
                      <p className="mt-0.5 font-mono text-[10.5px] text-[#57534e]">
                        {v.lang} · {v.localService ? "Local" : "Network"}
                        {v.default ? " · Default" : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSpeakBrowserVoice(v)}
                      className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                        isPlaying
                          ? "bg-[#b84a27] text-white"
                          : "border border-[#cfc7b8] bg-white text-[#1a1917] hover:bg-[#1a1917] hover:text-white"
                      }`}
                    >
                      {isPlaying ? "Speaking..." : "Play"}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Server-side TTS Comparison */}
        <section className="grid gap-3 rounded-xl border border-[#e5dfd3] bg-white p-5 sm:grid-cols-2">
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[#e5dfd3] bg-[#f7f5f0]/50 p-3">
            <span className="text-xs font-semibold">Groq Orpheus (Server)</span>
            <div className="flex items-center gap-1.5">
              <select
                value={groqVoice}
                onChange={(e) => setGroqVoice(e.target.value)}
                className="rounded border border-[#e5dfd3] bg-white px-2 py-1 text-xs"
              >
                {GROQ_VOICES.map((v) => (
                  <option key={v} value={v}>{v}</option>
                ))}
              </select>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSpeakCloud("groq", groqVoice)}
                className="rounded bg-[#1a1917] px-2.5 py-1 text-xs font-medium text-white disabled:opacity-50"
              >
                Test
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-xl border border-[#e5dfd3] bg-[#f7f5f0]/50 p-3">
            <span className="text-xs font-semibold">Gemini 2.5 TTS (Server)</span>
            <div className="flex items-center gap-1.5">
              <select
                value={geminiVoice}
                onChange={(e) => setGeminiVoice(e.target.value)}
                className="rounded border border-[#e5dfd3] bg-white px-2 py-1 text-xs"
              >
                {GEMINI_VOICES.map((v) => (
                  <option key={v} value={v}>{v}</option>
                ))}
              </select>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSpeakCloud("gemini", geminiVoice)}
                className="rounded bg-[#1a1917] px-2.5 py-1 text-xs font-medium text-white disabled:opacity-50"
              >
                Test
              </button>
            </div>
          </div>
        </section>

        <div className="rounded-xl border border-[#e5dfd3] bg-[#1a1917] p-4 font-mono text-xs text-[#e7e5e4]">
          <p className="mb-2 text-[11px] uppercase tracking-wider text-[#a8a29e]">Log</p>
          {log.length === 0 ? (
            <p className="text-[#78716c]">No events yet.</p>
          ) : (
            <div className="max-h-48 space-y-1 overflow-y-auto">
              {log.map((entry, idx) => (
                <div key={idx}>{entry}</div>
              ))}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

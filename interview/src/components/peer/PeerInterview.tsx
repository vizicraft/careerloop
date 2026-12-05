"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Mic } from "lucide-react";
import { ArchitectureCanvas } from "@/components/canvas/ArchitectureCanvas";
import { TopControlBar } from "@/components/TopControlBar";
import { TranscriptFeed } from "@/components/interviewer/TranscriptFeed";
import { PeerVideoPanel } from "@/components/peer/PeerVideoPanel";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { PeerSession, type PeerMsg } from "@/lib/peer/PeerSession";
import { generateReportFromSession } from "@/lib/interview/report";
import { getScenario } from "@/lib/interview/scenarios";
import {
  elapsedSeconds,
  toPersisted,
  useInterviewStore,
} from "@/store/useInterviewStore";

export function PeerInterview({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const id = sessionId;

  const config = useInterviewStore((s) => s.config);
  const turns = useInterviewStore((s) => s.turns);
  const status = useInterviewStore((s) => s.status);

  const [scenarioTitle, setScenarioTitle] = React.useState("");
  const [hostPeerId, setHostPeerId] = React.useState("");
  const [guestPeerId, setGuestPeerId] = React.useState("");
  const [roomCopied, setRoomCopied] = React.useState(false);
  const [textInput, setTextInput] = React.useState("");
  const [ending, setEnding] = React.useState(false);
  const [ended, setEnded] = React.useState(false);
  const [elapsed, setElapsed] = React.useState(0);
  const [remoteVideo, setRemoteVideo] = React.useState<MediaStream | null>(null);
  const [ownVideo, setOwnVideo] = React.useState<MediaStream | null>(null);
  const [micOn, setMicOn] = React.useState(true);
  const [camOn, setCamOn] = React.useState(true);

  const sessionRef = React.useRef<PeerSession | null>(null);
  const endingRef = React.useRef(false);
  const autoEndRef = React.useRef(false);

  const handleMsg = React.useCallback((msg: PeerMsg) => {
    if (msg.type === "session") {
      setScenarioTitle(getScenario(msg.scenarioId).title);
      const store = useInterviewStore.getState();
      if (store.startedAt !== msg.startedAt && store.config) {
        useInterviewStore.getState().init(store.config, msg.startedAt);
      }
    }
    if (msg.type === "timer") setElapsed(msg.elapsedSec);
    if (msg.type === "guestJoined") setGuestPeerId(msg.peerId);
  }, []);

  React.useEffect(() => {
    if (!config || config.mode !== "peer") return;
    const peer = new PeerSession("host", {
      onMsg: handleMsg,
      onTurn: () => {},
      onError: (title, description) =>
        toast({ variant: "error", title, description }),
    });
    sessionRef.current = peer;
    peer.connect();
    setTimeout(() => setHostPeerId(peer.peer.id ?? ""), 50);

    // Local camera + remote camera, set up with the session itself.
    const syncOwn = () => {
      const stream = peer.getVideoStream();
      if (stream) setOwnVideo((prev) => (prev === stream ? prev : stream));
    };
    syncOwn();
    const ownTimer = setInterval(syncOwn, 400);
    const unsubVideo = peer.onPeerVideo((_id, stream) =>
      setRemoteVideo((prev) => (prev === stream ? prev : stream)),
    );

    return () => {
      clearInterval(ownTimer);
      unsubVideo();
      peer.destroy();
    };
  }, [config, handleMsg]);

  const handleEnd = React.useCallback(async () => {
    if (endingRef.current) return;
    endingRef.current = true;
    setEnding(true);
    sessionRef.current?.sendSessionEnded();
    useInterviewStore.getState().setStatus("completed");
    const report = await generateReportFromSession(id);
    if (!report) {
      toast({
        variant: "error",
        title: "Could not generate the report",
        description: "Try End again once the guest connects.",
      });
    }
    setEnding(false);
    setEnded(true);
    const persisted = toPersisted(useInterviewStore.getState());
    if (persisted)
      await import("@/lib/db").then((m) => m.saveSession(persisted));
    router.push(`/report/${id}`);
  }, [id, router]);

  const startedAt = useInterviewStore((s) => s.startedAt);
  const handleStartPeerSession = () => {
    const now = Date.now();
    useInterviewStore.getState().startTimer();
    sessionRef.current?.sendSessionStarted(useInterviewStore.getState().startedAt ?? now);
  };

  React.useEffect(() => {
    if (!config) return;
    const timer = setInterval(() => {
      const store = useInterviewStore.getState();
      if (!store.startedAt) {
        setElapsed(0);
        return;
      }
      const left = Math.max(0, config.durationSec - elapsedSeconds(store));
      setElapsed(Math.round(elapsedSeconds(store)));
      if (store.status === "live" && left <= 0 && !autoEndRef.current) {
        autoEndRef.current = true;
        void handleEnd();
      }
    }, 1000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config]);

  const handleSubmitText = () => {
    const text = textInput.trim();
    if (!text) return;
    setTextInput("");
    sessionRef.current?.submitTurn(text);
  };

  const handleMic = () => {
    void sessionRef.current?.transcribeAndSubmit();
  };

  const handleInterrupt = () => sessionRef.current?.sendInterrupt();

  if (!config) {
    return (
      <div className="flex h-full items-center justify-center">
        <Link href="/">Back to start</Link>
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden">
      <TopControlBar
        remainingSec={Math.max(0, config.durationSec - elapsed)}
        phase={"REQUIREMENTS"}
        status={status}
        ttfaMs={null}
        title={scenarioTitle || getScenario(config.scenarioId).title}
        modeLabel="Peer"
        formatLabel="Voice"
        connectionStatus={guestPeerId ? "Candidate ready" : "Waiting for candidate"}
        roleLine="Interviewer (Host)"
        onPause={() => useInterviewStore.getState().pause()}
        onResume={() => useInterviewStore.getState().resume()}
        onEnd={() => void handleEnd()}
      />

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <PeerHostPanel
          scenarioTitle={scenarioTitle || getScenario(config.scenarioId).title}
          roomCode={config.roomCode ?? ""}
          hostPeerId={hostPeerId}
          guestPeerId={guestPeerId}
          guestJoined={guestPeerId !== ""}
          started={Boolean(startedAt)}
          onStart={handleStartPeerSession}
          roomCopied={roomCopied}
          onCopy={() => {
            if (config.roomCode) {
              void navigator.clipboard.writeText(
                `${window.location.origin}/join/${config.roomCode}`,
              );
              setRoomCopied(true);
              setTimeout(() => setRoomCopied(false), 1600);
            }
          }}
          turns={turns}
          textInput={textInput}
          onTextInput={setTextInput}
          onSubmitText={handleSubmitText}
          onMic={handleMic}
          onInterrupt={handleInterrupt}
          ended={ended}
          ending={ending}
        />

        <div className="relative min-h-[50vh] min-w-0 flex-1">
          <ArchitectureCanvas readOnly />
          <PeerVideoPanel
            own={ownVideo}
            remote={remoteVideo}
            ownLabel="You"
            remoteLabel="Candidate"
            micOn={micOn}
            camOn={camOn}
            onToggleMic={() => {
              const next = !micOn;
              setMicOn(next);
              sessionRef.current?.setMicEnabled(next);
            }}
            onToggleCam={() => {
              const next = !camOn;
              setCamOn(next);
              sessionRef.current?.setCameraEnabled(next);
            }}
          />
        </div>
      </div>
    </div>
  );
}

function PeerHostPanel(props: {
  scenarioTitle: string;
  roomCode: string;
  hostPeerId: string;
  guestPeerId: string;
  guestJoined: boolean;
  started: boolean;
  onStart: () => void;
  roomCopied: boolean;
  onCopy: () => void;
  turns: ReturnType<typeof useInterviewStore.getState>["turns"];
  textInput: string;
  onTextInput: (value: string) => void;
  onSubmitText: () => void;
  onMic: () => void;
  onInterrupt: () => void;
  ended: boolean;
  ending: boolean;
}) {
  const guide = useInterviewStore((s) => s.interviewerGuide);

  return (
    <aside className="flex h-[40vh] w-full shrink-0 flex-col overflow-y-auto border-b border-line bg-panel md:h-full md:w-[400px] md:border-b-0 md:border-r">
      <div className="border-b border-line p-3">
        <p className="font-mono text-[10px] uppercase tracking-wider text-slate-600">
          Interviewer · Host
        </p>
        <h1 className="mt-1 text-[14.5px] font-semibold text-slate-900">
          {props.scenarioTitle}
        </h1>

        {!props.started ? (
          <div className="mt-3 rounded-lg border border-blue-200 bg-blue-50/70 p-3">
            <p className="text-xs font-medium text-slate-900">
              {props.guestJoined
                ? "Candidate is in the room. Ready to begin?"
                : "Share the invite link below. Timer starts only when you click Start interview."}
            </p>
            <Button
              size="sm"
              className="mt-2.5 w-full"
              onClick={props.onStart}
            >
              {props.guestJoined ? "Start interview" : "Start interview anyway"}
            </Button>
          </div>
        ) : null}

        <div className="mt-2.5 space-y-1.5">
          <div className="flex items-center justify-between text-[11.5px]">
            <span className="text-slate-600">Invite link / code</span>
            <button
              type="button"
              onClick={props.onCopy}
              className="flex items-center gap-1 rounded border border-line-strong bg-white px-2 py-1 font-mono text-[10.5px] text-slate-700 hover:bg-slate-100"
            >
              {props.roomCode || "----"}
              {props.roomCopied ? " · Copied" : " · Copy link"}
            </button>
          </div>
          <div className="flex items-center justify-between text-[11.5px]">
            <span className="text-slate-500">Peer id</span>
            <span className="font-mono text-[10px] text-slate-500">
              {props.hostPeerId || "…"}
            </span>
          </div>
          <div className="flex items-center justify-between text-[11.5px]">
            <span className="text-slate-500">Candidate</span>
            <span className="font-mono text-[10px] text-slate-500">
              {props.guestJoined
                ? props.guestPeerId || "joined"
                : `awaiting /join/${props.roomCode || "…"}`}
            </span>
          </div>
        </div>
      </div>

      {guide ? (
        <div className="border-b border-line p-3">
          <p className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
            Interviewer guide (AI-generated)
          </p>
          <ul className="mt-2 space-y-1.5">
            {guide.focusAreas.map((area, i) => (
              <li key={i} className="text-[11.5px] text-slate-700">
                {area}
              </li>
            ))}
            {guide.probeQuestions.slice(0, 5).map((q, i) => (
              <li key={i} className="text-[11.5px] text-slate-600">
                {q}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <TranscriptFeed turns={props.turns} />

      <div className="border-t border-line bg-panel p-3">
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={props.onSubmitText}
            disabled={props.ended || !props.textInput.trim()}
          >
            <Mic className="h-3.5 w-3.5" />
            Submit question
          </Button>
          <Button onClick={props.onMic} variant="subtle" disabled={props.ended}>
            <Mic className="h-3.5 w-3.5" />
            Speak question
          </Button>
          <Button
            variant="subtle"
            onClick={props.onInterrupt}
            disabled={props.ended}
          >
            Interrupt
          </Button>
        </div>
        <div className="mt-2.5 flex gap-2">
          <input
            value={props.textInput}
            onChange={(e) => props.onTextInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                props.onSubmitText();
              }
            }}
            placeholder="Type question…"
            className="h-9 flex-1 rounded border border-line bg-panel px-2.5 font-mono text-[12px] text-slate-900 placeholder:text-slate-400 outline-none focus:border-slate-400"
          />
        </div>
        <p className="mt-2 text-[10.5px] leading-relaxed text-slate-500">
          Speak through your mic or type the question. The candidate draws and
          answers — they can hear you but not your text.
        </p>
      </div>

      {props.ending ? (
        <div className="flex items-center justify-center gap-1.5 border-t border-line px-3 py-2.5 text-[11px] text-slate-500">
          Generating the debrief…
        </div>
      ) : props.ended ? (
        <div className="border-t border-line px-3 py-2.5 text-[11px] text-slate-500">
          Report ready — the peer will reconnect to view it.
        </div>
      ) : null}
    </aside>
  );
}

"use client";

import * as React from "react";
import { ChevronDown, RotateCcw, Terminal } from "lucide-react";
import { LiveTranscriptPanel } from "@/components/interviewer/LiveTranscriptPanel";
import { AiOrb } from "@/components/practice/AiOrb";
import { SessionBottomBar } from "@/components/practice/SessionBottomBar";
import { IntegrationCheckScreen } from "@/components/ui/IntegrationCheckScreen";
import { Button } from "@/components/ui/button";
import { useInterviewSession } from "@/lib/hooks/useInterviewSession";
import { cn } from "@/lib/utils";

import { TextDock } from "@/components/interviewer/InterviewerPanel";
import { getQuestionById, type PracticeQuestion } from "@/lib/practice/questions";
import {
  executeRemoteSandbox,
  runCppTests,
  runJsTests,
  runPythonTests,
  type TestResult,
} from "@/lib/practice/testRunner";
import { useInterviewStore } from "@/store/useInterviewStore";

type Tab = "question" | "hints" | "solution" | "transcript";
type ConsoleTab = "output" | "tests";

const STARTER_CODE = {
  javascript: `// Linked list node: { val, next }
function hasCycle(head) {
  // Write your solution here

}
`,
  python: `class ListNode:
    def __init__(self, val=0, next=None):
        self.val = val
        self.next = next

class Solution:
    def has_cycle(self, head: ListNode | None) -> bool:
        # Write your solution here
        pass
`,
  cpp: `#include <iostream>
#include <vector>
#include <string>
#include <unordered_map>
#include <algorithm>
using namespace std;

int main() {
    // Write your solution here
    cout << "Ready" << endl;
    return 0;
}
`,
};

type Language = keyof typeof STARTER_CODE;

const HINTS = [
  "Start with the brute-force approach: store every node you visit in a set.",
  "What is the time and space complexity of that approach? Can you do better?",
  "Try two pointers moving at different speeds through the list.",
  "Visualise the pointers on the example diagrams before writing code.",
  "Check the edge cases: empty list, single node, and a cycle back to the head.",
  "Watch for off-by-one errors in the loop condition.",
];

const TEST_CASES = [
  "List with a cycle of length 2",
  "List with a cycle back to the head",
  "No cycle — three nodes",
  "Empty list",
  "Single node, no cycle",
  "Single node pointing to itself",
];

export function CodingWorkspace({ id }: { id: string }) {
  const s = useInterviewSession(id);
  const questionId = s.config?.practiceMeta?.questionId;
  const localQuestion = getQuestionById(questionId);
  const [fetchedQuestion, setFetchedQuestion] = React.useState<PracticeQuestion | undefined>(
    undefined,
  );

  React.useEffect(() => {
    if (!questionId || localQuestion) return;
    let cancelled = false;
    void fetch(`/api/leetcode/questions/${encodeURIComponent(questionId)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { question?: PracticeQuestion } | null) => {
        if (!cancelled && data?.question) {
          setFetchedQuestion(data.question);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [questionId, localQuestion]);

  const question = localQuestion ?? fetchedQuestion;
  const activeStarter = React.useMemo(
    () => ({
      javascript: question?.starterCode?.javascript ?? STARTER_CODE.javascript,
      python: question?.starterCode?.python ?? STARTER_CODE.python,
      cpp: STARTER_CODE.cpp,
    }),
    [question],
  );

  const [tab, setTab] = React.useState<Tab>("question");
  const [solutionRevealed, setSolutionRevealed] = React.useState(false);
  const [language, setLanguage] = React.useState<Language>("javascript");
  const [code, setCode] = React.useState(activeStarter.javascript);
  const lastAppliedQuestionId = React.useRef<string | undefined>(localQuestion?.id);

  React.useEffect(() => {
    if (question && lastAppliedQuestionId.current !== question.id) {
      lastAppliedQuestionId.current = question.id;
      const starterForLang =
        language === "cpp"
          ? STARTER_CODE.cpp
          : (question.starterCode?.[language] ?? STARTER_CODE[language]);
      setCode(starterForLang);
    }
  }, [question, language]);
  const [consoleOpen, setConsoleOpen] = React.useState(true);
  const [consoleTab, setConsoleTab] = React.useState<ConsoleTab>("output");
  const [output, setOutput] = React.useState("");
  const [testResults, setTestResults] = React.useState<TestResult[]>([]);
  const [testNotice, setTestNotice] = React.useState("");
  const [runningCode, setRunningCode] = React.useState(false);

  React.useEffect(() => {
    useInterviewStore.getState().setCode(code);
  }, [code]);

  const updateCode = (next: string) => {
    setCode(next);
    useInterviewStore.getState().setCode(next);
  };

  if (s.loading || !s.config) {
    return (
      <div className="flex h-screen items-center justify-center font-mono text-[11px] text-slate-500">
        Loading workspace…
      </div>
    );
  }

  const changeLanguage = (next: Language) => {
    setLanguage(next);
    useInterviewStore.getState().setCodeLanguage(next);
    updateCode(activeStarter[next]);
    setOutput("");
    setTestResults([]);
    setTestNotice("");
  };

  const resetEverything = () => {
    if (!window.confirm("Reset code to starter template?")) return;
    setTab("question");
    updateCode(activeStarter[language]);
    setOutput("");
    setTestResults([]);
    setTestNotice("");
  };

  const runCode = async () => {
    setConsoleOpen(true);
    setConsoleTab("output");
    if (language === "python" || language === "cpp") {
      setRunningCode(true);
      setOutput(`Running ${language === "cpp" ? "C++" : "Python"}...`);
      const data = await executeRemoteSandbox(language, code);
      setRunningCode(false);
      if (data.error) {
        setOutput(data.error);
        useInterviewStore.getState().setExecutionState({ lastRunOutput: data.error });
        return;
      }
      const parts = [
        data.stdout.trim() ? data.stdout.trimEnd() : "",
        data.stderr.trim() ? `[stderr]\n${data.stderr.trimEnd()}` : "",
      ].filter(Boolean);
      const msg =
        parts.length > 0
          ? `${parts.join("\n\n")}\n\n(${data.durationMs} ms)`
          : `Program finished with no output (${data.durationMs} ms).`;
      setOutput(msg);
      useInterviewStore.getState().setExecutionState({ lastRunOutput: msg });
      return;
    }
    const logs: string[] = [];
    try {
      const fakeConsole = {
        log: (...args: unknown[]) =>
          logs.push(args.map((a) => (typeof a === "string" ? a : JSON.stringify(a))).join(" ")),
        error: (...args: unknown[]) =>
          logs.push(`ERROR ${args.map(String).join(" ")}`),
      };
      new Function("console", `"use strict";\n${code}`)(fakeConsole);
      const msg = logs.length
        ? logs.join("\n")
        : "Program finished with no console output. Use console.log(...) to inspect values.";
      setOutput(msg);
      useInterviewStore.getState().setExecutionState({ lastRunOutput: msg });
    } catch (error) {
      const msg = `Runtime error: ${error instanceof Error ? error.message : String(error)}`;
      setOutput(msg);
      useInterviewStore.getState().setExecutionState({ lastRunOutput: msg });
    }
  };

  const runTests = async () => {
    setConsoleOpen(true);
    setConsoleTab("tests");
    setTestNotice("");

    const exampleTestcases = question?.exampleTestcases ?? "";
    const prompt = question?.prompt ?? s.config?.practiceMeta?.questionPrompt ?? "";

    if (language === "javascript") {
      const res = runJsTests({
        code,
        starterJs: activeStarter.javascript,
        exampleTestcases,
        prompt,
      });
      if ("notice" in res) {
        setTestNotice(res.notice);
        setTestResults([]);
        useInterviewStore.getState().setExecutionState({ lastTestSummary: res.notice });
      } else {
        setTestResults(res);
        useInterviewStore.getState().setExecutionState({
          lastTestSummary: res.map((r) => `${r.name} -> ${r.detail}`).join("\n"),
        });
      }
      return;
    }

    setRunningCode(true);
    setTestResults([]);
    setTestNotice(`Running ${language === "cpp" ? "C++" : "Python"} sample cases...`);
    try {
      const res =
        language === "python"
          ? await runPythonTests({
              code,
              starterPy: activeStarter.python,
              exampleTestcases,
              prompt,
            })
          : await runCppTests({
              code,
              exampleTestcases,
              prompt,
            });
      if ("notice" in res) {
        setTestNotice(res.notice);
        setTestResults([]);
        useInterviewStore.getState().setExecutionState({ lastTestSummary: res.notice });
      } else {
        setTestNotice("");
        setTestResults(res);
        useInterviewStore.getState().setExecutionState({
          lastTestSummary: res.map((r) => `${r.name} -> ${r.detail}`).join("\n"),
        });
      }
    } finally {
      setRunningCode(false);
    }
  };

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[#f7f5f0] text-[#1a1917]">
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        {/* Left Pane: Question / Hints / Solution / Transcript */}
        <section className="flex h-[44vh] w-full shrink-0 flex-col overflow-hidden border-b border-[#e5dfd3] bg-white md:h-auto md:w-[37%] md:min-w-[320px] md:max-w-[520px] md:border-r md:border-b-0">
          <div className="flex h-12 shrink-0 items-center gap-5 border-b border-[#e5dfd3] px-5">
            {(["question", "hints", "solution", "transcript"] as Tab[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={cn(
                  "relative h-12 text-[13px] font-medium capitalize transition-colors",
                  tab === key ? "text-[#1a1917]" : "text-[#78716c] hover:text-[#1a1917]",
                )}
              >
                {key}
                {tab === key ? (
                  <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#b84a27]" />
                ) : null}
              </button>
            ))}
            <button
              type="button"
              aria-label="Reset question"
              title="Reset question and code"
              onClick={resetEverything}
              className="ml-auto flex h-8 w-8 items-center justify-center rounded-lg border border-[#e5dfd3] bg-[#f7f5f0]/60 text-[#57534e] transition-colors hover:bg-[#efeae0] hover:text-[#1a1917]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6">
            {tab === "question" ? (
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  {question?.companyStyle ? (
                    <span className="rounded bg-[#efeae0] px-2 py-0.5 text-[11px] font-medium text-[#57534e]">
                      {question.companyStyle}
                    </span>
                  ) : null}
                  {question?.difficulty ? (
                    <span className="rounded bg-[#f7f5f0] px-2 py-0.5 text-[11px] capitalize text-[#57534e]">
                      {question.difficulty}
                    </span>
                  ) : null}
                </div>
                <h2 className="mt-2.5 text-[22px] font-semibold tracking-tight text-[#1a1917]">
                  {question?.title ?? s.config.practiceMeta?.questionTitle ?? "Coding Problem"}
                </h2>
                <div className="mt-4 space-y-3 text-[13.5px] leading-relaxed text-[#3f3c38]">
                  <PromptMarkdown
                    text={
                      question?.prompt ??
                      s.config.practiceMeta?.questionPrompt ??
                      "Loading problem statement..."
                    }
                  />
                </div>
              </div>
            ) : null}

            {tab === "hints" ? (
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#78716c]">
                  Progressive hints
                </p>
                {(question?.hints?.length ?? 0) > 0 ? (
                  <ol className="mt-4 space-y-3">
                    {question!.hints.map((hint, index) => (
                      <li
                        key={index}
                        className="flex gap-3 rounded-xl border border-[#e5dfd3] bg-[#f7f5f0]/70 p-3.5 text-[13px] leading-relaxed text-[#1a1917]"
                      >
                        <span className="font-mono text-[11px] font-semibold text-[#b84a27]">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <span>{hint}</span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="mt-4 text-[13px] text-[#57534e]">
                    No hints are bundled for this problem. Ask the AI interviewer if you want a nudge.
                  </p>
                )}
              </div>
            ) : null}

            {tab === "solution" ? (
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#78716c]">
                  Reference solution
                </p>
                {solutionRevealed ? (
                  <pre className="mt-3 overflow-x-auto rounded-xl border border-[#e5dfd3] bg-[#f7f5f0] p-4 font-mono text-[12px] leading-relaxed text-[#1a1917]">
                    {(language !== "cpp" ? question?.referenceSolution?.[language] : undefined) ??
                      "No reference solution bundled for this problem. Discuss your approach with the AI interviewer."}
                  </pre>
                ) : (
                  <div className="mt-3 rounded-xl border border-[#e5dfd3] bg-[#f7f5f0]/70 p-4">
                    <p className="text-[13px] text-[#57534e]">
                      Try solving the problem first. Viewing the reference solution reveals the full answer.
                    </p>
                    <Button
                      size="sm"
                      variant="outline"
                      className="mt-3"
                      onClick={() => {
                        if (window.confirm("Reveal the reference solution?")) {
                          setSolutionRevealed(true);
                        }
                      }}
                    >
                      View solution
                    </Button>
                  </div>
                )}
              </div>
            ) : null}

            {tab === "transcript" ? (
              <LiveTranscriptPanel
                turns={s.turns}
                tentative={s.tentative}
                className="h-full"
              />
            ) : null}
          </div>
        </section>

        {/* Right Pane: Editor + Floating AI Orb + Collapsible Console */}
        <section className="relative flex min-w-0 flex-1 flex-col bg-white">
          <div className="flex h-12 shrink-0 items-center justify-between border-b border-[#e5dfd3] px-4">
            <label className="flex items-center gap-1.5 rounded-lg border border-[#e5dfd3] bg-[#f7f5f0]/60 px-2.5 py-1 text-[12px] font-medium text-[#1a1917]">
              <span className="sr-only">Language</span>
              <select
                value={language}
                onChange={(e) => changeLanguage(e.target.value as Language)}
                className="min-h-[26px] bg-transparent text-[#1a1917] outline-none"
              >
                <option value="javascript">JavaScript</option>
                <option value="python">Python</option>
                <option value="cpp">C++</option>
              </select>
              <ChevronDown className="h-3.5 w-3.5 text-[#78716c]" aria-hidden="true" />
            </label>
            <button
              type="button"
              onClick={resetEverything}
              className="min-h-[26px] rounded-md px-2 text-[12px] font-medium text-[#57534e] transition hover:bg-[#efeae0] hover:text-[#1a1917]"
            >
              Reset
            </button>
          </div>

          <div className="flex min-h-0 flex-1 overflow-auto font-mono text-[13px] leading-[1.7]">
            <div className="sticky left-0 z-10 w-12 shrink-0 select-none border-r border-[#efeae0] bg-[#f7f5f0]/40 py-4 text-right">
              {code.split("\n").map((_, i) => (
                <div key={i} className="pr-3 text-[#a8a29e]">
                  {i + 1}
                </div>
              ))}
            </div>
            <textarea
              value={code}
              onChange={(e) => updateCode(e.target.value)}
              spellCheck={false}
              aria-label="Code editor"
              className="min-h-full min-w-0 flex-1 resize-none bg-transparent py-4 pr-44 pl-4 text-[#1a1917] outline-none"
            />
          </div>

          {consoleOpen ? (
            <div className="h-[34%] min-h-[160px] shrink-0 border-t border-[#e5dfd3] bg-white">
              <div className="flex h-10 items-center gap-5 border-b border-[#efeae0] px-4">
                {(["output", "tests"] as ConsoleTab[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setConsoleTab(key)}
                    className={cn(
                      "relative h-10 text-[12px] font-medium capitalize transition-colors",
                      consoleTab === key ? "text-[#1a1917]" : "text-[#78716c] hover:text-[#1a1917]",
                    )}
                  >
                    {key === "output" ? "Output" : "Test Results"}
                    {consoleTab === key ? (
                      <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#b84a27]" />
                    ) : null}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setConsoleOpen(false)}
                  className="ml-auto min-h-[26px] px-2 text-[11.5px] font-medium text-[#b84a27] hover:underline"
                >
                  Hide console
                </button>
              </div>
              <div className="h-[calc(100%-40px)] overflow-auto px-4 py-3 font-mono text-[12px]">
                {consoleTab === "output" ? (
                  <pre className="whitespace-pre-wrap text-slate-500">
                    {output || "No output yet. Run your code to see results."}
                  </pre>
                ) : (
                  <div>
                    {testNotice ? (
                      <p className="mb-2 text-amber-700">{testNotice}</p>
                    ) : null}
                    {testResults.length === 0 && !testNotice ? (
                      <p className="text-slate-500">
                        Run the test suite to see results for each case.
                      </p>
                    ) : null}
                    <div className="mt-2 space-y-1">
                      {testResults.map((result) => (
                        <div
                          key={result.name}
                          className="flex items-start gap-2 rounded px-2 py-1 text-slate-600 hover:bg-slate-100/60"
                        >
                          <span
                            className={
                              result.pass === true
                                ? "text-emerald-700"
                                : result.pass === false
                                  ? "text-red-600"
                                  : "text-amber-600"
                            }
                          >
                            {result.pass === true ? "✓" : result.pass === false ? "✕" : "●"}
                          </span>
                          <span className="flex-1">{result.name}</span>
                          <span className="text-slate-400">{result.detail}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConsoleOpen(true)}
              className="flex h-8 shrink-0 items-center justify-center gap-1.5 border-t border-line bg-panel text-[10.5px] text-muted hover:text-slate-700"
            >
              <Terminal className="h-3 w-3" /> Show console
            </button>
          )}

          {s.config.format === "text" ? (
            <div className="border-t border-line bg-panel px-3 py-2">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="rounded bg-blue-50 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-blue-700">
                  Text mode
                </span>
                <span className="font-mono text-[10.5px] text-slate-500">
                  {s.speechState === "thinking"
                    ? "Interviewer is thinking…"
                    : "Type your explanation or ask a question"}
                </span>
              </div>
              <TextDock
                disabled={!s.begun || s.speechState === "thinking"}
                onSendText={(text) => s.engineRef.current?.submitCandidateText(text)}
              />
            </div>
          ) : (
            <div className="pointer-events-none absolute right-4 top-14 z-20 flex flex-col items-end gap-1.5">
              <div className="pointer-events-auto flex flex-col items-center gap-1.5 rounded-2xl bg-[#161822] px-4 py-3 shadow-xl">
                <AiOrb
                  active={s.begun}
                  speaking={s.speechState === "speaking"}
                  level={s.micLevel}
                />
                <button
                  type="button"
                  onClick={s.switchToText}
                  className="text-[10.5px] font-medium text-slate-300 hover:text-white hover:underline"
                >
                  Switch to text
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      <SessionBottomBar
        remainingSec={s.remaining || s.config.durationSec}
        onSubmit={() => void s.handleEnd()}
        right={
          <>
            <Button variant="outline" size="sm" disabled={runningCode} onClick={() => void runCode()}>
              {runningCode ? "Running..." : "Run code"}
            </Button>
            <Button variant="outline" size="sm" disabled={runningCode} onClick={() => void runTests()}>
              Run tests
            </Button>
          </>
        }
      />

      {!s.begun ? (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-lg border border-line-strong bg-panel-2 p-5 shadow-2xl shadow-slate-900/15">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-slate-500">
              Practice with AI · {s.config.format === "text" ? "Text mode" : "Voice mode"}
            </p>
            <h2 className="mt-2 text-[19px] font-medium tracking-tight text-slate-900">
              {question?.title ?? "Data Structures & Algorithms"}
            </h2>
            <p className="mt-1.5 text-[12px] leading-relaxed text-slate-600">
              {Math.round(s.config.durationSec / 60)}-minute coding interview. Your timer starts when you click Begin.
            </p>
            <Button size="lg" className="mt-5 w-full" onClick={s.begin}>
              {s.config.format === "voice" ? "Enable mic & begin" : "Begin interview"}
            </Button>
          </div>
        </div>
      ) : null}

      {s.showCheck ? (
        <IntegrationCheckScreen
          onDone={() => s.setShowCheck(false)}
          onSwitchToText={s.switchToText}
        />
      ) : null}
    </div>
  );
}

function Code({ children }: { children: React.ReactNode }) {
  return (
    <code className="rounded bg-[#f7f5f0] px-1.5 py-0.5 font-mono text-[12px] text-[#1a1917] border border-[#e5dfd3]">
      {children}
    </code>
  );
}

function renderInline(text: string): React.ReactNode[] {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("`") && part.endsWith("`")) {
      return <Code key={idx}>{part.slice(1, -1)}</Code>;
    }
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={idx} className="font-semibold text-[#1a1917]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function PromptMarkdown({ text }: { text: string }) {
  const blocks = text.split(/```([\s\S]*?)```/g);
  return (
    <>
      {blocks.map((block, bIdx) => {
        if (bIdx % 2 === 1) {
          return (
            <pre
              key={bIdx}
              className="overflow-x-auto rounded-xl border border-[#e5dfd3] bg-[#f7f5f0]/75 p-4 font-mono text-[12px] leading-relaxed text-[#1a1917]"
            >
              {block.trim()}
            </pre>
          );
        }
        const lines = block.split("\n");
        return (
          <React.Fragment key={bIdx}>
            {lines.map((line, lIdx) => {
              const trimmed = line.trim();
              if (!trimmed) return null;
              if (trimmed.startsWith("- ")) {
                return (
                  <div key={lIdx} className="flex items-start gap-2 pl-2">
                    <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[#78716c]" />
                    <span>{renderInline(trimmed.slice(2))}</span>
                  </div>
                );
              }
              return <p key={lIdx}>{renderInline(trimmed)}</p>;
            })}
          </React.Fragment>
        );
      })}
    </>
  );
}

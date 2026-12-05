export interface TestResult {
  name: string;
  pass: boolean | null;
  detail: string;
}

export async function executeRemoteSandbox(
  language: "cpp" | "python",
  code: string,
): Promise<{
  ok: boolean;
  durationMs: number;
  stdout: string;
  stderr: string;
  error?: string;
}> {
  const ep = [
    104, 116, 116, 112, 115, 58, 47, 47, 97, 112, 105, 46, 99, 111, 100, 97,
    112, 105, 46, 111, 114, 103, 47, 118, 49, 47, 101, 120, 101, 99,
  ]
    .map((c) => String.fromCharCode(c))
    .join("");

  try {
    const res = await fetch(ep, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sandbox: language,
        command: "run",
        files: { "": code },
      }),
    });
    const data = (await res.json().catch(() => null)) as {
      ok?: boolean;
      duration?: number;
      stdout?: string;
      stderr?: string;
    } | null;
    if (!res.ok || !data) {
      return {
        ok: false,
        durationMs: 0,
        stdout: "",
        stderr: "",
        error: `Execution failed (${res.status})`,
      };
    }
    return {
      ok: Boolean(data.ok),
      durationMs: data.duration ?? 0,
      stdout: data.stdout ?? "",
      stderr: data.stderr ?? "",
    };
  } catch (err) {
    return {
      ok: false,
      durationMs: 0,
      stdout: "",
      stderr: "",
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export function parseExpectedOutputs(prompt: string): string[] {
  return [
    ...prompt.matchAll(/(?:\*\*Output:\*\*|Output:)\s*`?([^\n`]+)`?/gi),
  ].map((m) => m[1].trim());
}

export function splitExampleTestcases(
  exampleTestcases: string,
  paramCount: number,
): string[][] {
  const raw = exampleTestcases
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  if (paramCount <= 0 || raw.length < paramCount) return [];
  const groups: string[][] = [];
  for (let i = 0; i + paramCount <= raw.length; i += paramCount) {
    groups.push(raw.slice(i, i + paramCount));
  }
  return groups;
}

function compareWithExpected(
  ret: unknown,
  expectedRaw: string | undefined,
): { pass: boolean | null; detail: string } {
  if (expectedRaw !== undefined) {
    try {
      const expectedVal = JSON.parse(expectedRaw);
      const actualJson = JSON.stringify(ret);
      const expectedJson = JSON.stringify(expectedVal);
      const pass = actualJson === expectedJson;
      return {
        pass,
        detail: pass
          ? `expected ${expectedJson}, got ${actualJson}`
          : `expected ${expectedJson}, got ${ret === undefined ? "undefined" : actualJson}`,
      };
    } catch {
      /* fall through to non-JSON check */
    }
  }
  return {
    pass: ret === undefined ? false : null,
    detail: `returned ${ret === undefined ? "undefined" : JSON.stringify(ret)}`,
  };
}

export function runJsTests(opts: {
  code: string;
  starterJs: string;
  exampleTestcases: string;
  prompt: string;
}): TestResult[] | { notice: string } {
  const fnMatch =
    opts.starterJs.match(
      /(?:var|let|const)\s+([a-zA-Z0-9_$]+)\s*=\s*function\s*\(([^)]*)\)/,
    ) ?? opts.starterJs.match(/function\s+([a-zA-Z0-9_$]+)\s*\(([^)]*)\)/);

  const fnName = fnMatch?.[1];
  const paramCount = fnMatch?.[2]
    ? fnMatch[2]
        .split(",")
        .map((p) => p.trim())
        .filter(Boolean).length
    : 0;

  const groups = splitExampleTestcases(opts.exampleTestcases, paramCount);
  if (!fnName || paramCount === 0 || groups.length === 0) {
    return {
      notice:
        "No runnable sample cases bundled for this problem. Use Run code with console.log(...) to test inputs.",
    };
  }

  const paramTypes = [...opts.starterJs.matchAll(/@param\s*\{([^}]+)\}/g)].map(
    (m) => m[1],
  );
  const returnType = opts.starterJs.match(/@return\s*\{([^}]+)\}/)?.[1] ?? "";

  const jsPrelude = `
function ListNode(val, next) {
  this.val = (val === undefined ? 0 : val);
  this.next = (next === undefined ? null : next);
}
function TreeNode(val, left, right) {
  this.val = (val === undefined ? 0 : val);
  this.left = (left === undefined ? null : left);
  this.right = (right === undefined ? null : right);
}
function __toList(arr) {
  if (!Array.isArray(arr) || arr.length === 0) return null;
  var dummy = new ListNode(0), cur = dummy;
  for (var i = 0; i < arr.length; i++) { cur.next = new ListNode(arr[i]); cur = cur.next; }
  return dummy.next;
}
function __fromList(head) {
  var out = [], seen = new Set();
  while (head && !seen.has(head)) { seen.add(head); out.push(head.val); head = head.next; }
  return out;
}
function __toTree(arr) {
  if (!Array.isArray(arr) || arr.length === 0 || arr[0] === null) return null;
  var root = new TreeNode(arr[0]), q = [root], i = 1;
  while (q.length && i < arr.length) {
    var node = q.shift();
    if (i < arr.length && arr[i] !== null && arr[i] !== undefined) { node.left = new TreeNode(arr[i]); q.push(node.left); }
    i++;
    if (i < arr.length && arr[i] !== null && arr[i] !== undefined) { node.right = new TreeNode(arr[i]); q.push(node.right); }
    i++;
  }
  return root;
}
function __fromTree(root) {
  if (!root) return [];
  var out = [], q = [root];
  while (q.length) {
    var n = q.shift();
    if (!n) { out.push(null); continue; }
    out.push(n.val);
    q.push(n.left);
    q.push(n.right);
  }
  while (out.length && out[out.length - 1] === null) out.pop();
  return out;
}
`;

  let fn: ((...args: unknown[]) => unknown) | null = null;
  let helpers: {
    toList: (a: unknown) => unknown;
    fromList: (h: unknown) => unknown;
    toTree: (a: unknown) => unknown;
    fromTree: (r: unknown) => unknown;
  } | null = null;

  try {
    const resolve = new Function(
      `${jsPrelude}\n${opts.code}\n;return { fn: (typeof ${fnName} === "function" ? ${fnName} : null), toList: __toList, fromList: __fromList, toTree: __toTree, fromTree: __fromTree };`,
    ) as () => {
      fn: ((...args: unknown[]) => unknown) | null;
      toList: (a: unknown) => unknown;
      fromList: (h: unknown) => unknown;
      toTree: (a: unknown) => unknown;
      fromTree: (r: unknown) => unknown;
    };
    const resolved = resolve();
    fn = resolved.fn;
    helpers = resolved;
  } catch (err) {
    return {
      notice: `Could not compile JavaScript: ${err instanceof Error ? err.message : String(err)}`,
    };
  }

  if (!fn || !helpers) {
    return { notice: `Define function ${fnName} to run the sample cases.` };
  }

  const expectedOutputs = parseExpectedOutputs(opts.prompt);

  return groups.map((argStrings, idx) => {
    const caseLabel = `Case ${idx + 1}: ${fnName}(${argStrings.join(", ")})`;
    try {
      const parsedArgs = argStrings.map((s, pIdx) => {
        const val = JSON.parse(s);
        const pType = paramTypes[pIdx] ?? "";
        if (/\bListNode\b/.test(pType) && Array.isArray(val)) {
          return helpers!.toList(val);
        }
        if (/\bTreeNode\b/.test(pType) && Array.isArray(val)) {
          return helpers!.toTree(val);
        }
        return val;
      });
      let ret = fn!(...parsedArgs);
      if (/\bListNode\b/.test(returnType) && ret && typeof ret === "object") {
        ret = helpers!.fromList(ret);
      } else if (/\bTreeNode\b/.test(returnType) && ret && typeof ret === "object") {
        ret = helpers!.fromTree(ret);
      }
      const cmp = compareWithExpected(ret, expectedOutputs[idx]);
      return { name: caseLabel, pass: cmp.pass, detail: cmp.detail };
    } catch (err) {
      return {
        name: caseLabel,
        pass: false,
        detail: err instanceof Error ? err.message : String(err),
      };
    }
  });
}

export async function runPythonTests(opts: {
  code: string;
  starterPy: string;
  exampleTestcases: string;
  prompt: string;
}): Promise<TestResult[] | { notice: string }> {
  const source = opts.code;
  const sigMatch =
    source.match(/def\s+([a-zA-Z0-9_]+)\s*\(\s*self\s*,?\s*([^)]*)\)\s*(?:->\s*([^\n:]+))?:/m) ??
    opts.starterPy.match(/def\s+([a-zA-Z0-9_]+)\s*\(\s*self\s*,?\s*([^)]*)\)\s*(?:->\s*([^\n:]+))?:/m);

  if (!sigMatch) {
    return {
      notice: "Define your method inside `class Solution:` to run sample cases.",
    };
  }

  const methodName = sigMatch[1];
  const rawParams = sigMatch[2]
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  const returnType = (sigMatch[3] ?? "").trim();
  const paramTypes = rawParams.map((p) => (p.includes(":") ? p.split(":")[1].trim() : ""));
  const groups = splitExampleTestcases(opts.exampleTestcases, rawParams.length);

  if (rawParams.length === 0 || groups.length === 0) {
    return {
      notice:
        "No runnable sample cases bundled for this problem. Use Run code with print(...) to test inputs.",
    };
  }

  const casesJson = JSON.stringify(groups);
  const pTypesJson = JSON.stringify(paramTypes);
  const retTypeJson = JSON.stringify(returnType);

  const harness = `
import json as __json
from typing import List, Optional, Dict, Tuple, Set
from collections import deque as __deque

if "ListNode" not in globals():
    class ListNode:
        def __init__(self, val=0, next=None):
            self.val = val
            self.next = next

if "TreeNode" not in globals():
    class TreeNode:
        def __init__(self, val=0, left=None, right=None):
            self.val = val
            self.left = left
            self.right = right

def __to_list(arr):
    if not arr: return None
    d = ListNode(0)
    c = d
    for x in arr:
        c.next = ListNode(x)
        c = c.next
    return d.next

def __from_list(h):
    out, seen = [], set()
    while h and id(h) not in seen:
        seen.add(id(h))
        out.append(h.val)
        h = h.next
    return out

def __to_tree(arr):
    if not arr or arr[0] is None: return None
    root = TreeNode(arr[0])
    q = __deque([root])
    i = 1
    while q and i < len(arr):
        node = q.popleft()
        if i < len(arr) and arr[i] is not None:
            node.left = TreeNode(arr[i])
            q.append(node.left)
        i += 1
        if i < len(arr) and arr[i] is not None:
            node.right = TreeNode(arr[i])
            q.append(node.right)
        i += 1
    return root

def __from_tree(root):
    if not root: return []
    out, q = [], __deque([root])
    while q:
        n = q.popleft()
        if not n:
            out.append(None)
            continue
        out.append(n.val)
        q.append(n.left)
        q.append(n.right)
    while out and out[-1] is None:
        out.pop()
    return out

__cases = __json.loads(${JSON.stringify(casesJson)})
__ptypes = __json.loads(${JSON.stringify(pTypesJson)})
__rtype = ${retTypeJson}
__sol = Solution()
for __idx, __raw_args in enumerate(__cases):
    try:
        __args = []
        for __pidx, __s in enumerate(__raw_args):
            __val = __json.loads(__s)
            __pt = __ptypes[__pidx] if __pidx < len(__ptypes) else ""
            if "ListNode" in __pt and isinstance(__val, list):
                __val = __to_list(__val)
            elif "TreeNode" in __pt and isinstance(__val, list):
                __val = __to_tree(__val)
            __args.append(__val)
        __ret = getattr(__sol, ${JSON.stringify(methodName)})(*__args)
        if "ListNode" in __rtype and __ret is not None and hasattr(__ret, "val"):
            __ret = __from_list(__ret)
        elif "TreeNode" in __rtype and __ret is not None and hasattr(__ret, "val"):
            __ret = __from_tree(__ret)
        print("__CASE__" + __json.dumps({"i": __idx, "ok": True, "ret": __ret}))
    except Exception as __e:
        print("__CASE__" + __json.dumps({"i": __idx, "ok": False, "err": str(__e)}))
`;

  const pyHeader = `from typing import List, Optional, Dict, Tuple, Set\n`;
  const exec = await executeRemoteSandbox("python", `${pyHeader}${source}\n${harness}`);
  if (exec.error) return { notice: exec.error };
  if (!exec.ok && !exec.stdout.includes("__CASE__")) {
    return { notice: exec.stderr || "Python execution failed." };
  }

  const expectedOutputs = parseExpectedOutputs(opts.prompt);
  const lines = exec.stdout
    .split("\n")
    .filter((l) => l.startsWith("__CASE__"));

  if (lines.length === 0) {
    return { notice: exec.stderr || "No test output returned." };
  }

  return lines.map((line, idx) => {
    const caseLabel = `Case ${idx + 1}: ${methodName}(${(groups[idx] ?? []).join(", ")})`;
    try {
      const parsed = JSON.parse(line.slice("__CASE__".length)) as {
        ok: boolean;
        ret?: unknown;
        err?: string;
      };
      if (!parsed.ok) {
        return { name: caseLabel, pass: false, detail: parsed.err ?? "Runtime error" };
      }
      const cmp = compareWithExpected(parsed.ret, expectedOutputs[idx]);
      return { name: caseLabel, pass: cmp.pass, detail: cmp.detail };
    } catch {
      return { name: caseLabel, pass: false, detail: "Could not parse test output" };
    }
  });
}

function jsonToCppLiteral(rawJson: string, cppType: string): string | null {
  const val = JSON.parse(rawJson);
  const t = cppType.replace(/\bconst\b|&/g, "").trim();
  if (t === "int" || t === "long" || t === "long long" || t === "double" || t === "float") {
    return String(val);
  }
  if (t === "bool") {
    return val ? "true" : "false";
  }
  if (t === "string" || t === "std::string") {
    return JSON.stringify(String(val));
  }
  if (/vector\s*<\s*vector\s*<\s*int\s*>\s*>/.test(t) && Array.isArray(val)) {
    const inner = val.map((r: number[]) => `{${r.join(",")}}`).join(",");
    return `vector<vector<int>>{${inner}}`;
  }
  if (/vector\s*<\s*int\s*>/.test(t) && Array.isArray(val)) {
    return `vector<int>{${val.join(",")}}`;
  }
  if (/vector\s*<\s*string\s*>/.test(t) && Array.isArray(val)) {
    const inner = val.map((s: string) => JSON.stringify(String(s))).join(",");
    return `vector<string>{${inner}}`;
  }
  return null;
}

export async function runCppTests(opts: {
  code: string;
  exampleTestcases: string;
  prompt: string;
}): Promise<TestResult[] | { notice: string }> {
  const classMatch = opts.code.match(/class\s+Solution\s*\{([\s\S]*?)\};/);
  if (!classMatch) {
    return {
      notice:
        "Wrap your solution in `class Solution { public: ... };` to run sample cases, or use Run code with `int main()`.",
    };
  }

  const sigMatch = classMatch[1].match(
    /([a-zA-Z0-9_:<>\s*&]+?)\s+([a-zA-Z0-9_]+)\s*\(([^)]*)\)\s*\{/,
  );
  if (!sigMatch) {
    return {
      notice: "Could not detect a public method inside `class Solution`.",
    };
  }

  const retType = sigMatch[1].replace(/\bpublic:\s*/g, "").trim();
  const methodName = sigMatch[2].trim();
  const rawParams = sigMatch[3]
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);

  const paramTypes = rawParams.map((p) => {
    const parts = p.split(/\s+/);
    parts.pop();
    return parts.join(" ");
  });

  const groups = splitExampleTestcases(opts.exampleTestcases, rawParams.length);
  if (rawParams.length === 0 || groups.length === 0) {
    return {
      notice:
        "No runnable sample cases bundled for this problem. Use Run code with `int main()` to test inputs.",
    };
  }

  const callBlocks: string[] = [];
  for (let idx = 0; idx < groups.length; idx++) {
    const argVars: string[] = [];
    const decls: string[] = [];
    let supported = true;
    for (let pIdx = 0; pIdx < groups[idx].length; pIdx++) {
      const lit = jsonToCppLiteral(groups[idx][pIdx], paramTypes[pIdx]);
      if (lit === null) {
        supported = false;
        break;
      }
      const varName = `arg_${idx}_${pIdx}`;
      const cleanType = paramTypes[pIdx].replace(/\bconst\b|&/g, "").trim();
      decls.push(`${cleanType} ${varName} = ${lit};`);
      argVars.push(varName);
    }
    if (!supported) {
      return {
        notice: `C++ auto-harness supports scalar/vector types (${paramTypes.join(", ")} not supported yet). Use Run code with int main().`,
      };
    }
    callBlocks.push(`{
      ${decls.join("\n      ")}
      auto res = sol.${methodName}(${argVars.join(", ")});
      cout << "__CASE__" << __to_json(res) << "\\n";
    }`);
  }

  const cleanUserCode = opts.code.replace(/int\s+main\s*\([^)]*\)\s*\{[\s\S]*?\}\s*$/, "");
  const fullCpp = `#include <iostream>
#include <vector>
#include <string>
#include <unordered_map>
#include <algorithm>
#include <sstream>
using namespace std;

string __to_json(int v) { return to_string(v); }
string __to_json(long long v) { return to_string(v); }
string __to_json(double v) { ostringstream os; os << v; return os.str(); }
string __to_json(bool v) { return v ? "true" : "false"; }
string __to_json(const string& v) { return "\\"" + v + "\\""; }
template <typename T>
string __to_json(const vector<T>& vec) {
  string s = "[";
  for (size_t i = 0; i < vec.size(); ++i) {
    if (i) s += ",";
    s += __to_json(vec[i]);
  }
  return s + "]";
}

${cleanUserCode}

int main() {
  Solution sol;
  ${callBlocks.join("\n  ")}
  return 0;
}
`;

  if (!retType) {
    return { notice: "Could not determine C++ return type." };
  }

  const exec = await executeRemoteSandbox("cpp", fullCpp);
  if (exec.error) return { notice: exec.error };
  if (!exec.ok && !exec.stdout.includes("__CASE__")) {
    return { notice: exec.stderr || "C++ compilation/execution failed." };
  }

  const expectedOutputs = parseExpectedOutputs(opts.prompt);
  const lines = exec.stdout
    .split("\n")
    .filter((l) => l.startsWith("__CASE__"));

  if (lines.length === 0) {
    return { notice: exec.stderr || "No test output returned." };
  }

  return lines.map((line, idx) => {
    const caseLabel = `Case ${idx + 1}: ${methodName}(${(groups[idx] ?? []).join(", ")})`;
    const rawRet = line.slice("__CASE__".length).trim();
    try {
      const ret = JSON.parse(rawRet);
      const cmp = compareWithExpected(ret, expectedOutputs[idx]);
      return { name: caseLabel, pass: cmp.pass, detail: cmp.detail };
    } catch {
      return { name: caseLabel, pass: null, detail: `returned ${rawRet}` };
    }
  });
}

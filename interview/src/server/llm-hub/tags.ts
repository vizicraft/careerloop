import "server-only";

import type { TagModifier } from "./types";

/**
 * Composable topic/skill modifiers. Adding a new tag here automatically
 * enriches any track or question that references it.
 */
export const TAG_MODIFIERS: Record<string, TagModifier> = {
  caching: {
    id: "caching",
    label: "Caching & Eviction",
    probeHints: [
      "Probe cache invalidation strategy, TTLs, and stampede/thundering-herd protection.",
      "Ask what happens on a cold cache or Redis node failover.",
    ],
    redFlags: ["Treating cache as source of truth without persistence/invalidation plan."],
  },
  sharding: {
    id: "sharding",
    label: "Sharding & Partitioning",
    probeHints: [
      "Ask for the exact partition key and how hot-key skew is mitigated.",
      "Probe cross-shard queries and rebalancing.",
    ],
    redFlags: ["Saying 'just shard the database' without naming a shard key."],
  },
  "distributed-locks": {
    id: "distributed-locks",
    label: "Concurrency & Locks",
    probeHints: [
      "Probe race conditions, idempotency keys, and fencing tokens.",
    ],
    redFlags: ["Ignoring double-spend or concurrent write races."],
  },
  dp: {
    id: "dp",
    label: "Dynamic Programming",
    probeHints: [
      "Ask for the state definition, recurrence relation, and space optimization.",
    ],
    redFlags: ["Jumping into code before defining subproblem state and base cases."],
  },
  "react-perf": {
    id: "react-perf",
    label: "Frontend & Rendering Performance",
    probeHints: [
      "Probe re-render boundaries, bundle splitting, virtualization, and Core Web Vitals (LCP/INP).",
    ],
    redFlags: ["Overusing memoization without diagnosing state placement."],
  },
  "star-method": {
    id: "star-method",
    label: "Behavioral STAR Depth",
    probeHints: [
      "Push for their specific individual contribution ('What did YOU decide vs the team?') and measurable outcome.",
    ],
    redFlags: ["Staying high-level with 'we' statements and no concrete metrics."],
  },
  "sql-tuning": {
    id: "sql-tuning",
    label: "SQL & Query Optimization",
    probeHints: [
      "Probe composite index column order, cardinality, window functions, and NULL/tie edge cases.",
    ],
    redFlags: ["Writing correlated subqueries or ignoring duplicate/NULL edge cases."],
  },
};

export function resolveTags(tags?: string[]): TagModifier[] {
  if (!tags?.length) return [];
  const seen = new Set<string>();
  const resolved: TagModifier[] = [];
  for (const raw of tags) {
    const key = raw.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    const mod = TAG_MODIFIERS[key];
    if (mod) resolved.push(mod);
  }
  return resolved;
}

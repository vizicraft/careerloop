import {
  type PracticeQuestion,
  TRACK_SCORECARD_CRITERIA,
} from "@/lib/practice/questionTypes";

export const DEVOPS_QUESTIONS: PracticeQuestion[] = [
  {
    id: "devops-deploy-failures",
    title: "Reduce production deploy failures",
    track: "devops",
    difficulty: "intermediate",
    durationMin: 20,
    supportedModes: ["ai", "peer"],
    skills: ["CI/CD", "Canary Releases", "SLO Gates"],
    companyStyle: "Google / Netflix / Datadog",
    nonSpoilerPreview:
      "Design a safer deployment pipeline with progressive canary rollouts and automated SLO gates.",
    prompt:
      "Your engineering org deploys 40+ times a day across 25 microservices, and 12% of production deploys currently cause customer-facing incidents or manual rollbacks. Walk me through how you would redesign the CI/CD and release pipeline using progressive canary rollouts and automated SLO gates.",
    interviewerPrompt:
      "Act as a Principal SRE. Push the candidate beyond generic 'add more unit tests'—ask how they structure progressive delivery (e.g., 1% -> 5% -> 25% -> 100% canary stages), what exact SLIs trigger automated rollback (error rate, p99 latency, saturation), how they handle backward-incompatible database schema migrations during rollbacks, and how they balance deploy velocity with safety.",
    reportPrompt:
      "Evaluate the candidate's release engineering architecture: pre-merge contract/integration checks, progressive canary/blue-green traffic shifting, automated SLO/error-budget rollback gates, safe DB migration patterns (expand-and-contract), and post-incident feedback loops.",
    followUpProbes: [
      "What happens if a canary passes a 5-minute check on 1% traffic, but a memory leak only surfaces after 2 hours at full load?",
      "How do you handle a failed deploy that included a database schema migration—can you safely roll back the code?",
      "If deploys get slowed down by 30 minutes per stage, how do you keep developer velocity high?",
    ],
    hintsAvailable: true,
    hints: [
      "Think in stages: fast pre-merge checks, progressive canary rollout (e.g., 1% -> 10% -> 50% -> 100%), and automated rollback.",
      "Tie canary promotion gates to concrete SLIs (5xx rate, p99 latency, pod restarts) compared against a baseline.",
      "Use expand-and-contract (backward-compatible) schema migrations so code rollbacks never break the database.",
    ],
    reportCovers: [
      "Progressive canary & rollback",
      "SLI/SLO verification gates",
      "Schema safety & velocity",
    ],
    rubric: [
      "Designs a staged progressive delivery pipeline (canary/blue-green) with automated rollback",
      "Ties promotion and rollback gates to concrete SLIs/SLOs compared against baseline",
      "Addresses stateful/database migration safety during rollbacks (expand-and-contract)",
      "Balances reliability improvements against developer deploy velocity",
    ],
    scorecardCriteria: TRACK_SCORECARD_CRITERIA.devops,
  },
  {
    id: "devops-db-failover",
    title: "Zero-downtime primary database failover",
    track: "devops",
    difficulty: "advanced",
    durationMin: 25,
    supportedModes: ["ai", "peer"],
    skills: ["High Availability", "Database Operations", "Incident Mitigation"],
    companyStyle: "AWS / Cloudflare / Stripe",
    nonSpoilerPreview:
      "Execute a zero-downtime primary PostgreSQL failover under 50k QPS peak load without split-brain.",
    prompt:
      "You need to perform a planned primary database failover (and prepare for unplanned failovers) on a PostgreSQL cluster serving 50,000 QPS at peak load, with an RPO of <1 second and RTO of <30 seconds. Walk me through the architecture, cutover sequence, split-brain prevention, and connection draining.",
    interviewerPrompt:
      "Act as a Staff Infrastructure Engineer. Drill into the mechanics of data consistency and connection handling: synchronous vs. asynchronous replication trade-offs for RPO <1s, STONITH/fencing to prevent split-brain, PgBouncer/proxy connection draining vs. DNS TTL caching, and warm cache/prepared-statement cold starts on the newly promoted primary.",
    reportPrompt:
      "Assess whether the candidate addressed replication topology (sync/semi-sync for RPO), fencing/consensus (Patroni/etcd) to prevent split-brain, graceful connection draining via proxy/PgBouncer rather than relying on DNS TTL alone, and post-failover verification and rollback.",
    followUpProbes: [
      "If you rely on DNS updates for failover, why do some clients keep writing to the old primary for minutes?",
      "How do you prevent two nodes from both believing they are the primary during a network partition?",
      "The new primary has a cold buffer pool—how do you prevent a latency spike at 50k QPS right after promotion?",
    ],
    hintsAvailable: true,
    hints: [
      "Use a consensus-backed failover manager (e.g., Patroni + etcd/Consul) with fencing to prevent split-brain.",
      "Place a connection pooler/proxy (PgBouncer/HAProxy) in front of the DB so clients don't get stuck on stale DNS TTLs.",
      "Verify replication lag is near zero before planned cutover, and pre-warm the standby's cache if possible.",
    ],
    reportCovers: [
      "Replication & split-brain safety",
      "Connection draining & cutover",
      "Cold-cache & rollback handling",
    ],
    rubric: [
      "Balances sync/async replication trade-offs to meet RPO <1s and RTO <30s",
      "Implements strict fencing/consensus mechanisms to prevent split-brain writes",
      "Handles connection draining, pooling, and proxy routing without relying on slow DNS propagation",
      "Plans for cold-cache warm-up, health verification, and safe fallback",
    ],
    scorecardCriteria: TRACK_SCORECARD_CRITERIA.devops,
  },
  {
    id: "devops-observability-slo",
    title: "Distributed tracing & SLO alerting without fatigue",
    track: "devops",
    difficulty: "intermediate",
    durationMin: 20,
    supportedModes: ["ai", "peer"],
    skills: ["Observability", "SLOs & Error Budgets", "Distributed Tracing"],
    companyStyle: "Datadog / Honeycomb / Google",
    nonSpoilerPreview:
      "Design OpenTelemetry tracing and burn-rate SLO alerts for a microservices platform.",
    prompt:
      "On-call engineers are receiving 80+ pages per week, mostly from noisy CPU and memory threshold alerts, while customer-facing latency issues still go unnoticed for 20 minutes. Design an observability and alerting architecture using distributed tracing and SLOs that eliminates alert fatigue.",
    interviewerPrompt:
      "Act as an SRE Lead. Push the candidate to contrast symptom-based paging (SLO burn-rate alerts) with cause-based diagnostic signals (CPU/memory dashboards/tickets). Probe how they implement OpenTelemetry trace context propagation across async queues and HTTP/gRPC, how they control tracing cost at scale via tail-based sampling, and how error budgets drive engineering prioritization.",
    reportPrompt:
      "Evaluate the candidate's observability strategy: shifting from resource-threshold paging to multi-window multi-burn-rate SLO alerts, instrumenting end-to-end distributed tracing (OpenTelemetry) with smart sampling, and structuring high-cardinality logs/metrics for fast triage.",
    followUpProbes: [
      "Why is alerting on 85% CPU a bad paging signal, and what should replace it?",
      "If you trace 100% of requests at high QPS, your observability bill explodes. How do you sample without losing rare error traces?",
      "Explain how a multi-window, multi-burn-rate SLO alert catches both sudden outages and slow burns.",
    ],
    hintsAvailable: true,
    hints: [
      "Page only on user-facing symptoms (SLO burn rate on availability/latency), not raw infrastructure metrics like CPU.",
      "Use OpenTelemetry with W3C trace-context propagation and tail-based sampling to keep 100% of error/slow traces.",
      "Use multi-window burn-rate alerts (e.g., 2% budget burned in 1h) to detect acute incidents fast without false positives.",
    ],
    reportCovers: [
      "SLO burn-rate alerting",
      "Distributed tracing & sampling",
      "Triage workflow & cost control",
    ],
    rubric: [
      "Replaces noisy infrastructure thresholds with symptom-based SLO burn-rate paging",
      "Designs end-to-end OpenTelemetry tracing across sync and async service boundaries",
      "Addresses observability cost and cardinality via tail-based sampling and metric hygiene",
      "Connects error budgets to incident triage and release-freeze policies",
    ],
    scorecardCriteria: TRACK_SCORECARD_CRITERIA.devops,
  },
];

import {
  type PracticeQuestion,
  TRACK_SCORECARD_CRITERIA,
} from "@/lib/practice/questionTypes";

export const DS_QUESTIONS: PracticeQuestion[] = [
  {
    id: "ds-retention-metric",
    title: "Measure whether a feature improved retention",
    track: "data-science",
    difficulty: "intermediate",
    durationMin: 20,
    supportedModes: ["ai", "peer"],
    skills: ["Experiment Design", "Retention Metrics", "Causal Inference"],
    companyStyle: "Netflix / Spotify / Duolingo",
    nonSpoilerPreview:
      "Design an experiment and analysis plan to measure true retention impact without bias.",
    prompt:
      "Your product team just built a new personalized onboarding checklist and wants to know if it improves 30-day user retention. How would you design the experiment, define the primary and guardrail metrics, size the test, and avoid common analytical pitfalls?",
    interviewerPrompt:
      "Act as a Staff Data Scientist. Probe the candidate on exact metric definitions (e.g., N-day vs. rolling/unbounded retention, intent-to-treat vs. per-protocol analysis), sample size and power calculations (especially why D30 retention requires waiting 30+ days and how to use leading indicators safely), and biases like novelty effects, survivorship bias, and trigger dilution.",
    reportPrompt:
      "Evaluate whether the candidate defined retention unambiguously, chose appropriate randomization and intent-to-treat analysis to avoid selection bias, addressed experiment duration/power and novelty effects, and included meaningful guardrail metrics.",
    followUpProbes: [
      "What happens if you compare users who *completed* the checklist against those who didn't instead of using intent-to-treat?",
      "Leadership doesn't want to wait 35 days for a D30 readout—how do you use D7 or surrogate metrics without getting misled?",
      "How do you distinguish a genuine long-term retention lift from a short-lived novelty effect?",
    ],
    hintsAvailable: true,
    hints: [
      "Use intent-to-treat (all randomized eligible users) rather than conditioning on post-treatment feature usage.",
      "Clarify N-day vs. bracketed retention (e.g., active on days 25–30) to reduce single-day noise.",
      "Watch out for novelty effects in early cohorts and trigger dilution if only a small % of users see the feature.",
    ],
    reportCovers: [
      "Retention metric definition",
      "Randomization & power",
      "Bias & guardrail checks",
    ],
    rubric: [
      "Defines D7/D30 cohort retention clearly and justifies intent-to-treat analysis",
      "Covers randomization unit, statistical power/MDE, and experiment duration",
      "Identifies and mitigates novelty effects, survivorship bias, and selection bias",
      "Pairs retention with relevant guardrail metrics (latency, crash rate, unsubscribes)",
    ],
    scorecardCriteria: TRACK_SCORECARD_CRITERIA["data-science"],
  },
  {
    id: "ds-ab-test-network-effects",
    title: "A/B testing with marketplace network effects",
    track: "data-science",
    difficulty: "advanced",
    durationMin: 25,
    supportedModes: ["ai", "peer"],
    skills: ["Experimental Design", "Network Interference", "Switchback Testing"],
    companyStyle: "Uber / Airbnb / DoorDash",
    nonSpoilerPreview:
      "Design an unbiased experiment for a marketplace pricing change when user-level randomization fails.",
    prompt:
      "You want to A/B test a new dynamic surge-pricing algorithm in a two-sided ride-sharing marketplace. Why does standard user-level or driver-level randomization fail here, and how would you design, randomize, and analyze the experiment instead?",
    interviewerPrompt:
      "Act as a Principal Experimentation Scientist at a two-sided marketplace. Push the candidate to explain SUTVA violation and cannibalization/spillover mechanics clearly (e.g., treated riders competing with control riders for the same finite driver supply). Compare cluster/geo randomization vs. time-based switchback designs, including washout periods, autocorrelation, and reduced statistical power.",
    reportPrompt:
      "Assess whether the candidate clearly articulated network interference (SUTVA violation) and bias direction, proposed a valid alternative (geo-cluster or switchback randomization), handled carryover/washout and variance inflation (cluster-robust SEs), and balanced business risk with statistical power.",
    followUpProbes: [
      "In a standard user-level split, would your naive treatment effect overestimate or underestimate the true launch impact, and why?",
      "If you use a time-based switchback design (e.g., 2-hour windows), how do you handle carryover effects between windows?",
      "With only 20 major metro markets, how do you get enough statistical power in a geo-cluster test?",
    ],
    hintsAvailable: true,
    hints: [
      "Explain why shared supply violates SUTVA: control users are indirectly affected by treatment users' demand.",
      "Compare geo/market clustering (spatial separation) with time-based switchbacks (temporal separation + washout periods).",
      "Account for fewer independent units by using cluster-robust standard errors, CUPED/pre-period covariates, or paired markets.",
    ],
    reportCovers: [
      "SUTVA violation & spillover",
      "Cluster / switchback design",
      "Power & variance reduction",
    ],
    rubric: [
      "Clearly explains why user-level randomization causes cannibalization and SUTVA violations",
      "Proposes appropriate geo-cluster or switchback designs with washout/boundary handling",
      "Accounts for reduced effective sample size using cluster-robust inference or variance reduction (e.g., CUPED)",
      "Balances statistical power against operational complexity and marketplace risk",
    ],
    scorecardCriteria: TRACK_SCORECARD_CRITERIA["data-science"],
  },
  {
    id: "ds-simpsons-paradox",
    title: "Investigating a conversion rate paradox",
    track: "data-science",
    difficulty: "intermediate",
    durationMin: 20,
    supportedModes: ["ai", "peer"],
    skills: ["Statistical Reasoning", "Confounding", "Stakeholder Communication"],
    companyStyle: "Stripe / Booking.com / Shopify",
    nonSpoilerPreview:
      "Resolve a contradictory A/B test where overall conversion rose 2% while every channel dropped.",
    prompt:
      "After a 2-week checkout redesign A/B test, overall conversion in Treatment is 2 percentage points higher than Control. However, when you slice by device (Mobile vs. Desktop), Treatment has a *lower* conversion rate on both Mobile and Desktop. How is this mathematically possible, how do you diagnose why it happened, and what do you recommend?",
    interviewerPrompt:
      "Act as a Data Science Manager. First verify the candidate recognizes Simpson's Paradox and can explain the weighted-average math cleanly. Then push them to investigate *why* the traffic mix shifted in a supposedly randomized experiment (e.g., sample ratio mismatch, a Mobile-specific bug causing fewer Mobile users to reach the trigger, or delayed logging). Do not let them stop at the math—ask what decision they recommend to the PM.",
    reportPrompt:
      "Evaluate whether the candidate explained Simpson's Paradox accurately, identified that a randomized experiment shouldn't have large subgroup mix shifts (pointing to SRM, trigger bias, or instrumentation bugs), outlined concrete diagnostic checks, and gave a clear ship/no-ship recommendation.",
    followUpProbes: [
      "In a 50/50 randomized A/B test, why would the Mobile vs. Desktop mix differ between Treatment and Control?",
      "If you run a Sample Ratio Mismatch (SRM) chi-square test and get p < 0.0001, what does that mean for your results?",
      "How would you explain this counterintuitive finding to a PM who already saw the +2% headline number and wants to ship?",
    ],
    hintsAvailable: true,
    hints: [
      "Simpson's Paradox occurs when a lurking variable (device mix) differs across groups and has vastly different baseline conversion rates.",
      "In a randomized test, a large mix shift is a red flag for Sample Ratio Mismatch (SRM) or post-randomization trigger bias.",
      "Check SRM first, verify randomization at the earliest entry point, and recommend against shipping until the bias is resolved.",
    ],
    reportCovers: [
      "Simpson's Paradox mechanics",
      "SRM & trigger-bias diagnosis",
      "Executive ship/no-ship call",
    ],
    rubric: [
      "Accurately explains Simpson's Paradox via weighted averages and confounding by device mix",
      "Recognizes that large subgroup mix shifts in an A/B test signal SRM or trigger/logging bias",
      "Outlines concrete diagnostic checks (SRM chi-square test, pre-trigger exposure, bot filtering)",
      "Delivers a clear, defensible recommendation to non-technical stakeholders",
    ],
    scorecardCriteria: TRACK_SCORECARD_CRITERIA["data-science"],
  },
];

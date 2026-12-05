import {
  type PracticeQuestion,
  TRACK_SCORECARD_CRITERIA,
} from "@/lib/practice/questionTypes";

export const PM_QUESTIONS: PracticeQuestion[] = [
  {
    id: "pm-food-onboarding",
    title: "Improve onboarding for a food delivery app",
    track: "product-management",
    difficulty: "intermediate",
    durationMin: 20,
    supportedModes: ["ai", "peer"],
    skills: ["Product Sense", "Activation Metrics", "Prioritization"],
    companyStyle: "DoorDash / Uber Eats",
    nonSpoilerPreview:
      "Diagnose onboarding drop-off for first-time users and design a focused activation experiment.",
    prompt:
      "You are the PM for Growth at a major food delivery app. 45% of new sign-ups drop off before placing their first order, and you have one quarter with a 4-engineer squad to move the needle. How would you improve onboarding? Walk through user segments, friction points, prioritized solutions, and success metrics.",
    interviewerPrompt:
      "Act as a senior PM interviewer at a consumer delivery marketplace. Push the candidate to segment new users by intent (e.g., hungry now vs. browsing/price-checking) before brainstorming features. Challenge them to justify their activation metric definition (e.g., first completed order within 24h vs. 7d) and to scope an MVP that fits a single 4-engineer squad in one quarter without hurting unit economics or delivery SLAs.",
    reportPrompt:
      "Evaluate whether the candidate clearly segmented first-time users, identified high-leverage funnel friction (address entry, payment, delivery fee shock), prioritized an MVP with explicit trade-offs and engineering constraints, and paired an activation north star with unit-economics and quality guardrails.",
    followUpProbes: [
      "How do you handle users who abandon at checkout due to unexpected delivery and service fees?",
      "If you offer a first-order promo, how do you prevent promo-farming and measure true incremental LTV?",
      "What guardrail metrics ensure faster onboarding doesn't increase wrong-address cancellations or support tickets?",
    ],
    hintsAvailable: true,
    hints: [
      "Segment new users by urgency and intent (e.g., hungry now vs. exploring) before jumping to features.",
      "Define activation clearly (e.g., first completed order within 24 hours) and watch for fee-shock or address-entry friction.",
      "Pair activation lift with guardrails like contribution margin per order and cancellation rate.",
    ],
    reportCovers: [
      "User segmentation & pain points",
      "Prioritized MVP ideas",
      "Activation & guardrail metrics",
    ],
    rubric: [
      "Defines distinct user segments and pinpoints specific onboarding funnel drop-offs",
      "Proposes concrete, differentiated solutions scoped to team and quarter constraints",
      "Articulates a clear prioritization framework (impact vs. effort/risk)",
      "Selects an actionable activation metric alongside unit-economics and quality guardrails",
    ],
    scorecardCriteria: TRACK_SCORECARD_CRITERIA["product-management"],
  },
  {
    id: "pm-smart-shoe",
    title: "Design a smart running shoe",
    track: "product-management",
    difficulty: "intermediate",
    durationMin: 25,
    supportedModes: ["ai", "peer"],
    skills: ["Product Design", "Hardware-Software Trade-offs", "MVP Scoping"],
    companyStyle: "Google / Nike / Garmin",
    nonSpoilerPreview:
      "Design a connected running shoe from scratch, balancing sensor value, battery life, and price.",
    prompt:
      "Design a smart running shoe for a consumer sports brand targeting a $180–$220 retail price point and a 6-month battery life (or rechargeable cycle). Who is your target user, what core problem are you solving, what does the hardware + software experience look like, and what is your MVP?",
    interviewerPrompt:
      "Act as a Product Lead interviewing for a hardware-software PM role. Keep the candidate grounded in physical and commercial constraints: weight, waterproofing, battery replacement/charging friction, and retail price ($180–$220). Push back if they propose generic fitness-tracker features already solved by a smartwatch—ask why the shoe itself is uniquely positioned to capture biomechanical data.",
    reportPrompt:
      "Assess whether the candidate chose a specific runner segment, articulated a differentiated insight that only foot-mounted sensors can provide (e.g., ground contact time, pronation, impact asymmetry, shoe mileage/cushioning wear), respected hardware/battery/price constraints, and defined a realistic V1 launch.",
    followUpProbes: [
      "Why would a runner buy this instead of using an Apple Watch or Garmin on their wrist?",
      "How do you handle the fact that running shoes wear out after 300–500 miles—what happens to the sensor?",
      "What would you cut from V1 to hit the $200 price target and 6-month battery constraint?",
    ],
    hintsAvailable: true,
    hints: [
      "Focus on biomechanical signals a wrist wearable cannot measure accurately (pronation, heel strike, left-right asymmetry).",
      "Consider the shoe's 300–500 mile lifespan: should the sensor pod be removable or embedded?",
      "Keep V1 focused on one clear job-to-be-done (e.g., injury prevention for marathon trainees) rather than a bloated social app.",
    ],
    reportCovers: [
      "Target segment & unique value prop",
      "Hardware/software MVP scope",
      "Adoption & retention metrics",
    ],
    rubric: [
      "Selects a well-defined runner segment with a genuine unmet pain point",
      "Justifies why shoe-level sensing beats existing wrist wearables",
      "Makes pragmatic hardware, battery, durability, and pricing trade-offs for V1",
      "Defines meaningful adoption, engagement, and hardware-reliability metrics",
    ],
    scorecardCriteria: TRACK_SCORECARD_CRITERIA["product-management"],
  },
  {
    id: "pm-metrics-drop",
    title: "Diagnose a 15% drop in DAU",
    track: "product-management",
    difficulty: "advanced",
    durationMin: 20,
    supportedModes: ["ai", "peer"],
    skills: ["Root-Cause Analysis", "Product Analytics", "Decision Making"],
    companyStyle: "Meta / TikTok / Spotify",
    nonSpoilerPreview:
      "Systematically investigate a sudden 15% drop in Daily Active Users and propose a recovery plan.",
    prompt:
      "You open your dashboard on Monday morning and see that Daily Active Users (DAU) for your consumer mobile app dropped 15% over the past 48 hours. Walk me through how you would diagnose the root cause and decide on next steps.",
    interviewerPrompt:
      "Act as a VP of Product running a live debugging exercise. Do not reveal the root cause immediately; instead, respond to the candidate's diagnostic questions with realistic data clues (for example: if they check platform breakdown, tell them the drop is 90% on iOS v14.2; if they check funnel steps, tell them push notification open rates fell sharply after Friday's release). Reward structured, hypothesis-driven narrowing before jumping to fixes.",
    reportPrompt:
      "Evaluate the candidate's diagnostic structure: checking data/logging integrity first, ruling out seasonality/external events, slicing by platform/OS/geo/app version/user cohort, isolating the affected funnel step, and proposing both an immediate mitigation and a long-term preventative process.",
    followUpProbes: [
      "Suppose logging is healthy and the drop is isolated to iOS users on the latest app version—what hypotheses do you test next?",
      "What if the drop isn't a bug, but happened right after a major feed-ranking experiment ramped to 100%?",
      "How do you communicate this incident and recovery timeline to leadership while investigation is still underway?",
    ],
    hintsAvailable: true,
    hints: [
      "Rule out telemetry/logging bugs and calendar seasonality before assuming a product regression.",
      "Slice DAU by platform, app version, geography, acquisition channel, and new vs. retained users.",
      "Trace the user journey funnel (notification/open -> auth -> core action) to pinpoint where sessions fail.",
    ],
    reportCovers: [
      "Structured diagnostic framework",
      "Segmentation & funnel isolation",
      "Mitigation & prevention plan",
    ],
    rubric: [
      "Verifies data integrity and external/seasonal factors before product hypotheses",
      "Systematically segments by platform, version, geo, and user cohort to isolate the issue",
      "Maps the drop to specific funnel steps or recent shipping/experiment changes",
      "Proposes a pragmatic short-term rollback/mitigation and long-term monitoring guardrails",
    ],
    scorecardCriteria: TRACK_SCORECARD_CRITERIA["product-management"],
  },
];

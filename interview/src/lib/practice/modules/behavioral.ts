import {
  PracticeQuestion,
  TRACK_SCORECARD_CRITERIA,
} from "@/lib/practice/questionTypes";

export const BEHAVIORAL_QUESTIONS: PracticeQuestion[] = [
  {
    id: "beh-teammate-disagreement",
    title: "Tell me about a disagreement with a teammate",
    track: "behavioral",
    difficulty: "beginner",
    durationMin: 10,
    supportedModes: ["ai", "peer"],
    skills: ["Conflict Resolution", "Communication", "Collaboration"],
    companyStyle: "General engineering-style",
    nonSpoilerPreview:
      "Share a real situation where you and a teammate disagreed on a technical or product decision, and how you resolved it.",
    prompt:
      "Tell me about a time you disagreed with a teammate. What was the disagreement about, what did you do personally, and what was the outcome?",
    interviewerPrompt:
      "You are a warm, incisive engineering manager conducting a 10-minute behavioral interview on conflict resolution. Expect a structured STAR response. If the candidate speaks in vague 'we' statements, gently interrupt or follow up to ask what *they* personally did ('What specific action did you take?' vs. 'we decided'). Probe for: (1) what the concrete stakes and trade-offs were, (2) how they listened to the teammate's perspective without being defensive, (3) how they used objective data, prototypes, or shared goals to resolve the impasse, (4) a measurable or concrete outcome, and (5) genuine reflection on what they would do differently next time.",
    reportPrompt:
      "Evaluate the candidate's behavioral response using STAR. Check whether they: (1) framed the technical/product disagreement clearly and fairly without blaming the teammate, (2) clearly distinguished their individual 'I' actions from team 'we' actions, (3) used constructive alignment techniques (data, prototypes, trade-off docs, user impact), (4) articulated a concrete, ideally measurable outcome, and (5) shared an authentic reflection or behavioral change.",
    followUpProbes: [
      "You mentioned 'we decided to go with approach B'—what did *you* specifically do to move the conversation forward?",
      "What was the strongest part of your teammate's argument, and how did you acknowledge it?",
      "If you had lost that debate and had to ship your teammate's approach, how would you have handled it?",
      "Looking back, what would you do differently in the first 24 hours of that disagreement?",
    ],
    hintsAvailable: true,
    hints: [
      "Use STAR: keep Situation & Task to ~20%, spend ~60% on YOUR specific Actions, and ~20% on Result + Reflection.",
      "Replace 'we aligned' with concrete 'I' actions: e.g., 'I wrote a 1-page trade-off doc' or 'I benchmarked both approaches.'",
      "Frame the disagreement around objective criteria (latency, maintainability, user impact) rather than personal friction.",
      "End with a measurable outcome and one specific lesson you applied in later collaborations.",
    ],
    reportCovers: [
      "STAR structure & clarity of stakes",
      "Individual 'I' ownership vs. 'we' ambiguity",
      "Constructive conflict-resolution & data-driven alignment",
      "Measurable outcome & genuine reflection",
    ],
    rubric: [
      "Clearly frames the disagreement and stakes without blaming the teammate",
      "Specifies concrete individual ('I') actions rather than hiding behind 'we'",
      "Resolves conflict through objective criteria, active listening, prototyping, or trade-off analysis",
      "States a concrete or measurable outcome and authentic personal reflection",
    ],
    scorecardCriteria: TRACK_SCORECARD_CRITERIA.behavioral,
  },
  {
    id: "beh-incomplete-info",
    title: "Working with incomplete information",
    track: "behavioral",
    difficulty: "intermediate",
    durationMin: 10,
    supportedModes: ["ai", "peer"],
    skills: ["Ownership", "Ambiguity", "Decision Making"],
    companyStyle: "General engineering-style",
    nonSpoilerPreview:
      "Describe a project where requirements or data were unclear, and how you unblocked progress.",
    prompt:
      "Describe a project where you had to work with incomplete information. How did you validate assumptions and move forward?",
    interviewerPrompt:
      "You are an engineering manager assessing how the candidate navigates ambiguity in a 10-minute behavioral interview. Guide them to give a crisp STAR story. Probe aggressively for individual agency ('I' vs. 'we'): what exact information was missing, why couldn't they wait, what assumptions did they make explicit, and how did they de-risk the decision (e.g., reversible two-way-door design, feature flags, timeboxed spikes, stakeholder check-ins)? Push for a concrete outcome (shipped on time, reduced rework, metrics) and what they learned about handling ambiguity.",
    reportPrompt:
      "Evaluate the candidate's story on navigating ambiguity using STAR. Assess whether they: (1) clearly named what was unknown and why waiting was costly, (2) demonstrated individual 'I' initiative in gathering signal or structuring assumptions, (3) used smart risk-mitigation (reversible choices, spikes, feature flags, early stakeholder alignment), (4) delivered a concrete, measurable outcome, and (5) reflected on what they would improve next time.",
    followUpProbes: [
      "What was the biggest assumption you made that could have been wrong, and how did you protect against it?",
      "What did *you* personally do to gather missing context before starting implementation?",
      "Did any of your assumptions turn out to be wrong? How did you adapt when new information arrived?",
      "How did you measure whether the final decision worked?",
    ],
    hintsAvailable: true,
    hints: [
      "Explain precisely what was unknown and why waiting for 100% clarity was not viable.",
      "Highlight 'I' actions: spikes, customer/stakeholder interviews, log analysis, or behind-a-flag rollouts.",
      "Distinguish one-way-door vs. two-way-door decisions to show mature risk management.",
      "Close with measurable results and how you'd structure ambiguity earlier next time.",
    ],
    reportCovers: [
      "Clarity on unknowns & business constraints",
      "Individual 'I' initiative in validating assumptions",
      "Reversible risk mitigation & stakeholder alignment",
      "Measurable outcome & reflection",
    ],
    rubric: [
      "Identifies concrete unknowns, constraints, and why waiting wasn't an option",
      "Demonstrates individual ('I') ownership in gathering signal and framing assumptions",
      "De-risks execution via reversible architecture, timeboxed spikes, or incremental rollouts",
      "Shares a measurable outcome and thoughtful reflection on navigating ambiguity",
    ],
    scorecardCriteria: TRACK_SCORECARD_CRITERIA.behavioral,
  },
  {
    id: "beh-difficult-feedback",
    title: "Receiving difficult feedback",
    track: "behavioral",
    difficulty: "beginner",
    durationMin: 10,
    supportedModes: ["ai", "peer"],
    skills: ["Growth Mindset", "Self-Awareness", "Communication"],
    companyStyle: "General engineering-style",
    nonSpoilerPreview:
      "Walk through a time you received critical feedback and what you changed afterward.",
    prompt:
      "Tell me about a time you received difficult feedback. How did you react in the moment and what did you change afterward?",
    interviewerPrompt:
      "You are an engineering manager conducting a 10-minute behavioral interview on coachability and self-awareness. Watch out for 'humblebrag' disguised strengths ('I work too hard')—if they give one, gently ask for a time the feedback actually stung or pointed to a real blind spot. Probe using STAR: (1) what the exact feedback was and who gave it, (2) their honest initial emotional/mental reaction, (3) the specific 'I' actions they took afterward to change their behavior or work habits, (4) concrete evidence/outcome that the change stuck, and (5) deeper reflection on how it shaped them.",
    reportPrompt:
      "Evaluate the candidate's response on receiving difficult feedback using STAR. Check whether they: (1) shared genuine, substantive critical feedback rather than a disguised strength, (2) described their honest initial reaction without defensiveness or blame, (3) detailed specific individual ('I') behavioral changes they implemented, (4) provided concrete/measurable evidence of improvement afterward, and (5) demonstrated authentic self-reflection.",
    followUpProbes: [
      "Be honest—what was your gut reaction in the first 30 seconds after hearing that feedback?",
      "What concrete habit or workflow did *you* change the very next week?",
      "How did the person who gave you the feedback—or your team—know that you had actually improved?",
      "What did that experience teach you about how you give or receive feedback today?",
    ],
    hintsAvailable: true,
    hints: [
      "Pick real critical feedback (e.g., over-engineering, interrupting in meetings, missing edge cases in PRs)—avoid disguised strengths.",
      "Be candid about your initial reaction, then show how you paused, asked clarifying questions, and took ownership.",
      "Focus on concrete, repeatable 'I' actions you changed afterward, not just 'I tried to be better.'",
      "Include follow-up evidence (e.g., subsequent review, faster PR cycles, peer feedback) and your reflection.",
    ],
    reportCovers: [
      "Authenticity of feedback & non-defensive openness",
      "Individual 'I' behavioral changes implemented",
      "Measurable or observable follow-through",
      "Self-awareness & long-term reflection",
    ],
    rubric: [
      "Shares genuine critical feedback rather than a disguised strength",
      "Describes initial reaction honestly and shows active, non-defensive listening",
      "Details specific individual ('I') habits or actions changed afterward",
      "Provides concrete evidence of lasting improvement and thoughtful reflection",
    ],
    scorecardCriteria: TRACK_SCORECARD_CRITERIA.behavioral,
  },
  {
    id: "beh-production-incident",
    title: "Owning a mistake or production incident",
    track: "behavioral",
    difficulty: "intermediate",
    durationMin: 15,
    supportedModes: ["ai", "peer"],
    skills: ["Ownership", "Incident Response", "Accountability", "Systems Thinking"],
    companyStyle: "Senior engineering-style",
    nonSpoilerPreview:
      "Walk through a time you caused or owned a significant mistake or production incident, how you mitigated it, and what systemic fixes you shipped.",
    prompt:
      "Tell me about a time you made a mistake or owned a production incident. What happened, what did you do personally to resolve it, and what changed afterward?",
    interviewerPrompt:
      "You are a Senior Engineering Manager conducting a 15-minute behavioral interview on accountability and incident ownership. Expect a rigorous STAR walkthrough. Probe for: (1) clear ownership without deflecting blame to QA, tooling, or teammates, (2) exact timeline, user/business impact (error rate, downtime, affected customers), (3) specific 'I' actions during triage, communication to stakeholders, and mitigation/rollback, (4) measurable outcome of the recovery, and (5) systemic reflection—what guardrails (tests, alerts, rollout gates, runbooks) *they* personally built afterward so the class of failure couldn't repeat.",
    reportPrompt:
      "Evaluate the candidate's story on owning a mistake or production incident using STAR. Assess whether they: (1) took direct, non-defensive accountability for their role, (2) quantified the blast radius and stakes clearly, (3) detailed their individual ('I') triage, mitigation, and stakeholder communication actions, (4) stated concrete recovery and post-incident prevention outcomes, and (5) demonstrated systems-level reflection beyond 'I'll be more careful next time.'",
    followUpProbes: [
      "What was the exact blast radius—how many users or requests were impacted, and for how long?",
      "During the incident itself, what did *you* personally do vs. what other responders handled?",
      "How did you communicate status to leadership or affected customers while you were still diagnosing root cause?",
      "Anyone can say 'I'll be more careful next time'—what systemic guardrail did you build so a tired engineer six months later couldn't hit the same bug?",
    ],
    hintsAvailable: true,
    hints: [
      "Own your part directly up front; avoid blaming reviewers, missing docs, or junior teammates.",
      "Quantify the stakes (e.g., '% of checkout traffic failing for 22 minutes') so the interviewer feels the urgency.",
      "Walk through your 'I' actions in order: detection, mitigation/rollback first, root-cause fix, and communication.",
      "Close with concrete systemic prevention you shipped (canary checks, alerts, schema guards) and your personal takeaway.",
    ],
    reportCovers: [
      "Direct accountability & blast-radius framing",
      "Individual 'I' triage, mitigation & communication",
      "Measurable recovery & systemic prevention shipped",
      "Reflection & engineering maturity",
    ],
    rubric: [
      "Takes unambiguous personal ownership without deflecting blame",
      "Quantifies incident stakes, blast radius, and time-to-mitigation",
      "Details specific individual ('I') actions across triage, mitigation, and stakeholder communication",
      "Delivers systemic post-mortem guardrails and deep reflection rather than 'be more careful'",
    ],
    scorecardCriteria: TRACK_SCORECARD_CRITERIA.behavioral,
  },
];

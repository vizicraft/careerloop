import {
  type PracticeQuestion,
  TRACK_SCORECARD_CRITERIA,
} from "@/lib/practice/questionTypes";

export const ML_QUESTIONS: PracticeQuestion[] = [
  {
    id: "ml-recommender",
    title: "E-commerce recommendation system at scale",
    track: "machine-learning",
    difficulty: "advanced",
    durationMin: 25,
    supportedModes: ["ai", "peer"],
    skills: ["Retrieval & Ranking", "Latency Optimization", "Offline/Online Metrics"],
    companyStyle: "Amazon / Shopify / Pinterest",
    nonSpoilerPreview:
      "Design a two-stage retrieval and ranking pipeline for a 50M-item catalog under an 80ms p99 SLA.",
    prompt:
      "Design a homepage recommendation system for an e-commerce platform with a 50M-item catalog, 10M DAU, and a strict <80ms p99 end-to-end serving SLA. Cover candidate generation, ranking, cold-start items, position bias, and offline vs. online evaluation.",
    interviewerPrompt:
      "Act as a Staff ML Engineer. Enforce the 50M catalog and <80ms p99 latency budget throughout the conversation. Push the candidate to break down the latency budget across feature hydration, ANN retrieval, and multi-stage ranking/re-ranking. Probe deeply on cold-start items, feedback loops/position bias, and why offline NDCG gains sometimes fail to move online conversion or GMV.",
    reportPrompt:
      "Evaluate the candidate's end-to-end ML system design: multi-stage funnel (two-tower/ANN + GBDT/deep ranker + business re-ranker), strict <80ms p99 latency budgeting, low-latency feature store design, cold-start and position-bias mitigation, and alignment between offline ranking metrics and online business KPIs.",
    followUpProbes: [
      "Walk me through your 80ms p99 latency budget—how many ms go to retrieval, feature fetching, and scoring?",
      "A new merchant uploads 10,000 products with zero interaction history. How do they enter the candidate pool?",
      "How do you correct for position bias when training your ranker on historical click logs?",
    ],
    hintsAvailable: true,
    hints: [
      "Split into fast candidate retrieval (e.g., two-tower + HNSW/FAISS ANN) and a heavier multi-task ranker on top ~200 candidates.",
      "Precompute item embeddings asynchronously and cache user features in Redis/low-latency feature store to stay under 80ms p99.",
      "Address cold start via content/multimodal embeddings and explore-exploit (bandits) during serving.",
    ],
    reportCovers: [
      "Two-stage retrieval & ranking",
      "Cold start & position bias",
      "Latency budget & eval metrics",
    ],
    rubric: [
      "Designs a multi-stage retrieval and ranking architecture with realistic <80ms p99 latency budgets",
      "Handles 50M-scale indexing, feature hydration, and cold-start users/items cleanly",
      "Mitigates position bias and delayed/sparse feedback in training labels",
      "Connects offline metrics (Recall@K, NDCG) to online business metrics (CTR, CVR, GMV)",
    ],
    scorecardCriteria: TRACK_SCORECARD_CRITERIA["machine-learning"],
  },
  {
    id: "ml-fraud-detection",
    title: "Real-time payment fraud detection",
    track: "machine-learning",
    difficulty: "advanced",
    durationMin: 25,
    supportedModes: ["ai", "peer"],
    skills: ["Imbalanced Classification", "Feature Leakage", "Real-Time Inference"],
    companyStyle: "Stripe / PayPal / Adyen",
    nonSpoilerPreview:
      "Build a low-latency fraud classifier handling 0.1% positive labels, delayed chargebacks, and feature leakage.",
    prompt:
      "Design a real-time payment fraud detection system scoring 5,000 transactions per second at <50ms p99 latency. Only 0.1% of transactions are fraudulent, and chargeback labels arrive 30–60 days after the transaction. Cover feature engineering, leakage prevention, class imbalance, modeling, and production monitoring.",
    interviewerPrompt:
      "Act as a Principal ML Engineer at a payments company. Focus heavily on subtle data leakage (e.g., using post-transaction features, future aggregations, or improper random train/test splits), delayed chargeback label maturity, and the asymmetric business cost of false positives (blocking legitimate customers) vs. false negatives (fraud loss). Ask how they would update the model as fraudsters adapt.",
    reportPrompt:
      "Assess whether the candidate prevented temporal and point-in-time feature leakage, handled extreme class imbalance (0.1%) and delayed labels without distorting calibration, designed real-time velocity/graph features within 50ms, and tied decision thresholds to expected dollar loss.",
    followUpProbes: [
      "If you downsample the majority class during training, what happens to predicted probabilities and how do you recalibrate?",
      "How do you prevent point-in-time leakage when computing rolling 1-hour velocity features offline vs. online?",
      "Chargebacks take up to 60 days to arrive—how do you avoid training on immature 'false-negative' recent transactions?",
    ],
    hintsAvailable: true,
    hints: [
      "Use strict time-based train/validation splits and point-in-time joins to avoid future feature leakage.",
      "Prefer PR-AUC, recall at fixed FPR, and cost-weighted metrics over raw accuracy; recalibrate probabilities if downsampling.",
      "Separate mature labeled data from recent unlabeled transactions, or use semi-supervised/rule signals for fast feedback.",
    ],
    reportCovers: [
      "Leakage-free feature pipeline",
      "Imbalance & delayed labels",
      "Cost-based thresholding & drift",
    ],
    rubric: [
      "Enforces point-in-time feature computation and temporal splits to prevent leakage",
      "Handles 0.1% class imbalance and 30–60 day label delay without breaking probability calibration",
      "Designs low-latency streaming velocity/aggregation features within the <50ms p99 SLA",
      "Aligns evaluation and decision thresholds with false-positive vs. chargeback cost trade-offs",
    ],
    scorecardCriteria: TRACK_SCORECARD_CRITERIA["machine-learning"],
  },
  {
    id: "ml-llm-rag-eval",
    title: "Enterprise RAG assistant evaluation & guardrails",
    track: "machine-learning",
    difficulty: "intermediate",
    durationMin: 20,
    supportedModes: ["ai", "peer"],
    skills: ["RAG Architecture", "LLM Evaluation", "Safety & Guardrails"],
    companyStyle: "Anthropic / OpenAI / Cohere",
    nonSpoilerPreview:
      "Design an evaluation suite and safety guardrails for an internal enterprise RAG assistant.",
    prompt:
      "You are launching an internal RAG-based Q&A assistant over 500,000 company policy and engineering documents with a <2.5s p95 time-to-first-token budget. How do you design the retrieval pipeline, offline/online evaluation framework, and guardrails against hallucinations, PII leaks, and prompt injection?",
    interviewerPrompt:
      "Act as an Applied AI Lead. Push the candidate beyond 'just use a vector DB and GPT'—ask how they decouple retrieval evaluation from generation evaluation, how they validate LLM-as-a-judge against human annotations, how they enforce document-level ACLs/permissions in retrieval, and how guardrails fit within the 2.5s latency budget.",
    reportPrompt:
      "Evaluate the candidate's RAG engineering rigor: hybrid retrieval + reranking + ACL filtering, decomposed offline evaluation (context recall/precision vs. faithfulness/answer relevance), calibrated LLM-as-a-judge + golden dataset, runtime guardrails (PII, injection, refusal on low confidence), and online feedback loops.",
    followUpProbes: [
      "How do you ensure a user cannot retrieve or summarize documents they don't have permission to access?",
      "If your RAG assistant gives a wrong answer, how do you diagnose whether retrieval or generation failed?",
      "How do you validate that your LLM-as-a-judge metric actually correlates with human expert ratings?",
    ],
    hintsAvailable: true,
    hints: [
      "Evaluate retrieval (Recall@K, MRR) separately from generation (faithfulness/groundedness, answer correctness).",
      "Apply document-level ACL filtering before or during retrieval—never rely on the LLM prompt to hide unauthorized context.",
      "Combine deterministic checks (regex/NER for PII, citation verification) with lightweight classifier guardrails to protect latency.",
    ],
    reportCovers: [
      "Hybrid retrieval & ACL security",
      "Offline & online RAG evals",
      "Hallucination & injection guardrails",
    ],
    rubric: [
      "Designs hybrid search (dense + BM25) with reranking and strict pre-retrieval ACL enforcement",
      "Separates retrieval quality metrics from generation faithfulness and calibrates LLM-as-a-judge",
      "Implements layered guardrails for PII, prompt injection, and ungrounded hallucinations within latency SLAs",
      "Connects offline golden datasets to online signals (citation clicks, thumbs, human escalation)",
    ],
    scorecardCriteria: TRACK_SCORECARD_CRITERIA["machine-learning"],
  },
];

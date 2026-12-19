import test from "node:test";
import assert from "node:assert/strict";
import {
  createEmptyPromptAnalysis,
  findHighlightRanges,
  isPromptAnalysis,
} from "../src/shared/utils/promptReport.ts";

const originalRequest = "Build a booking website. Ship by June, ideally ASAP.";
const clarificationAnswers = [
  {
    answer_id: "answer-1",
    question_id: "delivery-year",
    question: "Which year should the June launch date use?",
    text: "Launch on June 15.",
  },
];
const analysis = {
  original_request: originalRequest,
  goal: "Prepare a verifiable brief for a booking website.",
  readiness: "needs_answers",
  prompt_score: {
    clarity: 70,
    completeness: 55,
    specificity: 60,
    feedback: "Add the launch year and budget range.",
  },
  counts: { confirmed: 1, unclear: 1, missing: 1 },
  confirmed: [
    {
      id: "booking-site",
      title: "Build a booking website",
      detail: "The requested deliverable is a booking website.",
      evidence: [
        {
          source: "request",
          quote: "Build a booking website.",
          occurrence: 1,
        },
      ],
      evidenceQuote: "Build a booking website.",
    },
  ],
  unclear: [
    {
      id: "delivery-timing",
      title: "Delivery timing",
      detail: "June lacks a year, and ASAP has no measurable target.",
      evidence: [
        { source: "request", quote: "ASAP", occurrence: 1 },
        {
          source: "answer",
          answer_id: "answer-1",
          quote: "June 15.",
          occurrence: 1,
        },
      ],
      evidenceQuote: "ASAP",
      question_ids: ["delivery-year"],
    },
  ],
  missing: [
    {
      id: "project-budget",
      title: "Project budget",
      detail: "A budget is needed to verify the proposed project scope.",
      evidence: [],
      evidenceQuote: "",
      question_ids: ["budget-needed"],
    },
  ],
  conditionals: [],
  conflicts: [],
  exclusions: [],
  questions: [
    {
      id: "delivery-year",
      finding_ids: ["delivery-timing"],
      question: "Which year should the June launch date use?",
      required: true,
      priority: "high",
      options: [],
      condition: null,
    },
    {
      id: "budget-needed",
      finding_ids: ["project-budget"],
      question: "What budget should be used for planning?",
      required: false,
      priority: "medium",
      options: ["Provide a range"],
      condition: null,
    },
  ],
  brief: [
    {
      label: "Delivery timing",
      value: "June 15; year is To be confirmed.",
      finding_ids: ["delivery-timing"],
      question_ids: ["delivery-year"],
    },
  ],
  deliverables: [
    {
      title: "Booking website",
      detail: "A website that supports booking.",
      status: "Confirmed",
      finding_ids: ["booking-site"],
      acceptance_criteria: [
        {
          check: "A user can complete a booking.",
          status: "Confirmed",
          finding_ids: ["booking-site"],
          question_ids: [],
        },
      ],
    },
  ],
  technical_dependencies: [],
  handoff_documentation: [],
  developer_defaults: [
    {
      decision: "Implementation details",
      default: "The developer chooses appropriate tools.",
    },
  ],
};

test("category highlights use exact 1-based occurrences from source text", () => {
  const text = "Build a booking website. Build a booking website. ASAP.";
  const highlights = [
    {
      text: "Build a booking website.",
      occurrence: 1,
      category: "confirmed",
    },
    {
      text: "Build a booking website.",
      occurrence: 2,
      category: "confirmed",
    },
    { text: "ASAP", occurrence: 1, category: "unclear" },
  ];

  assert.deepEqual(findHighlightRanges(text, highlights), [
    { start: 0, end: 24, category: "confirmed" },
    { start: 25, end: 49, category: "confirmed" },
    { start: 50, end: 54, category: "unclear" },
  ]);
});

test("overlapping evidence phrases merge into one visual highlight", () => {
  const highlights = [
    { text: "Ship by June", occurrence: 1, category: "confirmed" },
    { text: "by June", occurrence: 1, category: "unclear" },
  ];

  assert.deepEqual(findHighlightRanges("Ship by June.", highlights), [
    { start: 0, end: 12, category: "confirmed" },
  ]);
});

test("evidence highlights map whitespace-normalized quotes to source offsets", () => {
  assert.deepEqual(
    findHighlightRanges("Build a   booking website.", [
      {
        text: "Build a booking website.",
        occurrence: 1,
        category: "confirmed",
      },
    ]),
    [{ start: 0, end: 26, category: "confirmed" }],
  );
});

test("report validation checks counts, IDs, and exact answer evidence", () => {
  assert.equal(isPromptAnalysis(analysis, clarificationAnswers), true);
  assert.equal(isPromptAnalysis(analysis), false);

  const unscored = structuredClone(analysis);
  unscored.prompt_score = null;
  assert.equal(isPromptAnalysis(unscored, clarificationAnswers), true);

  const invalidReference = structuredClone(analysis);
  invalidReference.brief[0].question_ids = ["unknown-question"];
  assert.equal(isPromptAnalysis(invalidReference, clarificationAnswers), false);

  const invalidEvidence = structuredClone(analysis);
  invalidEvidence.unclear[0].evidence[1].quote = "June 31.";
  assert.equal(isPromptAnalysis(invalidEvidence, clarificationAnswers), false);

  const invalidCounts = structuredClone(analysis);
  invalidCounts.counts.confirmed = 2;
  assert.equal(isPromptAnalysis(invalidCounts, clarificationAnswers), false);

  const invalidScore = structuredClone(analysis);
  invalidScore.prompt_score.specificity = 101;
  assert.equal(isPromptAnalysis(invalidScore, clarificationAnswers), false);
});

test("empty prompt report has a linked required question and is valid", () => {
  const empty = createEmptyPromptAnalysis("");
  assert.equal(empty.readiness, "needs_answers");
  assert.equal(empty.counts.missing, 1);
  assert.equal(empty.questions[0].required, true);
  assert.equal(isPromptAnalysis(empty), true);
});

test("workspace import retains answers, evidence and exclusions without demo fallbacks", async () => {
  const { workspaceAnalysis } =
    await import("../src/features/workspace/utils/workspaceAnalysis.ts");
  const imported = workspaceAnalysis(analysis, clarificationAnswers, [
    "booking-site",
  ]);
  assert.deepEqual(imported.result.qualityScore, analysis.prompt_score);
  const unscoredAnalysis = structuredClone(analysis);
  unscoredAnalysis.prompt_score = null;
  const importedUnscored = workspaceAnalysis(
    unscoredAnalysis,
    clarificationAnswers,
    [],
  );
  assert.equal("qualityScore" in importedUnscored.result, false);
  assert.ok(!imported.result.findings.some((f) => f.id === "booking-site"));
  assert.ok(
    imported.brief.sections.some(
      (s) => s.origin === "out-of-scope" && s.text.includes("booking"),
    ),
  );
  assert.ok(
    imported.questions.some((q) => q.response === clarificationAnswers[0].text),
  );
  assert.deepEqual(
    imported.result.findings[0].evidence,
    analysis.unclear[0].evidence,
  );
  const empty = workspaceAnalysis(
    {
      ...analysis,
      confirmed: [],
      unclear: [],
      missing: [],
      questions: [],
      brief: [],
      deliverables: [],
    },
    [],
    [],
  );
  assert.deepEqual(empty.deliverables, []);
  assert.deepEqual(empty.questions, []);
  assert.deepEqual(empty.result.findings, []);
});

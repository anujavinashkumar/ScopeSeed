import assert from "node:assert/strict";
import test from "node:test";
import {
  createClientAnswerCode,
  createClientQuestionToken,
  parseClientAnswerCode,
  parseClientQuestionToken,
} from "../src/shared/utils/clientAnswerLinks.ts";
import { isPromptAnalysis } from "../src/shared/utils/promptReport.ts";
import { analyzeRequestRulesOnly } from "../src/shared/utils/rulesOnlyAnalysis.ts";

test("rules-only review returns source-linked findings without an AI pass", () => {
  const request = "Build a modern website for customers. Make checkout fast.";
  const analysis = analyzeRequestRulesOnly(request);

  assert.equal(analysis.original_request, request);
  assert.equal(analysis.readiness, "needs_answers");
  assert.equal(analysis.counts.confirmed, 1);
  assert.equal(analysis.counts.unclear, 2);
  assert.ok(analysis.missing.length > 0);
  assert.ok(isPromptAnalysis(analysis));
  assert.ok(
    analysis.unclear.every((finding) =>
      finding.evidence.every((evidence) => request.includes(evidence.quote)),
    ),
  );
});

test("rules-only review keeps answer evidence linked to its answer", () => {
  const answers = [
    {
      answer_id: "answer-1",
      question_id: "question-1",
      question: "What look should the site have?",
      text: "Use a premium design.",
    },
  ];
  const analysis = analyzeRequestRulesOnly(
    "Build a website for customers.",
    answers,
  );
  const premiumFinding = analysis.unclear.find((finding) =>
    finding.title.includes("premium"),
  );

  assert.ok(premiumFinding);
  assert.deepEqual(premiumFinding.evidence[0], {
    source: "answer",
    answer_id: "answer-1",
    quote: "premium",
    occurrence: 1,
  });
  assert.ok(isPromptAnalysis(analysis, answers));
});

test("client question links and response codes round-trip only their own payloads", () => {
  const questions = [
    {
      id: "question-1",
      question: "Which launch date should we target?",
      required: true,
      options: ["June", "July"],
    },
  ];
  const token = createClientQuestionToken("Website brief", questions);
  const shared = parseClientQuestionToken(token);
  assert.deepEqual(shared.questions, questions);
  assert.equal(shared.title, "Website brief");
  assert.equal("requestText" in shared, false);

  const code = createClientAnswerCode([
    {
      questionId: "question-1",
      question: questions[0].question,
      text: "July 15",
    },
  ]);
  assert.deepEqual(parseClientAnswerCode(code).answers, [
    {
      questionId: "question-1",
      question: questions[0].question,
      text: "July 15",
    },
  ]);
  assert.throws(() => parseClientAnswerCode("not-a-response-code"));
});
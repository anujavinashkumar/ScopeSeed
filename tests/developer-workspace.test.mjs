import test from "node:test";
import assert from "node:assert/strict";
import {
  hasCondition,
  implementationReadiness,
  formatDeveloperInputs,
} from "../src/features/workspace/utils/developerWorkspace.ts";
import { workspaceAnalysis } from "../src/features/workspace/utils/workspaceAnalysis.ts";

test("conditional wording and unresolved answers never imply implementation readiness", () => {
  const finding = {
    id: "f1",
    status: "confirmed",
    quote: "Add login if necessary.",
  };
  assert.equal(hasCondition(finding, null), true);
  assert.equal(
    implementationReadiness([finding], [], {
      readiness: "ready",
      questions: [],
    }),
    "Decisions remain open",
  );
  assert.equal(
    implementationReadiness(
      [{ ...finding, quote: "Add login." }],
      [{ active: true, resolution: "response-recorded", response: "Unsure" }],
      { readiness: "ready", questions: [] },
    ),
    "Decisions remain open",
  );
  assert.equal(implementationReadiness([], [], null), "No scope available");
});

test("workspace imports preserve criterion status, source IDs and unresolved question links", () => {
  const criteria = [
    {
      check: "Send a message",
      status: "To be confirmed",
      finding_ids: ["f1"],
      question_ids: ["q1"],
    },
  ];
  const analysis = {
    goal: "Contact page",
    original_request: "Add a contact page.",
    confirmed: [
      {
        id: "f1",
        title: "Contact page",
        detail: "Contact page",
        evidence: [
          { source: "request", quote: "Add a contact page.", occurrence: 1 },
        ],
        evidenceQuote: "Add a contact page.",
      },
    ],
    unclear: [],
    missing: [],
    conditionals: [],
    conflicts: [],
    exclusions: [],
    questions: [],
    brief: [],
    developer_defaults: [],
    technical_dependencies: [],
    handoff_documentation: [],
    deliverables: [
      {
        title: "Contact page",
        detail: "A contact page",
        status: "Confirmed",
        finding_ids: ["f1"],
        acceptance_criteria: criteria,
      },
    ],
  };
  assert.deepEqual(
    workspaceAnalysis(analysis, [], []).deliverables[0].acceptanceCriteria,
    criteria,
  );
});

test("defaults retain suggestion status and are not invented when absent", () => {
  const analysis = {
    readiness: "ready_with_defaults",
    questions: [],
    brief: [],
    developer_defaults: [
      { decision: "Storage", default: "Discuss a suitable storage option." },
    ],
  };
  assert.equal(
    implementationReadiness(
      [{ id: "f1", status: "confirmed", quote: "Build a website." }],
      [],
      analysis,
    ),
    "Review suggested defaults",
  );
  assert.match(
    formatDeveloperInputs(analysis),
    /AI suggestions, not confirmed requirements/,
  );
  assert.match(formatDeveloperInputs(null), /No defaults supplied/);
});

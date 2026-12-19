import test from "node:test";
import assert from "node:assert/strict";
import { recordSampleResponses } from "../src/features/workspace/utils/sampleConversation.ts";

const question = {
  id: "provider-question", findingId: "provider", wording: "Which payment provider?",
  originalWording: "Which payment provider?", priority: "high", category: "Payments",
  explanation: "Confirm the provider", origin: "generated", response: "",
  resolution: "open", active: true,
};
const answers = { provider: "Razorpay." };

test("simulated responses remain absent until questions are asked", () => {
  const questions = [question];
  assert.equal(recordSampleResponses(questions, answers, false), questions);
  assert.equal(question.response, "");
});

test("asking reveals existing scripted answers without confirming findings or mutating input", () => {
  const [result] = recordSampleResponses([question], answers, true);
  assert.equal(result.response, "Razorpay.");
  assert.equal(result.resolution, "response-recorded");
  assert.equal(result.findingId, question.findingId);
  assert.equal(question.response, "");
});

test("simulated replies preserve edits, manual responses, inactive and unmatched questions", () => {
  const questions = [
    { ...question, response: "Stripe", resolution: "resolved" },
    { ...question, wording: "Which currencies?", origin: "user-edited" },
    { ...question, active: false },
    { ...question, findingId: "unscripted" },
    { ...question, origin: "user-added" },
  ];
  assert.deepEqual(recordSampleResponses(questions, answers, true), questions);
});


test("multiple demo replies are idempotent and preserve reviewed answers", () => {
  const second = { ...question, id: "products-question", findingId: "products" };
  const replies = recordSampleResponses([question, second], { ...answers, products: "100 products." }, true);
  assert.equal(replies.filter(item => item.response).length, 2);
  const reviewed = replies.map(item => ({ ...item, resolution: "resolved" }));
  assert.deepEqual(recordSampleResponses(reviewed, answers, true), reviewed);
});

import test from "node:test";
import assert from "node:assert/strict";
import {
  analyzePrompt,
  analyzeUpdatedPrompt,
} from "../src/shared/utils/analyzePrompt.ts";

test("analysis uses the TokenRouter-backed local API", async () => {
  const prompt = "Build a portfolio website.";
  const originalFetch = globalThis.fetch;
  let requestUrl;
  let requestBody;
  globalThis.fetch = async (url, options) => {
    requestUrl = url;
    requestBody = JSON.parse(options.body);
    return {
      ok: false,
      status: 503,
      json: async () => ({
        error: "TokenRouter is selected. Set TOKENROUTER_API_KEY.",
      }),
    };
  };

  try {
    await assert.rejects(analyzePrompt(prompt), /TOKENROUTER_API_KEY/u);
    assert.equal(requestUrl, "/api/analyze");
    assert.deepEqual(requestBody, { text: prompt, clarificationAnswers: [] });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("answered questions use the updated TokenRouter-backed analysis route", async () => {
  const prompt = "Build a portfolio website.";
  const clarificationAnswers = [
    {
      answer_id: "answer-1",
      question_id: "content-source",
      question: "Who supplies the portfolio content?",
      text: "I will provide the content.",
    },
  ];
  const originalFetch = globalThis.fetch;
  let requestUrl;
  let requestBody;
  globalThis.fetch = async (url, options) => {
    requestUrl = url;
    requestBody = JSON.parse(options.body);
    return {
      ok: false,
      status: 503,
      json: async () => ({ error: "TokenRouter service unavailable." }),
    };
  };

  try {
    await assert.rejects(
      analyzeUpdatedPrompt(prompt, []),
      /Answer at least one clarification question/u,
    );
    await assert.rejects(
      analyzePrompt(prompt, clarificationAnswers),
      /TokenRouter service unavailable/u,
    );
    assert.equal(requestUrl, "/api/analyze/updated");
    assert.deepEqual(requestBody, {
      originalInput: prompt,
      clarificationAnswers,
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

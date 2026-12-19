import test from "node:test";
import assert from "node:assert/strict";
import {
  ANALYSIS_PROVIDER,
  analyzePromptWithProviders,
  analyzePromptWithGemini,
  GEMINI_MODEL,
  OPENAI_FALLBACK_MODEL,
  OPENAI_PRIMARY_MODEL,
  validatePromptAnalysis,
} from "../server/analysis.mjs";

const input = "Please build a booking website. Ship by June, ideally ASAP.";
const clarificationAnswers = [
  {
    answer_id: "answer-1",
    question_id: "delivery-year",
    question: "Which year should the June launch date use?",
    text: "Launch on June 15.",
  },
];
const modelAnalysis = {
  original_request: input,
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
          quote: "Please build a booking website.",
          occurrence: 1,
        },
      ],
      evidenceQuote: "Please build a booking website.",
    },
  ],
  unclear: [
    {
      id: "delivery-timing",
      title: "Delivery timing",
      detail: "June lacks a year, and ASAP has no measurable target.",
      evidence: [
        { source: "request", quote: "ideally ASAP.", occurrence: 1 },
        {
          source: "answer",
          answer_id: "answer-1",
          quote: "June 15.",
          occurrence: 1,
        },
      ],
      evidenceQuote: "ideally ASAP.",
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
      options: ["Provide a range", "Developer can choose"],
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
const modelClassification = {
  confirmed: [
    {
      id: "booking-site",
      title: "Build a booking website",
      detail: "The requested deliverable is a booking website.",
      evidence: [
        {
          source: "request",
          quote: "Please build a booking website.",
          occurrence: 1,
        },
      ],
    },
  ],
  unclear: [
    {
      id: "delivery-timing",
      title: "Delivery timing",
      detail: "June lacks a year, and ASAP has no measurable target.",
      evidence: [
        { source: "request", quote: "ideally ASAP.", occurrence: 1 },
        {
          source: "answer",
          answer_id: "answer-1",
          quote: "June 15.",
          occurrence: 1,
        },
      ],
    },
  ],
  missing: [
    {
      id: "project-budget",
      title: "Project budget",
      detail: "A budget is needed to verify the proposed project scope.",
      evidence: [],
    },
  ],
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
      options: ["Provide a range", "Developer can choose"],
      condition: null,
    },
  ],
};

test("analysis validates the build brief, references, and exact source evidence", () => {
  assert.deepEqual(
    validatePromptAnalysis(modelAnalysis, input, clarificationAnswers),
    modelAnalysis,
  );
});

test("analysis rejects prompt quality scores outside the scoreboard rubric", () => {
  const invalidScore = structuredClone(modelAnalysis);
  invalidScore.prompt_score.clarity = 101;
  assert.throws(
    () => validatePromptAnalysis(invalidScore, input, clarificationAnswers),
    /invalid prompt quality score/u,
  );
});

test("analysis rejects changed requests and request or answer evidence not in its source", () => {
  const changedRequest = structuredClone(modelAnalysis);
  changedRequest.original_request = "A paraphrase.";
  assert.throws(
    () => validatePromptAnalysis(changedRequest, input, clarificationAnswers),
    /invalid analysis/u,
  );

  const inventedRequestEvidence = structuredClone(modelAnalysis);
  inventedRequestEvidence.confirmed[0].evidence[0].quote = "Build an app.";
  assert.throws(
    () =>
      validatePromptAnalysis(
        inventedRequestEvidence,
        input,
        clarificationAnswers,
      ),
    /does not match/u,
  );

  const inventedAnswerEvidence = structuredClone(modelAnalysis);
  inventedAnswerEvidence.unclear[0].evidence[1].quote = "June 31.";
  assert.throws(
    () =>
      validatePromptAnalysis(
        inventedAnswerEvidence,
        input,
        clarificationAnswers,
      ),
    /does not match/u,
  );
});

test("analysis rejects incorrect counts, unresolved references, and readiness", () => {
  const wrongCounts = structuredClone(modelAnalysis);
  wrongCounts.counts.missing = 2;
  assert.throws(
    () => validatePromptAnalysis(wrongCounts, input, clarificationAnswers),
    /incorrect analysis counts/u,
  );

  const invalidReference = structuredClone(modelAnalysis);
  invalidReference.brief[0].question_ids = ["unknown-question"];
  assert.throws(
    () => validatePromptAnalysis(invalidReference, input, clarificationAnswers),
    /unknown question/u,
  );

  const invalidReadiness = structuredClone(modelAnalysis);
  invalidReadiness.readiness = "ready";
  assert.throws(
    () => validatePromptAnalysis(invalidReadiness, input, clarificationAnswers),
    /readiness that does not match/u,
  );

  const fabricatedMissingEvidence = structuredClone(modelAnalysis);
  fabricatedMissingEvidence.missing[0].evidence = [
    { source: "request", quote: "Ship by June", occurrence: 1 },
  ];
  assert.throws(
    () =>
      validatePromptAnalysis(
        fabricatedMissingEvidence,
        input,
        clarificationAnswers,
      ),
    /evidenceQuote/u,
  );
});

test("evidenceQuote verification allows whitespace normalization but rejects fabricated quotes", () => {
  const source = input.replace("booking website", "booking   website");
  const normalizedEvidence = structuredClone(modelAnalysis);
  normalizedEvidence.original_request = source;
  assert.deepEqual(
    validatePromptAnalysis(normalizedEvidence, source, clarificationAnswers)
      .confirmed[0].evidenceQuote,
    "Please build a booking website.",
  );

  const fabricatedQuote = structuredClone(modelAnalysis);
  fabricatedQuote.confirmed[0].evidenceQuote = "Build a mobile application.";
  assert.throws(
    () => validatePromptAnalysis(fabricatedQuote, input, clarificationAnswers),
    /evidenceQuote/u,
  );
});

test("conditional, conflict, and exclusion metadata require verified source quotes", () => {
  const enriched = structuredClone(modelAnalysis);
  enriched.conditionals.push({
    id: "conditional-launch",
    finding_id: "delivery-timing",
    condition: "June launch date",
    trigger: "The launch date is accepted",
    impact: "The delivery schedule must be set",
    evidenceQuote: "Ship by June",
    question_ids: ["delivery-year"],
  });
  enriched.conflicts.push({
    id: "conflict-timing",
    finding_id: "delivery-timing",
    topic: "Delivery timing",
    explanation: "The requested timing includes two incompatible targets.",
    evidenceQuote: "Ship by June",
    conflictingEvidenceQuote: "ideally ASAP.",
    question_ids: ["delivery-year"],
  });
  enriched.exclusions.push({
    id: "exclusion-booking",
    finding_id: "booking-site",
    scope: "Booking website",
    evidenceQuote: "Please build a booking website.",
  });
  assert.equal(
    validatePromptAnalysis(enriched, input, clarificationAnswers).conflicts
      .length,
    1,
  );

  enriched.conflicts[0].conflictingEvidenceQuote = "Within two days.";
  assert.throws(
    () => validatePromptAnalysis(enriched, input, clarificationAnswers),
    /two distinct, verified source quotes/u,
  );
});

test("Gemini receives the requirements prompt and both input sources", async () => {
  let requestUrl;
  let requestOptions;
  const analysis = await analyzePromptWithGemini(input, {
    clarificationAnswers,
    apiKey: "test-key-not-a-secret",
    fetchImpl: async (url, options) => {
      requestUrl = url;
      requestOptions = options;
      return {
        ok: true,
        json: async () => ({
          outputs: [{ type: "text", text: JSON.stringify(modelAnalysis) }],
        }),
      };
    },
  });

  const request = JSON.parse(requestOptions.body);
  assert.equal(
    requestUrl,
    "https://generativelanguage.googleapis.com/v1beta/interactions",
  );
  assert.equal(
    requestOptions.headers["x-goog-api-key"],
    "test-key-not-a-secret",
  );
  assert.equal(GEMINI_MODEL, "gemini-flash-latest");
  assert.equal(request.model, GEMINI_MODEL);
  assert.equal(request.generation_config.temperature, 0.85);
  assert.equal(request.response_format.mime_type, "application/json");
  assert.equal(request.response_format.schema.type, "object");
  assert.equal(request.store, false);
  assert.match(request.system_instruction, /You are ScopeSeed/u);
  assert.match(request.system_instruction, /Return JSON only/u);
  assert.ok(!request.system_instruction.includes("{{USER_REQUEST}}"));
  assert.ok(!request.system_instruction.includes("{{CLARIFICATION_ANSWERS}}"));
  assert.deepEqual(JSON.parse(request.input), {
    original_request: input,
    clarification_answers: clarificationAnswers,
  });
  assert.deepEqual(analysis, modelAnalysis);
});

test("Gemini reads report text from Interactions API model-output steps", async () => {
  const analysis = await analyzePromptWithGemini(input, {
    clarificationAnswers,
    apiKey: "test-key-not-a-secret",
    fetchImpl: async () => ({
      ok: true,
      json: async () => ({
        status: "completed",
        steps: [
          {
            type: "model_output",
            content: {
              parts: [{ text: JSON.stringify(modelAnalysis) }],
            },
          },
        ],
      }),
    }),
  });

  assert.deepEqual(analysis, modelAnalysis);
});

test("analysis uses TokenRouter Chat Completions with the configured model", async () => {
  let requestUrl;
  let requestOptions;
  const result = await analyzePromptWithProviders(input, {
    clarificationAnswers,
    analysisProvider: "tokenrouter",
    tokenRouterApiKey: "test-tokenrouter-key",
    tokenRouterBaseUrl: "https://api.tokenrouter.com/v1/",
    tokenRouterModels: ["google/gemini-4-neon"],
    openAIApiKey: "test-openai-key",
    geminiApiKey: "test-gemini-key",
    fetchImpl: async (url, options) => {
      requestUrl = url;
      requestOptions = options;
      return {
        ok: true,
        json: async () => ({
          choices: [
            {
              message: { content: JSON.stringify(modelAnalysis) },
            },
          ],
        }),
      };
    },
  });

  const request = JSON.parse(requestOptions.body);
  assert.equal(result.provider, "tokenrouter");
  assert.equal(result.model, "google/gemini-4-neon");
  assert.deepEqual(result.analysis, modelAnalysis);
  assert.equal(
    requestUrl,
    "https://api.tokenrouter.com/v1/chat/completions",
  );
  assert.equal(
    requestOptions.headers.authorization,
    "Bearer test-tokenrouter-key",
  );
  assert.equal("temperature" in request, false);
  assert.deepEqual(request.messages.map(({ role }) => role), [
    "system",
    "user",
  ]);
  assert.equal(request.response_format.type, "json_object");
  assert.deepEqual(JSON.parse(request.messages[1].content), {
    original_request: input,
    clarification_answers: clarificationAnswers,
  });
});

test("analysis tries TokenRouter models in order and does not use direct providers", async () => {
  const requests = [];
  const result = await analyzePromptWithProviders(input, {
    clarificationAnswers,
    analysisProvider: "tokenrouter",
    tokenRouterApiKey: "test-tokenrouter-key",
    tokenRouterModels: ["first-model", "second-model", "third-model"],
    openAIApiKey: "test-openai-key",
    geminiApiKey: "test-gemini-key",
    fetchImpl: async (url, options) => {
      requests.push({ url, body: JSON.parse(options.body) });
      if (requests.length === 1) {
        return {
          ok: false,
          status: 503,
          json: async () => ({ error: { message: "Model unavailable." } }),
        };
      }
      return {
        ok: true,
        json: async () => ({
          choices: [
            { message: { content: JSON.stringify(modelAnalysis) } },
          ],
        }),
      };
    },
  });

  assert.equal(result.provider, "tokenrouter");
  assert.equal(result.model, "second-model");
  assert.deepEqual(
    requests.map(({ body }) => body.model),
    ["first-model", "second-model"],
  );
  assert.ok(
    requests.every(
      ({ url }) =>
        url === "https://api.tokenrouter.com/v1/chat/completions",
    ),
  );
});

test("TokenRouter tries the second model when the first request times out", async () => {
  const requestedModels = [];
  const result = await analyzePromptWithProviders(input, {
    clarificationAnswers,
    analysisProvider: "tokenrouter",
    tokenRouterApiKey: "test-tokenrouter-key",
    tokenRouterModels: [
      "openai/gpt-6.3-astra",
      "google/gemini-4-neon",
    ],
    fetchImpl: async (_url, options) => {
      const { model } = JSON.parse(options.body);
      requestedModels.push(model);
      if (requestedModels.length === 1) {
        const error = new Error("Request timed out.");
        error.name = "TimeoutError";
        throw error;
      }
      return {
        ok: true,
        json: async () => ({
          choices: [
            { message: { content: JSON.stringify(modelAnalysis) } },
          ],
        }),
      };
    },
  });

  assert.equal(result.model, "google/gemini-4-neon");
  assert.deepEqual(requestedModels, [
    "openai/gpt-6.3-astra",
    "google/gemini-4-neon",
  ]);
});

test("TokenRouter failures do not fall through to direct providers", async () => {
  const requests = [];
  await assert.rejects(
    analyzePromptWithProviders(input, {
      analysisProvider: "tokenrouter",
      tokenRouterApiKey: "test-tokenrouter-key",
      tokenRouterModels: ["first-model", "second-model"],
      openAIApiKey: "test-openai-key",
      geminiApiKey: "test-gemini-key",
      fetchImpl: async (url) => {
        requests.push(url);
        return {
          ok: false,
          status: 503,
          json: async () => ({ error: { message: "Service unavailable." } }),
        };
      },
    }),
    /TokenRouter \(first-model\) failed.*TokenRouter \(second-model\) failed/u,
  );

  assert.deepEqual(
    requests,
    [
      "https://api.tokenrouter.com/v1/chat/completions",
      "https://api.tokenrouter.com/v1/chat/completions",
    ],
  );
});

test("Experiential Labs is the default and is required before other APIs are attempted", async () => {
  let requests = 0;
  assert.equal(ANALYSIS_PROVIDER, "experientiallabs");
  await assert.rejects(
    analyzePromptWithProviders(input, {
      experientialLabsApiKey: "",
      tokenRouterApiKey: "",
      openAIApiKey: "test-openai-key",
      geminiApiKey: "test-gemini-key",
      fetchImpl: async () => {
        requests += 1;
        throw new Error("Unexpected request.");
      },
    }),
    /Experiential Labs is the selected analysis provider.*EXPERIENTIAL_LABS_API_KEY/u,
  );
  assert.equal(requests, 0);
});

test("analysis uses Experiential Labs Chat Completions with the configured model and prompt", async () => {
  let requestUrl;
  let requestOptions;
  const result = await analyzePromptWithProviders(input, {
    clarificationAnswers,
    experientialLabsApiKey: "xpl-test-key",
    experientialLabsBaseUrl: "https://api.experientiallabs.ai/v1/",
    experientialLabsModel: "gpt-6-luna",
    fetchImpl: async (url, options) => {
      requestUrl = url;
      requestOptions = options;
      return {
        ok: true,
        json: async () => ({
          choices: [
            { message: { content: JSON.stringify(modelClassification) } },
          ],
        }),
      };
    },
  });

  const request = JSON.parse(requestOptions.body);
  assert.equal(result.provider, "experientiallabs");
  assert.equal(result.model, "gpt-6-luna");
  assert.equal(result.analysis.original_request, input);
  assert.equal(result.analysis.goal, "Build a booking website");
  assert.equal(result.analysis.readiness, "needs_answers");
  assert.equal(result.analysis.prompt_score, null);
  assert.deepEqual(result.analysis.counts, {
    confirmed: 1,
    unclear: 1,
    missing: 1,
  });
  assert.deepEqual(result.analysis.confirmed[0], {
    ...modelClassification.confirmed[0],
    evidenceQuote: "Please build a booking website.",
  });
  assert.deepEqual(result.analysis.unclear[0], {
    ...modelClassification.unclear[0],
    evidenceQuote: "ideally ASAP.",
    question_ids: ["delivery-year"],
  });
  assert.deepEqual(result.analysis.missing[0], {
    ...modelClassification.missing[0],
    evidenceQuote: "",
    question_ids: ["budget-needed"],
  });
  assert.deepEqual(result.analysis.questions, modelClassification.questions);
  assert.deepEqual(result.analysis.brief, [
    {
      label: "Build a booking website",
      value: "The requested deliverable is a booking website.",
      finding_ids: ["booking-site"],
      question_ids: [],
    },
  ]);
  assert.deepEqual(result.analysis.deliverables, []);
  assert.equal(
    requestUrl,
    "https://api.experientiallabs.ai/v1/chat/completions",
  );
  assert.equal(requestOptions.headers.authorization, "Bearer xpl-test-key");
  assert.equal(request.model, "gpt-6-luna");
  assert.deepEqual(request.messages.map(({ role }) => role), [
    "system",
    "user",
  ]);
  assert.match(request.messages[0].content, /You are ScopeSeed/u);
  assert.match(request.messages[0].content, /Return JSON only/u);
  assert.equal(request.response_format.type, "json_object");
  assert.deepEqual(JSON.parse(request.messages[1].content), {
    original_request: input,
    clarification_answers: clarificationAnswers,
  });
});

test("Experiential Labs rejects fabricated or mislinked compact classifications", async () => {
  const invalid = structuredClone(modelClassification);
  invalid.confirmed[0].evidence[0].quote = "Build an app.";

  await assert.rejects(
    analyzePromptWithProviders(input, {
      experientialLabsApiKey: "xpl-test-key",
      fetchImpl: async () => ({
        ok: true,
        json: async () => ({
          choices: [
            { message: { content: JSON.stringify(invalid) } },
          ],
        }),
      }),
    }),
    /evidence that does not match/u,
  );
});

test("Experiential Labs provider errors redact the configured API key", async () => {
  await assert.rejects(
    analyzePromptWithProviders(input, {
      experientialLabsApiKey: "xpl-test-secret",
      fetchImpl: async () => ({
        ok: false,
        status: 500,
        json: async () => ({
          error: { message: "Failed using xpl-test-secret." },
        }),
      }),
    }),
    (error) => {
      assert.match(error.message, /Experiential Labs failed/u);
      assert.ok(!error.message.includes("xpl-test-secret"));
      assert.match(error.message, /\[redacted API key\]/u);
      return true;
    },
  );
});

test("TokenRouter provider errors redact the configured API key", async () => {
  await assert.rejects(
    analyzePromptWithProviders(input, {
      analysisProvider: "tokenrouter",
      tokenRouterApiKey: "test-tokenrouter-secret",
      tokenRouterModels: ["only-model"],
      fetchImpl: async () => ({
        ok: false,
        status: 400,
        json: async () => ({
          error: {
            message: "Invalid request with key test-tokenrouter-secret.",
          },
        }),
      }),
    }),
    (error) => {
      assert.match(error.message, /Invalid request/u);
      assert.doesNotMatch(error.message, /test-tokenrouter-secret/u);
      return true;
    },
  );
});

test("analysis uses the OpenAI primary model before other providers", async () => {
  const requests = [];
  const result = await analyzePromptWithProviders(input, {
    clarificationAnswers,
    analysisProvider: "direct",
    openAIApiKey: "test-openai-key",
    geminiApiKey: "test-gemini-key",
    fetchImpl: async (url, options) => {
      requests.push({ url, body: JSON.parse(options.body) });
      return {
        ok: true,
        json: async () => ({
          output: [
            {
              type: "message",
              content: [
                { type: "output_text", text: JSON.stringify(modelAnalysis) },
              ],
            },
          ],
        }),
      };
    },
  });

  assert.equal(result.provider, "openai");
  assert.equal(result.model, OPENAI_PRIMARY_MODEL);
  assert.deepEqual(result.analysis, modelAnalysis);
  assert.deepEqual(
    requests.map(({ url, body }) => [url, body.model]),
    [["https://api.openai.com/v1/responses", OPENAI_PRIMARY_MODEL]],
  );
  assert.equal(requests[0].body.text.format.type, "json_schema");
  assert.deepEqual(JSON.parse(requests[0].body.input), {
    original_request: input,
    clarification_answers: clarificationAnswers,
  });
});

test("analysis uses the OpenAI fallback model after its primary model fails", async () => {
  const requests = [];
  const result = await analyzePromptWithProviders(input, {
    clarificationAnswers,
    analysisProvider: "direct",
    openAIApiKey: "test-openai-key",
    geminiApiKey: "test-gemini-key",
    fetchImpl: async (url, options) => {
      requests.push({ url, body: JSON.parse(options.body) });
      if (requests.length === 1) {
        const error = new Error("The request timed out.");
        error.name = "TimeoutError";
        throw error;
      }
      return {
        ok: true,
        json: async () => ({
          output: [
            {
              type: "message",
              content: [
                { type: "output_text", text: JSON.stringify(modelAnalysis) },
              ],
            },
          ],
        }),
      };
    },
  });

  assert.equal(result.provider, "openai");
  assert.equal(result.model, OPENAI_FALLBACK_MODEL);
  assert.deepEqual(result.analysis, modelAnalysis);
  assert.deepEqual(
    requests.map(({ body }) => body.model),
    [OPENAI_PRIMARY_MODEL, OPENAI_FALLBACK_MODEL],
  );
  assert.ok(
    requests.every(({ url }) => url === "https://api.openai.com/v1/responses"),
  );
  assert.ok(
    requests.every(({ body }) => body.temperature === 0.85),
  );
});

test("analysis falls back to Gemini after both OpenAI models fail", async () => {
  const requests = [];
  const result = await analyzePromptWithProviders(input, {
    clarificationAnswers,
    analysisProvider: "direct",
    openAIApiKey: "test-openai-key",
    geminiApiKey: "test-gemini-key",
    fetchImpl: async (url, options) => {
      requests.push({ url, body: JSON.parse(options.body) });
      if (url === "https://api.openai.com/v1/responses") {
        return {
          ok: false,
          status: 500,
          json: async () => ({ error: { message: "Provider unavailable." } }),
        };
      }
      return {
        ok: true,
        json: async () => ({
          outputs: [{ type: "text", text: JSON.stringify(modelAnalysis) }],
        }),
      };
    },
  });

  assert.equal(result.provider, "gemini");
  assert.equal(result.model, GEMINI_MODEL);
  assert.deepEqual(result.analysis, modelAnalysis);
  assert.deepEqual(
    requests.map(({ url, body }) => [url, body.model]),
    [
      ["https://api.openai.com/v1/responses", OPENAI_PRIMARY_MODEL],
      ["https://api.openai.com/v1/responses", OPENAI_FALLBACK_MODEL],
      [
        "https://generativelanguage.googleapis.com/v1beta/interactions",
        GEMINI_MODEL,
      ],
    ],
  );
});

test("analysis explains how to recover when provider quotas are exhausted", async () => {
  await assert.rejects(
    analyzePromptWithProviders(input, {
      analysisProvider: "direct",
      geminiApiKey: "test-gemini-key",
      openAIApiKey: "test-openai-key",
      fetchImpl: async (url) => ({
        ok: false,
        status: 429,
        json: async () => ({
          error: {
            message: url.includes("generativelanguage.googleapis.com")
              ? "Gemini quota exceeded."
              : "OpenAI quota exceeded.",
          },
        }),
      }),
    }),
    (error) => {
      assert.match(
        error.message,
        /OpenAI rate limit or quota reached.*Check OpenAI usage limits and billing/u,
      );
      assert.match(error.message, /Gemini API quota or rate limit reached/u);
      assert.match(error.message, /retry after the limit resets/u);
      return true;
    },
  );
});

test("OpenAI analysis works without a configured Gemini fallback", async () => {
  let requests = 0;
  const result = await analyzePromptWithProviders(input, {
    clarificationAnswers,
    analysisProvider: "direct",
    geminiApiKey: "",
    openAIApiKey: "test-openai-key",
    fetchImpl: async () => {
      requests += 1;
      return {
        ok: true,
        json: async () => ({
          output: [
            {
              type: "message",
              content: [
                { type: "output_text", text: JSON.stringify(modelAnalysis) },
              ],
            },
          ],
        }),
      };
    },
  });

  assert.equal(result.provider, "openai");
  assert.equal(requests, 1);
});

test("analysis uses Gemini when OpenAI is not configured", async () => {
  const result = await analyzePromptWithProviders(input, {
    clarificationAnswers,
    analysisProvider: "direct",
    geminiApiKey: "test-gemini-key",
    openAIApiKey: "",
    fetchImpl: async () => ({
      ok: true,
      json: async () => ({
        outputs: [{ type: "text", text: JSON.stringify(modelAnalysis) }],
      }),
    }),
  });

  assert.equal(result.provider, "gemini");
  assert.equal(result.model, GEMINI_MODEL);
  assert.deepEqual(result.analysis, modelAnalysis);
});

test("analysis reports when no provider is configured", async () => {
  await assert.rejects(
    analyzePromptWithProviders(input, {
      analysisProvider: "direct",
      geminiApiKey: "",
      openAIApiKey: "",
      fetchImpl: async () => {
        throw new Error("Unexpected request.");
      },
    }),
    /Set OPENAI_API_KEY and\/or GEMINI_API_KEY/u,
  );
});

test("Gemini retries a transient service overload before returning analysis", async () => {
  let attempts = 0;
  const analysis = await analyzePromptWithGemini(input, {
    clarificationAnswers,
    apiKey: "test-key-not-a-secret",
    fetchImpl: async () => {
      attempts += 1;
      if (attempts === 1) {
        return {
          ok: false,
          status: 503,
          body: { cancel: async () => {} },
        };
      }
      return {
        ok: true,
        json: async () => ({
          outputs: [{ type: "text", text: JSON.stringify(modelAnalysis) }],
        }),
      };
    },
  });

  assert.equal(attempts, 2);
  assert.deepEqual(analysis, modelAnalysis);
});

test("Gemini analysis fails clearly when the API key is missing", async () => {
  await assert.rejects(
    analyzePromptWithGemini(input, { apiKey: "" }),
    /GEMINI_API_KEY/u,
  );
});

test("provider request errors include safe details but redact the API key", async () => {
  await assert.rejects(
    analyzePromptWithGemini(input, {
      apiKey: "test-secret-key",
      fetchImpl: async () => ({
        ok: false,
        status: 400,
        json: async () => ({
          error: {
            message:
              "Invalid schema; key test-secret-key and AQ.sensitive-value",
          },
        }),
      }),
    }),
    (error) => {
      assert.match(error.message, /Invalid schema/u);
      assert.doesNotMatch(
        error.message,
        /test-secret-key|AQ\.sensitive-value/u,
      );
      return true;
    },
  );
});

test("Gemini request timeouts return an explicit timeout error", async () => {
  await assert.rejects(
    analyzePromptWithGemini(input, {
      apiKey: "test-key-not-a-secret",
      fetchImpl: async () => {
        const error = new Error("The request timed out.");
        error.name = "TimeoutError";
        throw error;
      },
    }),
    (error) => {
      assert.match(error.message, /timed out after 2 minutes/u);
      assert.equal(error.statusCode, 504);
      return true;
    },
  );
});

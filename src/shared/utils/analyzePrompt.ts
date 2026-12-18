import {
  isPromptAnalysis,
  type ClarificationAnswer,
  type PromptAnalysis,
} from "./promptReport.ts";

export async function analyzePrompt(
  text: string,
  clarificationAnswers: ClarificationAnswer[] = [],
): Promise<PromptAnalysis> {
  if (clarificationAnswers.length) {
    return analyzeUpdatedPrompt(text, clarificationAnswers);
  }
  return requestAnalysis(
    "/api/analyze",
    { text, clarificationAnswers },
    text,
    clarificationAnswers,
  );
}

export async function analyzeUpdatedPrompt(
  originalInput: string,
  clarificationAnswers: ClarificationAnswer[],
): Promise<PromptAnalysis> {
  if (!clarificationAnswers.length) {
    throw new Error(
      "Answer at least one clarification question before updating the analysis.",
    );
  }
  return requestAnalysis(
    "/api/analyze/updated",
    { originalInput, clarificationAnswers },
    originalInput,
    clarificationAnswers,
  );
}

async function requestAnalysis(
  endpoint: string,
  requestBody: object,
  originalInput: string,
  clarificationAnswers: ClarificationAnswer[],
): Promise<PromptAnalysis> {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(requestBody),
  });

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error("The analysis server returned an unreadable response.");
  }

  if (!response.ok) {
    const message =
      typeof payload === "object" &&
      payload !== null &&
      "error" in payload &&
      typeof payload.error === "string"
        ? payload.error
        : "Analysis failed. Please try again.";
    throw new Error(message);
  }

  if (
    typeof payload !== "object" ||
    payload === null ||
    !("analysis" in payload) ||
    !isPromptAnalysis(payload.analysis, clarificationAnswers)
  ) {
    throw new Error("The analysis service returned an invalid report.");
  }

  const analysis = payload.analysis;
  if (analysis.original_request !== originalInput) {
    throw new Error(
      "The analysis service did not preserve the original request exactly. Please retry.",
    );
  }

  return analysis;
}

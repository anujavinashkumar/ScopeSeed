import type { ClientQuestion } from "../../../shared/types/project";

// Only unchanged, active demo questions receive their existing scripted answers.
export function recordSampleResponses(questions: ClientQuestion[], answers: Record<string, string>, questionsAsked: boolean): ClientQuestion[] {
  if (!questionsAsked) return questions;
  return questions.map(question => {
    const response = question.active && question.origin === "generated" && question.wording === question.originalWording
      ? answers[question.findingId ?? ""] : undefined;
    return response && !question.response.trim()
      ? { ...question, response, resolution: "response-recorded" }
      : question;
  });
}

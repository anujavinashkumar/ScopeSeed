export type SharedClientQuestion = {
  id: string;
  question: string;
  required: boolean;
  options: string[];
};

export type ClientQuestionPayload = {
  version: 1;
  title: string;
  questions: SharedClientQuestion[];
};

export type ClientAnswer = {
  questionId: string;
  question: string;
  text: string;
};

export type ClientAnswerPayload = {
  version: 1;
  answers: ClientAnswer[];
};

const MAX_TOKEN_LENGTH = 24000;
const MAX_QUESTIONS = 80;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function encodeBase64Url(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary)
    .replace(/\+/gu, "-")
    .replace(/\//gu, "_")
    .replace(/=+$/gu, "");
}

function decodeBase64Url(value: string): string {
  if (!value || value.length > MAX_TOKEN_LENGTH || !/^[\w-]+$/u.test(value)) {
    throw new Error("The shared code is invalid or too long.");
  }
  const base64 = value.replace(/-/gu, "+").replace(/_/gu, "/");
  const binary = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "="));
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function parseToken(value: string): unknown {
  try {
    return JSON.parse(decodeBase64Url(value)) as unknown;
  } catch (error) {
    throw new Error(
      error instanceof Error ? error.message : "The shared code is invalid.",
    );
  }
}

function isQuestion(value: unknown): value is SharedClientQuestion {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    value.id.length > 0 &&
    value.id.length <= 100 &&
    /^[a-z0-9][a-z0-9_-]*$/iu.test(value.id) &&
    typeof value.question === "string" &&
    value.question.trim().length > 0 &&
    value.question.length <= 5000 &&
    typeof value.required === "boolean" &&
    Array.isArray(value.options) &&
    value.options.length <= 30 &&
    value.options.every(
      (option) => typeof option === "string" && option.length <= 500,
    )
  );
}

function isQuestionList(value: unknown): value is SharedClientQuestion[] {
  return Array.isArray(value) && value.every(isQuestion);
}

function isAnswer(value: unknown): value is ClientAnswer {
  return (
    isRecord(value) &&
    typeof value.questionId === "string" &&
    value.questionId.length > 0 &&
    value.questionId.length <= 100 &&
    typeof value.question === "string" &&
    value.question.length > 0 &&
    value.question.length <= 5000 &&
    typeof value.text === "string" &&
    value.text.length > 0 &&
    value.text.length <= 5000
  );
}

function isAnswerList(value: unknown): value is ClientAnswer[] {
  return Array.isArray(value) && value.every(isAnswer);
}

export function createClientQuestionToken(
  title: string,
  questions: SharedClientQuestion[],
): string {
  if (!title.trim() || title.length > 240) {
    throw new Error("The brief title must be between 1 and 240 characters.");
  }
  if (
    questions.length === 0 ||
    questions.length > MAX_QUESTIONS ||
    !questions.every(isQuestion) ||
    new Set(questions.map((question) => question.id)).size !== questions.length
  ) {
    throw new Error("Add between 1 and 80 valid questions before sharing.");
  }
  const token = encodeBase64Url(
    JSON.stringify({ version: 1, title: title.trim(), questions }),
  );
  if (token.length > MAX_TOKEN_LENGTH) {
    throw new Error("The question set is too large to share in a link.");
  }
  return token;
}

export function parseClientQuestionToken(token: string): ClientQuestionPayload {
  const value = parseToken(token);
  if (!isRecord(value)) {
    throw new Error("This client-answer link contains invalid question data.");
  }
  const { title, questions } = value;
  if (
    value.version !== 1 ||
    typeof title !== "string" ||
    !title.trim() ||
    title.length > 240 ||
    !isQuestionList(questions) ||
    questions.length === 0 ||
    questions.length > MAX_QUESTIONS ||
    new Set(questions.map((question) => question.id)).size !== questions.length
  ) {
    throw new Error("This client-answer link contains invalid question data.");
  }
  return {
    version: 1,
    title,
    questions,
  };
}

export function createClientAnswerCode(answers: ClientAnswer[]): string {
  const normalized = answers
    .filter((answer) => answer.text.trim())
    .map((answer) => ({
      questionId: answer.questionId,
      question: answer.question,
      text: answer.text.trim(),
    }));
  if (
    normalized.length === 0 ||
    normalized.length > MAX_QUESTIONS ||
    !normalized.every(isAnswer) ||
    new Set(normalized.map((answer) => answer.questionId)).size !==
      normalized.length
  ) {
    throw new Error("Enter at least one valid answer before generating a code.");
  }
  const code = encodeBase64Url(
    JSON.stringify({ version: 1, answers: normalized }),
  );
  if (code.length > MAX_TOKEN_LENGTH) {
    throw new Error("The answers are too long to fit in a response code.");
  }
  return code;
}

export function parseClientAnswerCode(code: string): ClientAnswerPayload {
  const value = parseToken(code.trim());
  if (!isRecord(value)) {
    throw new Error("The response code does not contain valid answers.");
  }
  const { answers } = value;
  if (
    value.version !== 1 ||
    !isAnswerList(answers) ||
    answers.length === 0 ||
    answers.length > MAX_QUESTIONS ||
    new Set(answers.map((answer) => answer.questionId)).size !== answers.length
  ) {
    throw new Error("The response code does not contain valid answers.");
  }
  return {
    version: 1,
    answers,
  };
}

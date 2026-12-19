export type Readiness = "needs_answers" | "ready_with_defaults" | "ready";
export type FindingCategory = "confirmed" | "unclear" | "missing";
export type Priority = "high" | "medium" | "low";
export type ItemStatus = "Confirmed" | "To be confirmed";

export type ClarificationAnswer = {
  answer_id: string;
  question_id: string;
  question: string;
  text: string;
};

export type Evidence =
  | {
      source: "request";
      quote: string;
      occurrence: number;
    }
  | {
      source: "answer";
      answer_id: string;
      quote: string;
      occurrence: number;
    };

export type ConfirmedFinding = {
  id: string;
  title: string;
  detail: string;
  evidence: Evidence[];
  evidenceQuote: string;
};

export type OpenFinding = {
  id: string;
  title: string;
  detail: string;
  evidence: Evidence[];
  evidenceQuote: string;
  question_ids: string[];
};

export type ConditionalRequirement = {
  id: string;
  finding_id: string;
  condition: string;
  trigger: string;
  impact: string;
  evidenceQuote: string;
  question_ids: string[];
};

export type RequirementConflict = {
  id: string;
  finding_id: string;
  topic: string;
  explanation: string;
  evidenceQuote: string;
  conflictingEvidenceQuote: string;
  question_ids: string[];
};

export type ScopeExclusion = {
  id: string;
  finding_id: string;
  scope: string;
  evidenceQuote: string;
};

export type AnalysisQuestion = {
  id: string;
  finding_ids: string[];
  question: string;
  required: boolean;
  priority: Priority;
  options: string[];
  condition: string | null;
};

export type BriefItem = {
  label: string;
  value: string;
  finding_ids: string[];
  question_ids: string[];
};

export type AcceptanceCriterion = {
  check: string;
  status: ItemStatus;
  finding_ids: string[];
  question_ids: string[];
};

export type Deliverable = {
  title: string;
  detail: string;
  status: ItemStatus;
  finding_ids: string[];
  acceptance_criteria: AcceptanceCriterion[];
};

export type DeveloperDefault = {
  decision: string;
  default: string;
};

export type PromptScore = {
  clarity: number;
  completeness: number;
  specificity: number;
  feedback: string;
};

export type TechnicalDependency = {
  name: string;
  purpose: string;
  status: ItemStatus;
  finding_ids: string[];
  question_ids: string[];
};

export type HandoffDocumentation = {
  section: string;
  content: string;
  finding_ids: string[];
  question_ids: string[];
};

export type PromptAnalysis = {
  original_request: string;
  goal: string;
  readiness: Readiness;
  prompt_score: PromptScore | null;
  counts: {
    confirmed: number;
    unclear: number;
    missing: number;
  };
  confirmed: ConfirmedFinding[];
  unclear: OpenFinding[];
  missing: OpenFinding[];
  conditionals: ConditionalRequirement[];
  conflicts: RequirementConflict[];
  exclusions: ScopeExclusion[];
  questions: AnalysisQuestion[];
  brief: BriefItem[];
  deliverables: Deliverable[];
  technical_dependencies: TechnicalDependency[];
  handoff_documentation: HandoffDocumentation[];
  developer_defaults: DeveloperDefault[];
};

export type AnalysisHighlight = {
  text: string;
  occurrence: number;
  category: FindingCategory;
};

export type EvidenceRange = {
  start: number;
  end: number;
  category: FindingCategory;
};

export function isPromptAnalysis(
  value: unknown,
  clarificationAnswers: ClarificationAnswer[] = [],
): value is PromptAnalysis {
  if (!isRecord(value)) return false;
  const originalRequest = value.original_request;
  const readiness = value.readiness;
  const confirmed = value.confirmed;
  const unclear = value.unclear;
  const missing = value.missing;
  const questions = value.questions;
  const brief = value.brief;
  const deliverables = value.deliverables;
  const developerDefaults = value.developer_defaults;

  if (
    typeof originalRequest !== "string" ||
    !isNonEmptyString(value.goal) ||
    (readiness !== "needs_answers" &&
      readiness !== "ready_with_defaults" &&
      readiness !== "ready") ||
    !isRecord(value.counts) ||
    !Array.isArray(confirmed) ||
    !Array.isArray(unclear) ||
    !Array.isArray(missing) ||
    !Array.isArray(value.conditionals) ||
    !Array.isArray(value.conflicts) ||
    !Array.isArray(value.exclusions) ||
    !Array.isArray(questions) ||
    !Array.isArray(brief) ||
    !Array.isArray(deliverables) ||
    !Array.isArray(value.technical_dependencies) ||
    !Array.isArray(value.handoff_documentation) ||
    !Array.isArray(developerDefaults)
  ) {
    return false;
  }

  const promptScore = value.prompt_score;
  if (
    promptScore !== null &&
    (!isRecord(promptScore) ||
      !["clarity", "completeness", "specificity"].every((key) => {
        const score = promptScore[key];
        return (
          typeof score === "number" &&
          Number.isInteger(score) &&
          score >= 0 &&
          score <= 100
        );
      }) ||
      !isNonEmptyString(promptScore.feedback))
  ) {
    return false;
  }

  const answersById = new Map(
    clarificationAnswers.map((answer) => [answer.answer_id, answer.text]),
  );
  if (
    !confirmed.every((finding) =>
      isConfirmedFinding(finding, originalRequest, answersById),
    ) ||
    !unclear.every((finding) =>
      isOpenFinding(finding, originalRequest, answersById, true),
    ) ||
    !missing.every((finding) =>
      isOpenFinding(finding, originalRequest, answersById, false),
    ) ||
    !value.conditionals.every((item) =>
      isConditionalRequirement(item, originalRequest, answersById),
    ) ||
    !value.conflicts.every((item) =>
      isRequirementConflict(item, originalRequest, answersById),
    ) ||
    !value.exclusions.every((item) =>
      isScopeExclusion(item, originalRequest, answersById),
    ) ||
    !questions.every(isAnalysisQuestion) ||
    !brief.every(isBriefItem) ||
    !deliverables.every(isDeliverable) ||
    !value.technical_dependencies.every(isTechnicalDependency) ||
    !value.handoff_documentation.every(isHandoffDocumentation) ||
    !developerDefaults.every(isDeveloperDefault)
  ) {
    return false;
  }

  const countsMatch =
    value.counts.confirmed === confirmed.length &&
    value.counts.unclear === unclear.length &&
    value.counts.missing === missing.length;
  const findingIds = new Set<string>();
  const questionIds = new Set<string>();

  for (const finding of [...confirmed, ...unclear, ...missing]) {
    if (findingIds.has(finding.id)) return false;
    findingIds.add(finding.id);
  }
  for (const question of questions) {
    if (questionIds.has(question.id)) return false;
    questionIds.add(question.id);
  }

  const referencesExist =
    unclear.every(
      (finding) =>
        finding.question_ids.length > 0 &&
        finding.question_ids.every((id) => questionIds.has(id)),
    ) &&
    missing.every(
      (finding) =>
        finding.question_ids.length > 0 &&
        finding.question_ids.every((id) => questionIds.has(id)),
    ) &&
    questions.every(
      (question) =>
        question.finding_ids.length > 0 &&
        question.finding_ids.every((id) => findingIds.has(id)),
    ) &&
    value.conditionals.every(
      (item) =>
        findingIds.has((item as ConditionalRequirement).finding_id) &&
        (item as ConditionalRequirement).question_ids.every(
          (id) =>
            questionIds.has(id) &&
            questions.some(
              (question) =>
                question.id === id &&
                question.finding_ids.includes(
                  (item as ConditionalRequirement).finding_id,
                ),
            ),
        ),
    ) &&
    value.conflicts.every((item) =>
      unclear.some(
        (finding) =>
          finding.id === (item as RequirementConflict).finding_id &&
          finding.question_ids.length > 0 &&
          (item as RequirementConflict).question_ids.length > 0 &&
          (item as RequirementConflict).question_ids.every(
            (id) =>
              questionIds.has(id) &&
              questions.some(
                (question) =>
                  question.id === id &&
                  question.finding_ids.includes(finding.id),
              ),
          ),
      ),
    ) &&
    value.exclusions.every((item) =>
      findingIds.has((item as ScopeExclusion).finding_id),
    ) &&
    brief.every(
      (item) =>
        item.finding_ids.every((id) => findingIds.has(id)) &&
        item.question_ids.every((id) => questionIds.has(id)),
    ) &&
    deliverables.every(
      (item) =>
        item.finding_ids.every((id) => findingIds.has(id)) &&
        item.acceptance_criteria.every(
          (criterion) =>
            criterion.finding_ids.every((id) => findingIds.has(id)) &&
            criterion.question_ids.every((id) => questionIds.has(id)),
        ),
    );
  const supplementalReferencesExist =
    value.technical_dependencies.every(
      (item) =>
        (item as TechnicalDependency).finding_ids.every((id) =>
          findingIds.has(id),
        ) &&
        (item as TechnicalDependency).question_ids.every((id) =>
          questionIds.has(id),
        ),
    ) &&
    value.handoff_documentation.every(
      (item) =>
        (item as HandoffDocumentation).finding_ids.every((id) =>
          findingIds.has(id),
        ) &&
        (item as HandoffDocumentation).question_ids.every((id) =>
          questionIds.has(id),
        ),
    );
  const hasRequiredQuestions = questions.some((question) => question.required);

  return (
    countsMatch &&
    referencesExist &&
    supplementalReferencesExist &&
    (readiness === "needs_answers") === hasRequiredQuestions
  );
}

export function createEmptyPromptAnalysis(
  originalRequest: string,
): PromptAnalysis {
  return {
    original_request: originalRequest,
    goal: "A prompt is needed to prepare a project brief.",
    readiness: "needs_answers",
    prompt_score: {
      clarity: 0,
      completeness: 0,
      specificity: 0,
      feedback: "Add prompt text to receive a quality score.",
    },
    counts: { confirmed: 0, unclear: 0, missing: 1 },
    confirmed: [],
    unclear: [],
    missing: [
      {
        id: "prompt-text",
        title: "Prompt text is missing",
        detail:
          "Links are stored as references only, so their page contents are unavailable for analysis.",
        evidence: [],
        evidenceQuote: "",
        question_ids: ["prompt-text-needed"],
      },
    ],
    conditionals: [],
    conflicts: [],
    exclusions: [],
    questions: [
      {
        id: "prompt-text-needed",
        finding_ids: ["prompt-text"],
        question:
          "Can you paste the prompt text or upload a text-based PDF or DOCX?",
        required: true,
        priority: "high",
        options: [],
        condition: null,
      },
    ],
    brief: [
      {
        label: "Project scope",
        value: "To be confirmed after prompt text is provided.",
        finding_ids: ["prompt-text"],
        question_ids: ["prompt-text-needed"],
      },
    ],
    deliverables: [],
    technical_dependencies: [],
    handoff_documentation: [],
    developer_defaults: [],
  };
}

export function findHighlightRanges(
  text: string,
  highlights: AnalysisHighlight[],
): EvidenceRange[] {
  const ranges: EvidenceRange[] = [];

  for (const highlight of highlights) {
    const match = findNormalizedRange(
      text,
      highlight.text,
      highlight.occurrence,
    );
    if (match) {
      ranges.push({
        start: match.start,
        end: match.end,
        category: highlight.category,
      });
    }
  }

  ranges.sort(
    (left, right) => left.start - right.start || right.end - left.end,
  );

  return ranges.reduce<EvidenceRange[]>((merged, range) => {
    const previous = merged.at(-1);
    if (previous && range.start <= previous.end) {
      previous.end = Math.max(previous.end, range.end);
    } else {
      merged.push({ ...range });
    }
    return merged;
  }, []);
}

function findNormalizedRange(
  text: string,
  phrase: string,
  occurrence: number,
): { start: number; end: number } | null {
  const starts: number[] = [];
  const ends: number[] = [];
  let normalized = "";
  let whitespaceStart = -1;
  let whitespaceEnd = -1;

  for (let index = 0; index < text.length; index += 1) {
    if (/\s/u.test(text[index])) {
      if (normalized.length) {
        if (whitespaceStart < 0) whitespaceStart = index;
        whitespaceEnd = index + 1;
      }
      continue;
    }

    if (whitespaceStart >= 0) {
      normalized += " ";
      starts.push(whitespaceStart);
      ends.push(whitespaceEnd);
      whitespaceStart = -1;
      whitespaceEnd = -1;
    }
    normalized += text[index];
    starts.push(index);
    ends.push(index + 1);
  }

  const normalizedPhrase = phrase.replace(/\s+/gu, " ").trim();
  let searchFrom = 0;
  let found = -1;
  for (let current = 0; current < occurrence; current += 1) {
    found = normalized.indexOf(normalizedPhrase, searchFrom);
    if (found < 0) return null;
    searchFrom = found + normalizedPhrase.length;
  }

  return {
    start: starts[found],
    end: ends[found + normalizedPhrase.length - 1],
  };
}

function isConfirmedFinding(
  value: unknown,
  originalRequest: string,
  answers: Map<string, string>,
): value is ConfirmedFinding {
  return (
    isRecord(value) &&
    isFindingIdentity(value) &&
    isNonEmptyString(value.detail) &&
    isEvidenceQuote(value, originalRequest, answers) &&
    Array.isArray(value.evidence) &&
    value.evidence.length > 0 &&
    value.evidence.every((item) => isEvidence(item, originalRequest, answers))
  );
}

function isOpenFinding(
  value: unknown,
  originalRequest: string,
  answers: Map<string, string>,
  requiresEvidence: boolean,
): value is OpenFinding {
  return (
    isRecord(value) &&
    isFindingIdentity(value) &&
    isNonEmptyString(value.detail) &&
    (requiresEvidence
      ? isEvidenceQuote(value, originalRequest, answers)
      : value.evidenceQuote === "") &&
    Array.isArray(value.evidence) &&
    (requiresEvidence
      ? value.evidence.length > 0
      : value.evidence.length === 0) &&
    value.evidence.every((item) =>
      isEvidence(item, originalRequest, answers),
    ) &&
    isStringIdArray(value.question_ids)
  );
}

function isConditionalRequirement(
  value: unknown,
  originalRequest: string,
  answers: Map<string, string>,
): value is ConditionalRequirement {
  return (
    isRecord(value) &&
    isValidId(value.id) &&
    isValidId(value.finding_id) &&
    isNonEmptyString(value.condition) &&
    isNonEmptyString(value.trigger) &&
    isNonEmptyString(value.impact) &&
    isStringIdArray(value.question_ids) &&
    isSourceQuote(value.evidenceQuote, originalRequest, answers)
  );
}

function isRequirementConflict(
  value: unknown,
  originalRequest: string,
  answers: Map<string, string>,
): value is RequirementConflict {
  return (
    isRecord(value) &&
    isValidId(value.id) &&
    isValidId(value.finding_id) &&
    isNonEmptyString(value.topic) &&
    isNonEmptyString(value.explanation) &&
    isNonEmptyString(value.evidenceQuote) &&
    isNonEmptyString(value.conflictingEvidenceQuote) &&
    isStringIdArray(value.question_ids) &&
    normalizeWhitespace(value.evidenceQuote) !==
      normalizeWhitespace(value.conflictingEvidenceQuote) &&
    isSourceQuote(value.evidenceQuote, originalRequest, answers) &&
    isSourceQuote(value.conflictingEvidenceQuote, originalRequest, answers)
  );
}

function isScopeExclusion(
  value: unknown,
  originalRequest: string,
  answers: Map<string, string>,
): value is ScopeExclusion {
  return (
    isRecord(value) &&
    isValidId(value.id) &&
    isValidId(value.finding_id) &&
    isNonEmptyString(value.scope) &&
    isSourceQuote(value.evidenceQuote, originalRequest, answers)
  );
}

function isAnalysisQuestion(value: unknown): value is AnalysisQuestion {
  return (
    isRecord(value) &&
    isValidId(value.id) &&
    isStringIdArray(value.finding_ids) &&
    isNonEmptyString(value.question) &&
    typeof value.required === "boolean" &&
    typeof value.priority === "string" &&
    ["high", "medium", "low"].includes(value.priority) &&
    Array.isArray(value.options) &&
    value.options.every(isNonEmptyString) &&
    (value.condition === null || isNonEmptyString(value.condition))
  );
}

function isBriefItem(value: unknown): value is BriefItem {
  return (
    isRecord(value) &&
    isNonEmptyString(value.label) &&
    isNonEmptyString(value.value) &&
    isStringIdArray(value.finding_ids) &&
    isStringIdArray(value.question_ids)
  );
}

function isDeliverable(value: unknown): value is Deliverable {
  return (
    isRecord(value) &&
    isNonEmptyString(value.title) &&
    isNonEmptyString(value.detail) &&
    isItemStatus(value.status) &&
    isStringIdArray(value.finding_ids) &&
    Array.isArray(value.acceptance_criteria) &&
    value.acceptance_criteria.length > 0 &&
    value.acceptance_criteria.every(isAcceptanceCriterion)
  );
}

function isAcceptanceCriterion(value: unknown): value is AcceptanceCriterion {
  return (
    isRecord(value) &&
    isNonEmptyString(value.check) &&
    isItemStatus(value.status) &&
    isStringIdArray(value.finding_ids) &&
    isStringIdArray(value.question_ids)
  );
}

function isDeveloperDefault(value: unknown): value is DeveloperDefault {
  return (
    isRecord(value) &&
    isNonEmptyString(value.decision) &&
    isNonEmptyString(value.default)
  );
}

function isTechnicalDependency(value: unknown): value is TechnicalDependency {
  return (
    isRecord(value) &&
    isNonEmptyString(value.name) &&
    isNonEmptyString(value.purpose) &&
    isItemStatus(value.status) &&
    isStringIdArray(value.finding_ids) &&
    isStringIdArray(value.question_ids)
  );
}

function isHandoffDocumentation(value: unknown): value is HandoffDocumentation {
  return (
    isRecord(value) &&
    isNonEmptyString(value.section) &&
    isNonEmptyString(value.content) &&
    isStringIdArray(value.finding_ids) &&
    isStringIdArray(value.question_ids)
  );
}

function isFindingIdentity(
  value: Record<string, unknown>,
): value is Record<string, string> {
  return isValidId(value.id) && isNonEmptyString(value.title);
}

function isEvidence(
  value: unknown,
  originalRequest: string,
  answers: Map<string, string>,
): value is Evidence {
  if (
    !isRecord(value) ||
    !isNonEmptyString(value.quote) ||
    !isPositiveInteger(value.occurrence)
  ) {
    return false;
  }

  if (value.source === "request") {
    return (
      !("answer_id" in value) &&
      hasOccurrence(originalRequest, value.quote, value.occurrence)
    );
  }

  if (value.source === "answer" && isValidId(value.answer_id)) {
    const answerText = answers.get(value.answer_id);
    return Boolean(
      answerText && hasOccurrence(answerText, value.quote, value.occurrence),
    );
  }

  return false;
}

function isEvidenceQuote(
  value: unknown,
  originalRequest: string,
  answers: Map<string, string>,
): boolean {
  if (
    !isRecord(value) ||
    !isNonEmptyString(value.evidenceQuote) ||
    !Array.isArray(value.evidence)
  ) {
    return false;
  }
  return (
    value.evidence.some(
      (item) =>
        isRecord(item) &&
        item.quote === value.evidenceQuote &&
        isEvidence(item, originalRequest, answers),
    ) && isSourceQuote(value.evidenceQuote, originalRequest, answers)
  );
}

function isSourceQuote(
  quote: unknown,
  originalRequest: string,
  answers: Map<string, string>,
): quote is string {
  return (
    isNonEmptyString(quote) &&
    (hasNormalizedOccurrence(originalRequest, quote) ||
      [...answers.values()].some((text) =>
        hasNormalizedOccurrence(text, quote),
      ))
  );
}

function hasOccurrence(text: string, phrase: string, occurrence: number) {
  const normalizedText = text.replace(/\s+/gu, " ").trim();
  const normalizedPhrase = phrase.replace(/\s+/gu, " ").trim();
  let searchFrom = 0;
  let index = -1;
  for (let found = 0; found < occurrence; found += 1) {
    index = normalizedText.indexOf(normalizedPhrase, searchFrom);
    if (index === -1) return false;
    searchFrom = index + normalizedPhrase.length;
  }
  return true;
}

function hasNormalizedOccurrence(text: string, phrase: string): boolean {
  return normalizeWhitespace(text).includes(normalizeWhitespace(phrase));
}

function normalizeWhitespace(value: string): string {
  return value.replace(/\s+/gu, " ").trim();
}

function isStringIdArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(isValidId);
}

function isValidId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length <= 100 &&
    /^[a-z0-9][a-z0-9_-]*$/iu.test(value)
  );
}

function isItemStatus(value: unknown): value is ItemStatus {
  return value === "Confirmed" || value === "To be confirmed";
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && Boolean(value.trim());
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

import type { ReportData } from "../pages/Report";
import {
  isPromptAnalysis,
  type ClarificationAnswer,
} from "../../../shared/utils/promptReport";

const storageKey = "scopeseed-report-library-v1";
const maxSavedReports = 12;

export type SavedBrief = {
  id: string;
  title: string;
  savedAt: string;
  data: ReportData;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isAnswer(value: unknown): value is ClarificationAnswer {
  return (
    isRecord(value) &&
    typeof value.answer_id === "string" &&
    typeof value.question_id === "string" &&
    typeof value.question === "string" &&
    typeof value.text === "string"
  );
}

function isReportData(value: unknown): value is ReportData {
  return (
    isRecord(value) &&
    typeof value.requestText === "string" &&
    Array.isArray(value.references) &&
    value.references.every((reference) => typeof reference === "string") &&
    (typeof value.sourceFileName === "string" ||
      value.sourceFileName === null) &&
    Array.isArray(value.clarificationAnswers) &&
    value.clarificationAnswers.every(isAnswer) &&
    isPromptAnalysis(value.analysis, value.clarificationAnswers) &&
    value.analysis.original_request === value.requestText &&
    (value.analysisMode === undefined ||
      value.analysisMode === "ai" ||
      value.analysisMode === "rules")
  );
}

function isSavedBrief(value: unknown): value is SavedBrief {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    value.id.length > 0 &&
    typeof value.title === "string" &&
    value.title.length > 0 &&
    typeof value.savedAt === "string" &&
    !Number.isNaN(Date.parse(value.savedAt)) &&
    isReportData(value.data)
  );
}

export function readSavedBriefs(): SavedBrief[] {
  const raw = window.localStorage.getItem(storageKey);
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch {
    throw new Error("Saved briefs could not be read because the stored data is invalid.");
  }
  if (!Array.isArray(parsed) || !parsed.every(isSavedBrief)) {
    throw new Error("Saved briefs could not be read because their data is invalid.");
  }
  return parsed.slice(0, maxSavedReports);
}

export function writeSavedBriefs(briefs: SavedBrief[]) {
  window.localStorage.setItem(
    storageKey,
    JSON.stringify(briefs.slice(0, maxSavedReports)),
  );
}

export function createSavedBrief(data: ReportData): SavedBrief {
  const title =
    data.analysis.goal.trim().replace(/\s+/gu, " ").slice(0, 100) ||
    "Untitled project brief";
  return {
    id:
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `brief-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`,
    title,
    savedAt: new Date().toISOString(),
    data,
  };
}

export function reportDataSignature(data: ReportData): string {
  return JSON.stringify(data);
}

import type { ProjectExample } from "../../../shared/data/projectExamples";
import { isUsableSampleSnapshot } from "../../../shared/utils/sampleSnapshot";
import {
  isPromptAnalysis,
  type ClarificationAnswer,
  type PromptAnalysis,
} from "../../../shared/utils/promptReport";
import type {
  BriefDraft,
  ChangeRequest,
  ClientQuestion,
  DeliverableItem,
  HumanReviewItem,
  RequestDetails,
  WorkspaceProject,
} from "../../../shared/types/project";
import type { ClientWorkspaceState } from "./clientWorkspace";

const storageKey = "scopeseed-saved-briefs-v1";
const maxSavedBriefs = 30;

export interface SavedBriefSnapshot {
  id: string;
  title: string;
  savedAt: string;
  comparedToId: string | null;
  sourceAnalysis: PromptAnalysis;
  clarificationAnswers: ClarificationAnswer[];
  clientWorkspace: ClientWorkspaceState;
  requestDetails: RequestDetails;
  demoRequestStatus: "pending" | "accepted" | "declined" | "clarification";
  analysisResult: ProjectExample;
  project: WorkspaceProject;
  draftRequest: string;
  reviewedFindingIds: string[];
  briefDraft: BriefDraft;
  deliverables: DeliverableItem[];
  clientQuestions: ClientQuestion[];
  humanReviewItems: HumanReviewItem[];
  changeRequests: ChangeRequest[];
}

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isStringList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === "string");
const isAnswers = (value: unknown): value is ClarificationAnswer[] =>
  Array.isArray(value) &&
  value.every(
    (answer) =>
      isRecord(answer) &&
      typeof answer.answer_id === "string" &&
      typeof answer.question_id === "string" &&
      typeof answer.question === "string" &&
      typeof answer.text === "string",
  );

export function isSavedBriefSnapshot(
  value: unknown,
): value is SavedBriefSnapshot {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.title !== "string" ||
    typeof value.savedAt !== "string" ||
    (value.comparedToId !== null && typeof value.comparedToId !== "string") ||
    !isAnswers(value.clarificationAnswers) ||
    !isPromptAnalysis(value.sourceAnalysis, value.clarificationAnswers)
  ) {
    return false;
  }
  const sampleState = {
    version: 1,
    clientWorkspace: value.clientWorkspace,
    requestDetails: value.requestDetails,
    demoRequestStatus: value.demoRequestStatus,
    analysisResult: value.analysisResult,
    project: value.project,
    draftRequest: value.draftRequest,
    reviewedFindingIds: value.reviewedFindingIds,
    humanReviewItems: value.humanReviewItems,
    briefDraft: value.briefDraft,
    deliverables: value.deliverables,
    clientQuestions: value.clientQuestions,
    changeRequests: value.changeRequests,
  };
  return (
    isUsableSampleSnapshot(sampleState) &&
    isStringList(value.reviewedFindingIds) &&
    isStringList(value.humanReviewItems)
  );
}

export function readSavedBriefs(
  storage?: StorageLike,
): { briefs: SavedBriefSnapshot[]; error: string } {
  try {
    const target = storage ?? window.localStorage;
    const raw = target.getItem(storageKey);
    if (!raw) return { briefs: [], error: "" };
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return {
        briefs: [],
        error: "Saved brief data is invalid and was not loaded.",
      };
    }
    const briefs = parsed.filter(isSavedBriefSnapshot);
    return {
      briefs: briefs.slice(0, maxSavedBriefs),
      error:
        briefs.length === parsed.length
          ? ""
          : "Some saved briefs were skipped because their data was invalid.",
    };
  } catch {
    return {
      briefs: [],
      error: "Browser storage is unavailable; saved briefs cannot be loaded.",
    };
  }
}

export function writeSavedBriefs(
  briefs: SavedBriefSnapshot[],
  storage?: StorageLike,
): string {
  try {
    const target = storage ?? window.localStorage;
    target.setItem(storageKey, JSON.stringify(briefs.slice(0, maxSavedBriefs)));
    return "";
  } catch {
    return "Browser storage is unavailable or full; this brief could not be saved.";
  }
}

export function upsertSavedBrief(
  briefs: SavedBriefSnapshot[],
  snapshot: SavedBriefSnapshot,
): SavedBriefSnapshot[] {
  return [
    snapshot,
    ...briefs.filter((brief) => brief.id !== snapshot.id),
  ].slice(0, maxSavedBriefs);
}

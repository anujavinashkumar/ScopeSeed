import type { AcceptanceCriterion } from "../utils/promptReport";

export type WorkflowStage = "request" | "requirements" | "brief" | "review";

export interface WorkspaceProject {
  title: string;
  originalRequest: string;
  workflowStage: WorkflowStage;
  confirmedCount: number;
  unclearCount: number;
  missingCount: number;
  reviewStatus: "not-started" | "in-progress" | "complete";
}

export interface RequestDetails {
  title: string;
  clientName: string;
  clientEmail: string;
  references: string[];
}

export type BriefOrigin =
  | "source-confirmed"
  | "unclear"
  | "missing"
  | "out-of-scope"
  | "user-added"
  | "user-edited";

export interface BriefDraftSection {
  id: string;
  title: string;
  text: string;
  originalText: string;
  origin: BriefOrigin;
  findingId?: string;
}

export interface BriefDraft {
  projectTitle: string;
  originalProjectTitle: string;
  basedOnRequest: string;
  sections: BriefDraftSection[];
  userModified: boolean;
}

export type DeliverableOrigin =
  "to-be-confirmed" | "source-confirmed" | "user-added" | "user-edited";

export interface DeliverableItem {
  id: string;
  title: string;
  description: string;
  originalTitle: string;
  originalDescription: string;
  originalOrigin?: DeliverableOrigin;
  origin: DeliverableOrigin;
  checked: boolean;
  active: boolean;
  findingId?: string;
  acceptanceCriteria?: AcceptanceCriterion[];
  conflictWithExclusion?: boolean;
}

export type QuestionPriority = "high" | "medium" | "low" | "unassigned";

export type QuestionOrigin = "generated" | "user-added" | "user-edited";

export type QuestionResolution = "open" | "response-recorded" | "resolved";

export interface ClientQuestion {
  id: string;
  wording: string;
  originalWording: string;
  priority: QuestionPriority;
  category: string;
  explanation: string;
  options?: string[];
  origin: QuestionOrigin;
  findingId?: string;
  response: string;
  resolution: QuestionResolution;
  active: boolean;
}

export type HumanReviewItem =
  "requirements" | "brief" | "deliverables" | "unresolved";

export type ChangeRequestStatus =
  | "pending-review"
  | "accepted-for-inclusion"
  | "needs-clarification"
  | "not-included";

export interface ChangeRequest {
  id: string;
  description: string;
  reason: string;
  timing: string;
  status: ChangeRequestStatus;
  origin: "client" | "professional";
  createdInSession: true;
}

import type { RequestDetails } from "../../../shared/types/project";
import { demoClient } from "../data/demoClient";

export const sampleClientRequest = {
  source: "ananya-sample" as const,
  clientId: "sample-ananya",
  projectId: "sample-ananya-clothing",
  originalRequest: demoClient.request,
  details: { title: demoClient.project, clientName: demoClient.name, clientEmail: "", references: [] as string[] },
};

export interface ProfessionalRequestHandoff {
  source?: "ananya-sample";
  clientId?: string;
  projectId?: string;
  originalRequest: string;
  details: RequestDetails;
}

export interface ProfessionalDraft {
  request: string;
  details: RequestDetails;
  reference: string;
  sourceFileName: string | null;
}

// Scope drafts to the mounted project provider, without changing its real data.
// The stable state setter is the owner; unmounted providers can be collected.
const drafts = new WeakMap<object, Map<string, ProfessionalDraft>>();
const sampleReports = new WeakMap<object, { title: string; storageKey: string }>();

export function professionalDraftKey(handoff?: ProfessionalRequestHandoff) {
  return handoff
    ? JSON.stringify([handoff.source ?? "client", handoff.clientId, handoff.projectId, handoff.details.clientName, handoff.originalRequest])
    : "manual";
}

export function readProfessionalDraft(owner: object, key: string) {
  return drafts.get(owner)?.get(key);
}

export function saveProfessionalDraft(owner: object, key: string, draft: ProfessionalDraft) {
  let entries = drafts.get(owner);
  if (!entries) drafts.set(owner, (entries = new Map()));
  entries.set(key, draft);
}

export function completeSampleRequest(owner: object, request: string, title: string) {
  if (request !== demoClient.request) return false;
  sampleReports.set(owner, { title: title.trim() || demoClient.project, storageKey: `scopeseed-client-report-${crypto.randomUUID()}` });
  return true;
}

export function sampleRequestReport(owner: object) {
  return sampleReports.get(owner);
}

import { createContext } from "react";

export const SampleReportContext = createContext(false);
export const reportSections = [
  ["Analysis", "requirements"],
  ["Questions", "questions"],
  ["Project Brief", "brief"],
] as const;

export function sampleReportHref(section: string) {
  return `/workspace/projects?request=sample&section=${section}`;
}

export const SampleConversationContext = createContext<{
  questionsAsked: boolean;
  responsesVisible: boolean;
  pendingIds: string[];
  sendableIds: string[];
  askQuestions: (ids?: string[]) => void;
} | null>(null);

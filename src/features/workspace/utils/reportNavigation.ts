import { createContext } from "react";

export const SampleReportContext = createContext(false);
export const reportSections = [
  ["Requirements", "requirements"],
  ["Questions", "questions"],
  ["Project Brief", "brief"],
  ["Deliverables", "deliverables"],
  ["Review & Copy", "review"],
] as const;

export function sampleReportHref(section: string) {
  return `/workspace/projects?request=sample&section=${section}`;
}

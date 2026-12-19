import { useContext } from "react";
import { Link, useLocation, type LinkProps } from "react-router-dom";
import {
  SampleReportContext,
  reportSections,
  sampleReportHref,
} from "../utils/reportNavigation";
import { sampleClientRequest } from "../utils/professionalRequestHandoff";
import { useProject } from "../../../shared/context/ProjectContext";

export function ReportLink({ to, state, ...props }: LinkProps) {
  const sample = useContext(SampleReportContext);
  if (typeof to === "string") {
    to = to
      .replace("/workspace/deliverables", "/workspace/brief#deliverables")
      .replace("/workspace/review", "/workspace/brief#review")
      .replace("/workspace/responses", "/workspace/questions")
      .replace("/workspace/decisions", "/workspace/questions");
  }
  if (sample && typeof to === "string") {
    const section = to.split(/[?#]/)[0].replace("/workspace/", "");
    if (
      [
        ...reportSections.map(([, page]) => page),
        "responses",
        "changes",
      ].includes(section)
    ) {
      return (
        <Link
          {...props}
          to={
            sampleReportHref(section) +
            (to.includes("#") ? "#" + to.split("#")[1] : "")
          }
          state={state}
        />
      );
    }
    if (section === "analyze") {
      return (
        <Link
          {...props}
          to={to}
          state={{ professionalRequest: sampleClientRequest }}
        />
      );
    }
  }
  return <Link {...props} to={to} state={state} />;
}

export function ReportNavigation() {
  const { analysisResult } = useProject();
  const { pathname, search } = useLocation();
  const sample = useContext(SampleReportContext);
  if (!analysisResult) return null;
  const active = sample
    ? (new URLSearchParams(search).get("section") ?? "requirements")
    : pathname.split("/").pop();
  return (
    <nav className="workspace-sections" aria-label="Analysis report sections">
      {reportSections.map(([label, section]) => (
        <ReportLink
          key={section}
          to={`/workspace/${section}`}
          aria-current={
            active === section ||
            (section === "brief" &&
              ["review", "deliverables"].includes(active ?? ""))
              ? "page"
              : undefined
          }
        >
          {label}
        </ReportLink>
      ))}
    </nav>
  );
}

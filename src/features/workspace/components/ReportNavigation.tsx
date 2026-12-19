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

import { useWorkingIdentity } from "../hooks/useWorkingIdentity";
import { demoClient } from "../data/demoClient";
import "../styles/analysis-workspace.css";

export function ReportNavigation() {
  const { analysisResult, changeRequests, project, requestDetails, isSample } = useProject();
  const { role } = useWorkingIdentity();
  const { pathname, search } = useLocation();
  const sample = useContext(SampleReportContext);
  if (!analysisResult) return null;
  const active = sample
    ? (new URLSearchParams(search).get("section") ?? "requirements")
    : pathname.split("/").pop();
  const sections = role === "freelancer" ? [...reportSections, ["Change Requests", "changes"] as const] : reportSections;
  const pending = changeRequests.filter(request => request.status === "pending-review").length;
  const clientName = requestDetails.clientName || "Client name unavailable";
  return (
    <>
    {role === "freelancer" && !sample && <header className="client-request-header" aria-label="Client request">
      <span className="professional-client-avatar" aria-hidden="true">{clientName.split(/\s+/).map(part => part[0]).slice(0, 2).join("")}</span>
      <div className="client-request-information"><h1>{project?.title || analysisResult.title}</h1>
        <p className="client-request-meta"><span>{clientName}</span><span>{isSample && requestDetails.clientName === demoClient.name ? demoClient.mobile : "Mobile not supplied"}</span><span>{project?.reviewStatus.replaceAll("-", " ")}</span>{isSample && <span className="professional-demo-badge">Demo</span>}</p>
      </div><Link className="workspace-secondary-action client-request-changes" to="/workspace/projects">Change Client</Link>
    </header>}
    <nav className="workspace-sections" aria-label="Analysis report sections">
      {sections.map(([label, section]) => (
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
          {label}{section === "changes" && pending > 0 && <span className="report-pending-count" aria-label={`${pending} pending`}>{pending}</span>}
        </ReportLink>
      ))}
    </nav>
    </>
  );
}

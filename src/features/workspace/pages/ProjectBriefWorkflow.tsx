import { lazy, Suspense, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { ProjectBrief } from "./ProjectBrief";
import { ReportLink, ReportNavigation } from "../components/ReportNavigation";
import { useProject } from "../../../shared/context/ProjectContext";
import { RoutePending } from "../../../shared/components/RoutePending";
import "../styles/brief-workflow.css";

const ChangeRequests = lazy(() => import("./ChangeRequests").then(m => ({ default: m.ChangeRequests })));

const Deliverables = lazy(() =>
  import("./Deliverables").then((m) => ({ default: m.Deliverables })),
);
const ReviewAndCopy = lazy(() =>
  import("./ReviewAndCopy").then((m) => ({ default: m.ReviewAndCopy })),
);

function BriefTool({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  const { hash } = useLocation();
  const selected = hash === `#${id}`;
  const [opened, setOpened] = useState(selected);
  return (
    <details
      className="brief-tool"
      id={id}
      open={selected || undefined}
      onToggle={(event) => {
        if (event.currentTarget.open) setOpened(true);
      }}
    >
      <summary>{title}</summary>
      {(opened || selected) && (
        <Suspense fallback={<RoutePending />}>{children}</Suspense>
      )}
    </details>
  );
}

export function ProjectBriefWorkflow() {
  const { analysisResult } = useProject();
  if (!analysisResult)
    return (
      <section>
        <h1>Analyze a request first</h1>
        <ReportLink to="/workspace/analyze">Analyze Request</ReportLink>
      </section>
    );
  return (
    <div className="brief-workflow-page">
      <ReportNavigation />
      <ProjectBrief embedded />
      <BriefTool id="deliverables" title="Deliverables">
        <Deliverables embedded />
      </BriefTool>
      <BriefTool id="changes" title="Change requests"><ChangeRequests embedded /></BriefTool>
      <BriefTool id="review" title="Human review and copy">
        <ReviewAndCopy embedded />
      </BriefTool>
    </div>
  );
}

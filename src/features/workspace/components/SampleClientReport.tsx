import { lazy, Suspense, useEffect, useRef } from "react";
import { ProjectProvider, useProject } from "../../../shared/context/ProjectContext";
import { demoClient, demoClientExample } from "../data/demoClient";
import { SampleReportContext } from "../utils/reportNavigation";
import { ReportLink, ReportNavigation } from "./ReportNavigation";

const RequirementReview = lazy(() => import("../pages/RequirementReview").then((m) => ({ default: m.RequirementReview })));
const ClientQuestions = lazy(() => import("../pages/ClientQuestions").then((m) => ({ default: m.ClientQuestions })));
const ProjectBrief = lazy(() => import("../pages/ProjectBrief").then((m) => ({ default: m.ProjectBrief })));
const Deliverables = lazy(() => import("../pages/Deliverables").then((m) => ({ default: m.Deliverables })));
const ReviewAndCopy = lazy(() => import("../pages/ReviewAndCopy").then((m) => ({ default: m.ReviewAndCopy })));

function SampleClientConnection() {
  const { requestDetails, project, clientWorkspace, setClientWorkspace, setRequestDetails } = useProject();
  const initialized = useRef(false);
  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    if (!requestDetails.clientName) setRequestDetails({ title: project?.title ?? demoClient.project, clientName: demoClient.name, clientEmail: "", references: [] });
    if (!clientWorkspace.connected) setClientWorkspace({ ...clientWorkspace, connected: true });
    // No canned answers, changes, authenticated identity, or real project mutations.
  }, [requestDetails.clientName, project?.title, clientWorkspace, setClientWorkspace, setRequestDetails]);
  return null;
}

function SampleResponses({ changes }: { changes: boolean }) {
  const { clientQuestions } = useProject();
  const responses = clientQuestions.filter((question) => question.response.trim());
  return <section>
    <ReportNavigation />
    <h2>{changes ? "Sample changes" : "Recorded sample responses"}</h2>
    {changes ? <p>No changes recorded for this sample request.</p> : responses.length ? responses.map((question) => <article className="professional-response" key={question.id}><h3>{question.wording}</h3><p>{question.response}</p></article>) : <p>No client responses recorded.</p>}
  </section>;
}

export function SampleClientReport({ report, section }: { report: { title: string; storageKey: string }; section: string }) {
  return <ProjectProvider key={report.storageKey} initialExample={{ ...demoClientExample, title: report.title }} sampleStorageKey={report.storageKey}>
    <SampleReportContext.Provider value={true}>
      <SampleClientConnection />
      <p className="freelancer-note">Predefined sample analysis · {demoClient.name}. No live AI call or real client message is made. Your account and real project are unchanged.</p>
      <div className="workspace-inline-actions">
        <ReportLink to="/workspace/responses">Client responses</ReportLink>
        <ReportLink to="/workspace/changes">Client changes</ReportLink>
      </div>
      <Suspense fallback={<p role="status">Loading sample report…</p>}>
        {section === "questions" ? <ClientQuestions /> : section === "brief" ? <ProjectBrief /> : section === "deliverables" ? <Deliverables /> : section === "review" ? <ReviewAndCopy /> : section === "responses" || section === "changes" ? <SampleResponses changes={section === "changes"} /> : <RequirementReview />}
      </Suspense>
    </SampleReportContext.Provider>
  </ProjectProvider>;
}

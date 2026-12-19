import { Fragment, lazy, Suspense, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { ProjectProvider, useProject } from "../../../shared/context/ProjectContext";
import { demoClient, demoClientAnswers, demoClientExample } from "../data/demoClient";
import { SampleConversationContext, SampleReportContext } from "../utils/reportNavigation";
import { recordSampleResponses } from "../utils/sampleConversation";
import { ReportLink, ReportNavigation } from "./ReportNavigation";

const RequirementReview = lazy(() => import("../pages/RequirementReview").then((m) => ({ default: m.RequirementReview })));
const ClientQuestions = lazy(() => import("../pages/ClientQuestions").then((m) => ({ default: m.ClientQuestions })));
const ProjectBrief = lazy(() => import("../pages/ProjectBriefWorkflow").then((m) => ({ default: m.ProjectBriefWorkflow })));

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

export function SampleClientReport({ report, section, compact = false }: { report: { title: string; storageKey: string }; section: string; compact?: boolean }) {
  const Container = compact ? "div" : Fragment;
  return <ProjectProvider key={report.storageKey} initialExample={{ ...demoClientExample, title: report.title }} sampleStorageKey={report.storageKey}>
    <SampleReportContext.Provider value={true}>
      <SampleConversation storageKey={report.storageKey}>
      <SampleClientConnection />
      <Container {...(compact ? { className: "client-request-detail" } : {})}>
      {compact ? (
        <SampleRequestHeader title={report.title} section={section} analyzed />
      ) : <>
        <p className="freelancer-note">Predefined sample analysis · {demoClient.name}. No live AI call or real client message is made. Your account and real project are unchanged.</p>
        <div className="workspace-inline-actions">
          <ReportLink to="/workspace/changes">Client changes</ReportLink>
        </div>
      </>}
      <Suspense fallback={<p role="status">Loading sample report…</p>}>
        {["questions", "responses"].includes(section) ? <ClientQuestions /> : ["brief", "deliverables", "review"].includes(section) ? <ProjectBrief /> : section === "responses" || section === "changes" ? <SampleResponses changes={section === "changes"} /> : <RequirementReview />}
      </Suspense>
      </Container>
      </SampleConversation>
    </SampleReportContext.Provider>
  </ProjectProvider>;
}

export function SampleRequestHeader({ title, section, analyzed = false }: { title: string; section?: string; analyzed?: boolean }) {
  const conversation = useContext(SampleConversationContext);
  return (
        <header className="client-request-header" aria-label="Client request">
          <ReportLink className="client-request-back" to="/workspace/projects" aria-label="Back to Clients" title="Back to Clients">
            <ArrowLeft size={20} aria-hidden="true" />
          </ReportLink>
          <span className="professional-client-avatar" aria-hidden="true">AS</span>
          <div className="client-request-information">
            <div className="client-request-name">
              <strong>{demoClient.name}</strong>
              <span className="professional-demo-badge" title="Simulated request; no live AI or client messages" aria-label="Demo: simulated request, no live AI or client messages">Demo</span>
            </div>
            <h1>{title}</h1>
            <p className="client-request-meta">
              <span><span className="sr-only">Mobile: </span>{demoClient.mobile}</span>
              <span><span className="sr-only">Request status: </span>{analyzed ? conversation?.responsesVisible ? "Responses recorded" : conversation?.questionsAsked ? "Questions asked" : "Analysis ready" : demoClient.status}</span>
            </p>
          </div>
          {analyzed && <ReportLink className="workspace-secondary-action client-request-changes" to="/workspace/changes" aria-current={section === "changes" ? "page" : undefined}>
            Client Changes
          </ReportLink>}
        </header>
  );
}

function SampleConversation({ storageKey, children }: { storageKey: string; children: ReactNode }) {
  const { clientQuestions, setClientQuestions, clientWorkspace, setClientWorkspace } = useProject();
  const responsesVisible = clientWorkspace.answersSubmitted || clientQuestions.some(question => question.response.trim());
  const [questionsAsked, setQuestionsAsked] = useState(() => {
    try { return responsesVisible || sessionStorage.getItem(`${storageKey}:questions-asked`) === "true"; }
    catch { return responsesVisible; }
  });
  function askQuestions() {
    setQuestionsAsked(true);
    try { sessionStorage.setItem(`${storageKey}:questions-asked`, "true"); } catch { /* Keep working in memory. */ }
  }
  function showResponses() {
    if (!questionsAsked) return;
    const updated = recordSampleResponses(clientQuestions, demoClientAnswers, questionsAsked);
    setClientQuestions(updated);
    setClientWorkspace({ ...clientWorkspace, answersSubmitted: true });
    return updated.find(question => question.active && question.response.trim())?.id;
  }
  return <SampleConversationContext.Provider value={{ questionsAsked, responsesVisible, askQuestions, showResponses }}>{children}</SampleConversationContext.Provider>;
}

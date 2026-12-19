import { Fragment, lazy, Suspense, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ProjectProvider, useProject } from "../../../shared/context/ProjectContext";
import { demoClient, demoClientExample } from "../data/demoClient";
import { SampleConversationContext, SampleReportContext } from "../utils/reportNavigation";
import { recordSampleResponses, sampleDemoAnswers } from "../utils/sampleConversation";
import { ReportLink } from "./ReportNavigation";

const ChangeRequests = lazy(() => import("../pages/ChangeRequests").then(m => ({ default: m.ChangeRequests })));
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
        {["questions", "responses"].includes(section) ? <ClientQuestions /> : ["brief", "deliverables", "review"].includes(section) ? <ProjectBrief /> : section === "changes" ? <ChangeRequests /> : <RequirementReview />}
      </Suspense>
      </Container>
      </SampleConversation>
    </SampleReportContext.Provider>
  </ProjectProvider>;
}

export function SampleRequestHeader({ title, analyzed = false }: { title: string; section?: string; analyzed?: boolean }) {
  const conversation = useContext(SampleConversationContext);
  return (
        <header className="client-request-header" aria-label="Client request">
          <span className="professional-client-avatar" aria-hidden="true">AS</span>
          <div className="client-request-information">
            <h1>{title}</h1>
            <div className="client-request-name">
              <strong>{demoClient.name}</strong>
              <span className="professional-demo-badge" title="Simulated request; no live AI or client messages" aria-label="Demo: simulated request, no live AI or client messages">Demo</span>
            </div>
            <p className="client-request-meta">
              <span><span className="sr-only">Mobile: </span>{demoClient.mobile}</span>
              <span><span className="sr-only">Request status: </span>{analyzed ? conversation?.responsesVisible ? "Responses recorded" : conversation?.questionsAsked ? "Questions asked" : "Analysis ready" : demoClient.status}</span>
            </p>
          </div>
          <ReportLink className="workspace-secondary-action client-request-changes" to="/workspace/projects">Change Client</ReportLink>
        </header>
  );
}

type PendingReply = { id: string; wording: string; due: number };
const pendingReplies = new Map<string, PendingReply[]>();

function SampleConversation({ storageKey, children }: { storageKey: string; children: ReactNode }) {
  const { clientQuestions, setClientQuestions } = useProject();
  const [pending, setPending] = useState<PendingReply[]>(() => {
    try { return pendingReplies.get(storageKey) ?? JSON.parse(sessionStorage.getItem(`${storageKey}:pending`) || "[]"); }
    catch { return pendingReplies.get(storageKey) ?? []; }
  });
  const responsesVisible = clientQuestions.some(question => question.response.trim());
  const questionsAsked = responsesVisible || pending.length > 0;
  useEffect(() => {
    pendingReplies.set(storageKey, pending);
    try { sessionStorage.setItem(`${storageKey}:pending`, JSON.stringify(pending)); } catch { /* In-memory fallback. */ }
    if (!pending.length) return;
    const timer = window.setTimeout(() => {
      const due = pending.filter(item => item.due <= Date.now());
      const eligible = clientQuestions.filter(question => due.some(item => item.id === question.id && item.wording === question.wording));
      const replies = recordSampleResponses(eligible, sampleDemoAnswers, true);
      setClientQuestions(clientQuestions.map(question => replies.find(reply => reply.id === question.id) ?? question));
      setPending(pending.filter(item => !due.includes(item)));
    }, Math.max(0, Math.min(...pending.map(item => item.due)) - Date.now()));
    return () => window.clearTimeout(timer);
  }, [pending, storageKey, clientQuestions, setClientQuestions]);
  function askQuestions(ids?: string[]) {
    const sendable = recordSampleResponses(clientQuestions, sampleDemoAnswers, true);
    setPending(current => [...current, ...clientQuestions.filter(question =>
      (!ids || ids.includes(question.id)) && !question.response.trim() &&
      !current.some(item => item.id === question.id) &&
      sendable.some(reply => reply.id === question.id && reply.response.trim())
    ).map(question => ({ id: question.id, wording: question.wording, due: Date.now() + 3000 }))]);
  }
  return <SampleConversationContext.Provider value={{ questionsAsked, responsesVisible, pendingIds: pending.map(item => item.id), sendableIds: recordSampleResponses(clientQuestions, sampleDemoAnswers, true).filter((reply, index) => reply.response.trim() && !clientQuestions[index].response.trim()).map(reply => reply.id), askQuestions }}>{children}</SampleConversationContext.Provider>;
}

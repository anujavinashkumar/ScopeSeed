import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useProject } from "../../../shared/context/ProjectContext";
import { useWorkspacePreferences } from "../../../shared/context/PreferencesContext";
import { useWorkingIdentity } from "../hooks/useWorkingIdentity";
import { FreelancerReanalysis } from "./FreelancerWorkspace";
import { demoFreelancer } from "../utils/clientWorkspace";
import "../styles/professional.css";

export function ProfessionalWorkspace() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { preferences } = useWorkspacePreferences();
  const { can } = useWorkingIdentity();
  const { project, analysisResult, requestDetails, clientQuestions, clientWorkspace, changeRequests, isSample, setDraftRequest } = useProject();
  const [search, setSearch] = useState("");
  const [copyStatus, setCopyStatus] = useState("");
  const questions = clientQuestions.filter(q => q.active);
  const responses = questions.filter(q => q.response.trim());
  const awaiting = questions.length - responses.length;
  const pending = changeRequests.filter(c => c.status === "pending-review" || c.status === "needs-clarification").length;
  const client = requestDetails.clientName || (isSample ? "Sample client" : "Client name not supplied");
  const clients = pathname.endsWith("/projects");
  const answers = pathname.endsWith("/responses");
  const matches = `${client} ${project?.title ?? ""} ${project?.reviewStatus ?? ""}`.toLowerCase().includes(search.trim().toLowerCase());
  function analyzeRequest() {
    if (!project || !can("editOwnRequest")) return;
    setDraftRequest(project.originalRequest);
    navigate("/workspace/analyze", { state: { analyzeRequestOnce: crypto.randomUUID(), originalRequest: project.originalRequest } });
  }
  return <div className="professional-workspace">
    <header className="freelancer-heading">
      <div><h1>{clients ? "Clients" : answers ? "Responses" : preferences.displayName ? `Welcome, ${preferences.displayName}` : "Your project desk"}</h1>
        <p>{clients ? "The client and request available in this workspace." : answers ? "Review recorded answers before updating the scope." : "Keep your current analysis and next decisions in view."}</p></div>
      {!answers && <Link className="workspace-new-button" to="/workspace/analyze">Analyze a request</Link>}
    </header>
    {!clients && !answers && <>
      <section aria-label="Available project counts" className="professional-counts">
        <div><strong>{analysisResult ? 1 : 0}</strong><span>{isSample ? "Prepared sample analysis" : "Current successful analysis"}</span></div>
        <div><strong>{isSample ? Number(clientWorkspace.connected) : "—"}</strong><span>{isSample ? "Demo client connection" : "Client connections unavailable"}</span></div>
        <div><strong>{awaiting}</strong><span>Questions awaiting answers</span></div>
        <div><strong>{responses.length}</strong><span>Recorded responses</span></div>
      </section>
      <p className="freelancer-note">Current project only. Lifetime totals, unread status and analysis history are not supplied.</p>
      <section className="client-section"><h2>Developer connection code</h2>
        {isSample ? <><p>Sample code only: <code>{demoFreelancer.code}</code></p><button type="button" className="workspace-secondary-action" onClick={async () => {
          try { await navigator.clipboard.writeText(demoFreelancer.code); setCopyStatus("Demo code copied."); }
          catch { setCopyStatus("Clipboard unavailable. Select and copy the code above."); }
        }}>Copy demo code</button><p role="status">{copyStatus}</p></> : <p>A backend-issued connection code is not available.</p>}
      </section>
    </>}
    {answers ? <>
      <section className="client-section"><h2>Current recorded answers</h2><p>Clarification round and delivery timestamps are not supplied. These answers belong to the current project.</p>
        {responses.length ? responses.map(q => <article className="professional-response" key={q.id}><h3>{q.wording}</h3><p>{q.response}</p><small>{q.resolution === "resolved" ? "Reviewed and resolved" : "Awaiting review"}</small></article>) : <p>No responses recorded yet. <Link to="/workspace/questions">Review questions</Link></p>}
      </section>
      {can("editProfessionalBrief") && <FreelancerReanalysis />}
      <Link to="/workspace/brief" className="workspace-secondary-action">Continue to documents</Link>
    </> : <>
      {clients && <label className="professional-search">Search client or project<input type="search" value={search} onChange={e => setSearch(e.target.value)} /></label>}
      <section className="client-section"><h2>{clients ? "Available client request" : "Current analysis"}</h2>
        {project && matches ? <>
          <div className="professional-client-table"><table><thead><tr><th>Client</th><th>Mobile</th><th>Project</th><th>Status</th><th>Activity</th></tr></thead><tbody><tr>
            <td data-label="Client">{client}</td><td data-label="Mobile">Not supplied</td><td data-label="Project">{project.title}</td><td data-label="Status">{project.reviewStatus}</td><td data-label="Activity">{responses.length} recorded answers; {pending} pending changes</td>
          </tr></tbody></table></div>
          {clients ? <><h3>Original requirement</h3><pre className="professional-source">{project.originalRequest}</pre>
            {can("editOwnRequest") && <button type="button" className="workspace-new-button" onClick={analyzeRequest}>{isSample ? "Review sample requirement" : "Analyze Requirement"}</button>}
            {isSample && <p className="freelancer-note">Demo uses prepared findings only. Custom sample requests remain pending review.</p>}</> : <Link className="workspace-secondary-action" to="/workspace/requirements">Continue review</Link>}
        </> : <p>{project ? "No matching client or project. Try a different search." : "No request yet. Analyze a message independently; a client connection is optional."}</p>}
      </section>
      {!clients && project && <section className="client-section"><h2>Pending actions</h2><ul className="client-next">
        {awaiting > 0 && <li><Link to="/workspace/questions">Review {awaiting} unanswered questions</Link></li>}
        {responses.length > 0 && <li><Link to="/workspace/responses">Review {responses.length} recorded answers</Link></li>}
        {pending > 0 && <li><Link to="/workspace/changes">Review {pending} proposed changes</Link></li>}
        <li><Link to="/workspace/review">Review and copy your documents</Link></li>
      </ul></section>}
    </>}
  </div>;
}

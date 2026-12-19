import { useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useProject } from "../../../shared/context/ProjectContext";
import { useWorkspacePreferences } from "../../../shared/context/PreferencesContext";
import { useWorkingIdentity } from "../hooks/useWorkingIdentity";
import { FreelancerReanalysis } from "./FreelancerWorkspace";
import { ClientSharing } from "./ClientSharing";
import { demoFreelancer } from "../utils/clientWorkspace";
import { demoClient } from "../data/demoClient";
import { sampleClientRequest, sampleRequestReport } from "../utils/professionalRequestHandoff";
import { useWorkspaceMode } from "../context/WorkspaceModeContext";
import { SampleClientReport } from "./SampleClientReport";
import "../styles/professional.css";

export function ProfessionalWorkspace() {
  const { pathname, search: routeSearch } = useLocation();
  const navigate = useNavigate();
  const { preferences } = useWorkspacePreferences();
  const { can, role } = useWorkingIdentity();
  const { mode, setMode } = useWorkspaceMode();
  const sampleDetailsOnly = (role === "freelancer" || role === "developer") && !mode;
  const {
    project,
    analysisResult,
    requestDetails,
    clientQuestions,
    clientWorkspace,
    changeRequests,
    isSample,
    demoRequestStatus,
    setDraftRequest,
  } = useProject();
  const [search, setSearch] = useState("");
  const [copyStatus, setCopyStatus] = useState("");
  const questions = clientQuestions.filter((question) => question.active);
  const responses = clientQuestions.filter((question) =>
    question.response.trim(),
  );
  const awaiting = questions.filter(
    (question) => !question.response.trim(),
  ).length;
  const client = requestDetails.clientName || (isSample ? "Sample client" : "");
  const isDemoClient = isSample && client === demoClient.name;
  const mobile = isDemoClient ? demoClient.mobile : "Not supplied";
  const clients = pathname.endsWith("/projects");
  const answers = pathname.endsWith("/responses");
  const history = pathname.endsWith("/history");
  const request = new URLSearchParams(routeSearch).get("request");
  const sampleSelected = sampleDetailsOnly && request === "sample";
  const selected = request === "current" || sampleSelected;
  const sampleSection = new URLSearchParams(routeSearch).get("section") ?? "requirements";
  const sampleReport = sampleRequestReport(setDraftRequest);
  const matches = `${client} ${mobile} ${project?.title ?? ""}`
    .toLowerCase()
    .includes(search.trim().toLowerCase());
  const availableRequest = Boolean(project && (isSample || client));
  function analyzeRequest() {
    if (!project || !can("editOwnRequest")) return;
    navigate("/workspace/analyze", {
      state: {
        professionalRequest: {
          originalRequest: project.originalRequest,
          details: {
            ...requestDetails,
            title: project.title,
            clientName: client,
          },
        },
      },
    });
  }
  if (clients)
    return (
      <div className="professional-workspace">
        {!selected ? (
          <>
            <h1>Clients</h1>
            <label className="professional-search">
              Search client or project
              <input
                type="search"
                placeholder="Client name, mobile or project"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
            {availableRequest && matches ? (
              <div className="professional-client-table">
                <table>
                  <thead>
                    <tr>
                      <th>Client</th>
                      <th>Mobile</th>
                      <th>Project</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td data-label="Client">
                        <div className="professional-client-identity">
                          {isDemoClient && (
                            <span
                              className="professional-client-avatar"
                              aria-hidden="true"
                            >
                              AS
                            </span>
                          )}
                          <div>
                            <strong>{client}</strong>
                            {isDemoClient && (
                              <span className="professional-demo-badge">
                                Demo Client
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td data-label="Mobile">{mobile}</td>
                      <td data-label="Project">{project?.title}</td>
                      <td data-label="Status">
                        {isDemoClient
                          ? demoRequestStatus === "pending"
                            ? demoClient.status
                            : demoRequestStatus
                          : project?.reviewStatus}
                      </td>
                      <td data-label="Action">
                        <Link
                          className="workspace-secondary-action"
                          to="/workspace/projects?request=current"
                        >
                          View
                        </Link>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            ) : (
              <p>
                {availableRequest
                  ? "No matching requests."
                  : "No client requests available."}
              </p>
            )}
            {!isSample &&
              `${demoClient.name} ${demoClient.mobile} ${demoClient.project}`
                .toLowerCase()
                .includes(search.trim().toLowerCase()) && (
                <section
                  aria-label="Demo client"
                  className="professional-demo-section"
                >
                  <h2>Try the demo client</h2>
                  <p>
                    {sampleDetailsOnly
                      ? "Sample data only. View the client project details; your real project stays unchanged."
                      : "Sample data only. Opens an isolated workspace; your real project stays unchanged."}
                  </p>
                  <div className="professional-client-table">
                    <table>
                      <thead>
                        <tr>
                          <th>Client</th>
                          <th>Mobile</th>
                          <th>Project</th>
                          <th>Status</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td data-label="Client">
                            <div className="professional-client-identity">
                              <span
                                className="professional-client-avatar"
                                aria-hidden="true"
                              >
                                AS
                              </span>
                              <div>
                                <strong>{demoClient.name}</strong>
                                <span className="professional-demo-badge">
                                  Demo Client
                                </span>
                              </div>
                            </div>
                          </td>
                          <td data-label="Mobile">{demoClient.mobile}</td>
                          <td data-label="Project">{demoClient.project}</td>
                          <td data-label="Status">{demoClient.status}</td>
                          <td data-label="Action">
                            <button
                              type="button"
                              className="workspace-secondary-action"
                              onClick={() => {
                                if (sampleDetailsOnly) {
                                  navigate("/workspace/projects?request=sample");
                                } else {
                                  setMode({ kind: "demo", role });
                                  navigate("/workspace/projects?request=current");
                                }
                              }}
                            >
                              View
                            </button>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </section>
              )}
          </>
        ) : sampleSelected ? (
          <>
            <Link className="workspace-secondary-action" to="/workspace/projects">
              Back to Clients
            </Link>
            <h1>{demoClient.project}</h1>
            <p>{demoClient.name} | {demoClient.mobile} | {demoClient.status}</p>
            <span className="professional-demo-badge">Demo Client</span>
            {sampleReport ? <SampleClientReport report={sampleReport} section={sampleSection} /> : <>
              <nav className="workspace-sections" aria-label="Client request sections">
                {["Requirements", "Questions", "Responses", "Changes"].map((label) => (
                  <Link key={label} to={`/workspace/projects?request=sample&section=${label.toLowerCase()}`} aria-current={sampleSection === label.toLowerCase() ? "page" : undefined}>
                    {label}
                  </Link>
                ))}
              </nav>
              {sampleSection === "requirements" ? <>
                <h2>Original requirements</h2>
                <pre className="professional-source">{demoClient.request}</pre>
                <button type="button" className="workspace-new-button" onClick={() => navigate("/workspace/analyze", { state: { professionalRequest: sampleClientRequest } })}>
                  Analyze Request
                </button>
                <p className="freelancer-note">Sample client request. Your account and real projects stay unchanged.</p>
              </> : <p>{sampleSection === "questions" ? "Analyze this request before reviewing clarification questions." : sampleSection === "responses" ? "No client responses recorded." : "No changes recorded for this sample request."}</p>}
            </>}
          </>
        ) : project && availableRequest ? (
          <>
            <div className="professional-section-heading">
              <h2>Original requirements</h2>
              {can("editOwnRequest") && (
                <button
                  type="button"
                  className="workspace-new-button"
                  onClick={analyzeRequest}
                >
                  Analyze Request
                </button>
              )}
            </div>
            <pre className="professional-source">{project.originalRequest}</pre>
            {requestDetails.references.length > 0 && (
              <section>
                <h2>Submitted references</h2>
                <ul>
                  {requestDetails.references.map((reference) => (
                    <li key={reference}>{reference}</li>
                  ))}
                </ul>
              </section>
            )}
            {isSample && (
              <p className="freelancer-note">
                Sample request. Analysis opens the prepared report; no AI call
                is made.
              </p>
            )}
          </>
        ) : (
          <p>
            This request is no longer available.{" "}
            <Link to="/workspace/projects">Back to Clients</Link>
          </p>
        )}
      </div>
    );
  if (history)
    return (
      <div className="professional-workspace">
        <h1>History</h1>
        <p>
          {isSample ? "Demo session history" : "Session history"} · Only the
          current available analysis is retained. Earlier analyses and dates are
          not available.
        </p>
        <label className="professional-search">
          Search analyses
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Project or client name"
          />
        </label>
        {sampleReport && <p><Link className="workspace-secondary-action" to="/workspace/projects?request=sample&section=requirements">Review predefined sample analysis: {sampleReport.title}</Link></p>}
        {analysisResult && project && matches ? (
          <div className="professional-client-table">
            <table>
              <thead>
                <tr>
                  <th>Project</th>
                  <th>Client</th>
                  <th>Analysis date</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td data-label="Project">{project.title}</td>
                  <td data-label="Client">
                    {client || "Independent analysis"}
                  </td>
                  <td data-label="Analysis date">Not recorded</td>
                  <td data-label="Status">{project.reviewStatus}</td>
                  <td data-label="Action">
                    <Link
                      className="workspace-secondary-action"
                      to="/workspace/requirements"
                    >
                      View Report
                    </Link>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        ) : (
          <p>
            {analysisResult
              ? "No matching analyses."
              : "No analyses available in this session."}
          </p>
        )}
      </div>
    );
  if (answers)
    return (
      <div className="professional-workspace">
        <h2>{isDemoClient ? "Sample client responses" : "Client responses"}</h2>
        {isDemoClient && (
          <p>
            Predefined demo answers from Ananya. Review them alongside the
            original request; sample findings are not automatically reanalysed.
          </p>
        )}
        {responses.length ? (
          responses.map((question) => (
            <article className="professional-response" key={question.id}>
              <h3>{question.wording}</h3>
              <p>{question.response}</p>
              <small>
                {!question.active
                  ? "Previous answer"
                  : question.resolution === "resolved"
                    ? "Reviewed and resolved"
                    : "Awaiting review"}
              </small>
            </article>
          ))
        ) : (
          <p>No responses recorded yet.</p>
        )}
        {can("editProfessionalBrief") && <FreelancerReanalysis />}
      </div>
    );
  return (
    <div className="professional-workspace">
      <header className="freelancer-heading">
        <h1>
          {preferences.displayName
            ? `Welcome, ${preferences.displayName}`
            : "Your project desk"}
        </h1>
        <Link className="workspace-new-button" to="/workspace/projects">
          Analyze a Request
        </Link>
      </header>
      <section
        aria-label="Available project counts"
        className="professional-counts"
      >
        <div>
          <strong>{analysisResult ? 1 : 0}</strong>
          <span>
            {isSample
              ? "Prepared sample analysis"
              : "Current successful analysis"}
          </span>
        </div>
        <div>
          <strong>{isSample ? Number(clientWorkspace.connected) : "—"}</strong>
          <span>
            {isSample ? "Demo client connection" : "Client connections"}
          </span>
        </div>
        <div>
          <strong>{awaiting}</strong>
          <span>Questions awaiting answers</span>
        </div>
        <div>
          <strong>{responses.length}</strong>
          <span>Recorded responses</span>
        </div>
      </section>
      <section className="client-section">
        <h2>Developer Code</h2>
        {isSample ? (
          <>
            <p>
              Demo only: <code>{demoFreelancer.code}</code>
            </p>
            <button
              type="button"
              className="workspace-secondary-action"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(demoFreelancer.code);
                  setCopyStatus("Demo code copied.");
                } catch {
                  setCopyStatus(
                    "Clipboard unavailable. Select and copy the code.",
                  );
                }
              }}
            >
              Copy demo code
            </button>
            <p role="status">{copyStatus}</p>
          </>
        ) : (
          <p>Registered mobile number unavailable.</p>
        )}
      </section>
      {project && (
        <section className="client-section">
          <h2>Pending actions</h2>
          <ul className="client-next">
            {awaiting > 0 && (
              <li>
                <Link to="/workspace/questions">
                  Review {awaiting} unanswered questions
                </Link>
              </li>
            )}
            {responses.length > 0 && (
              <li>
                <Link to="/workspace/responses">
                  Review {responses.length} recorded answers
                </Link>
              </li>
            )}
            {changeRequests.some(
              (change) =>
                change.status === "pending-review" ||
                change.status === "needs-clarification",
            ) && (
              <li>
                <Link to="/workspace/changes">Review proposed changes</Link>
              </li>
            )}
          </ul>
        </section>
      )}
    </div>
  );
}

export function ProfessionalRequestContext() {
  const { project, requestDetails, isSample } = useProject();
  const { pathname, search } = useLocation();
  if (
    !project ||
    new URLSearchParams(search).get("request") !== "current" ||
    ![
      "/workspace/projects",
      "/workspace/questions",
      "/workspace/responses",
      "/workspace/changes",
    ].includes(pathname)
  )
    return null;
  return (
    <section
      className="professional-request-context"
      aria-label="Selected client request"
    >
      <Link to="/workspace/projects">Back to Clients</Link>
      <h1>{project.title}</h1>
      <p>
        {requestDetails.clientName ||
          (isSample ? "Sample client" : "Client name unavailable")}{" "}
        ·{" "}
        {isSample && requestDetails.clientName === demoClient.name
          ? demoClient.mobile
          : "Mobile not supplied"}
      </p>
      <nav className="workspace-sections" aria-label="Client request sections">
        {[
          ["Requirements", "projects"],
          ["Questions", "questions"],
          ["Responses", "responses"],
          ["Changes", "changes"],
        ].map(([label, route]) => (
          <NavLink key={route} to={`/workspace/${route}?request=current`} end>
            {label}
          </NavLink>
        ))}
      </nav>
    </section>
  );
}

export function ProfessionalReportActions() {
  const { analysisResult, clientQuestions } = useProject();
  const [message, setMessage] = useState("");
  if (!analysisResult) return null;
  return (
    <section
      className="professional-report-actions"
      aria-label="Report actions"
    >
      <ClientSharing />
      <button
        type="button"
        className="workspace-secondary-action"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(
              clientQuestions
                .filter((question) => question.active)
                .map((question) => question.wording)
                .join("\n"),
            );
            setMessage("Questions copied.");
          } catch {
            setMessage(
              "Copy unavailable. Open Questions to select and copy the text.",
            );
          }
        }}
      >
        Copy Questions
      </button>
      <Link className="workspace-secondary-action" to="/workspace/review">
        Review Report
      </Link>
      <Link to="/workspace/brief">Editable Project Brief</Link>
      <Link to="/workspace/deliverables">Deliverables Checklist</Link>
      <p role="status">{message}</p>
    </section>
  );
}

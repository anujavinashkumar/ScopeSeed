import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowRight, FolderOpen } from "lucide-react";

import { useProject } from "../../../shared/context/ProjectContext";
import { useWorkspacePreferences } from "../../../shared/context/PreferencesContext";
import {
  DeveloperConnectionError,
  getDeveloperConnection,
  type ClientProfile,
} from "../../../shared/utils/developerConnections";
import {
  getClientPromptRequests,
  replyToClientPromptRequest,
  type ClientPromptRequest,
} from "../../../shared/utils/clientPromptRequests";
import {
  hasCondition,
  implementationReadiness,
} from "../utils/developerWorkspace";
import "../styles/developer.css";

export function DeveloperWorkspace({ children }: { children: ReactNode }) {
  const page = useLocation().pathname.split("/")[2] ?? "";
  const { analysisResult, project } = useProject();
  const needsScope =
    [
      "requirements",
      "dependencies",
      "deliverables",
      "questions",
      "decisions",
      "brief",
      "review",
    ].includes(page) && !analysisResult;
  return (
    <div className="developer-workspace">
      {!page ? (
        <DeveloperDashboard />
      ) : page === "projects" ? (
        <DeveloperProjects />
      ) : needsScope ? (
        <section className="developer-panel">
          <h1>
            {project
              ? "Scope is awaiting review"
              : "No project scope available"}
          </h1>
          <p>
            {project
              ? "This request has no analysis results. No sample requirements or technologies have been substituted."
              : "Analyze a request to inspect its evidence and implementation decisions."}
          </p>
          <Link className="workspace-secondary-action" to="/workspace/analyze">
            Open request
          </Link>
        </section>
      ) : page === "dependencies" ? (
        <DeveloperDependencies />
      ) : page === "changes" ? (
        <DeveloperChanges />
      ) : (
        children
      )}
    </div>
  );
}

function DeveloperDashboard() {
  const { preferences } = useWorkspacePreferences();
  const {
    project,
    analysisResult,
    sourceAnalysis,
    clientQuestions,
    changeRequests,
    humanReviewItems,
    isSample,
  } = useProject();
  const findings = analysisResult?.findings ?? [];
  const pending = clientQuestions.filter(
    (q) => q.active && q.resolution !== "resolved",
  ).length;
  const changes = changeRequests.filter(
    (c) => c.status === "pending-review" || c.status === "needs-clarification",
  ).length;
  return (
    <>
      <header className="developer-heading">
        <div>
          <span className="workspace-section-label">Developer workspace</span>
          <h1>
            {preferences.displayName
              ? `${preferences.displayName}'s implementation desk`
              : "Implementation desk"}
          </h1>
          <p>Trace the scope to its evidence before you build.</p>
        </div>
        <Link
          className="workspace-new-button"
          to={project ? "/workspace/requirements" : "/workspace/analyze"}
        >
          <FolderOpen size={18} aria-hidden="true" />
          {project ? "Inspect scope" : "Analyze a request"}
        </Link>
      </header>
      <section
        className="developer-readiness"
        aria-labelledby="readiness-title"
      >
        <h2 id="readiness-title">
          {implementationReadiness(findings, clientQuestions, sourceAnalysis)}
        </h2>
        <p>{project?.title || "No project is open in this tab."}</p>
        <p>
          Analysis status:{" "}
          {sourceAnalysis?.readiness.replaceAll("_", " ") ?? "Not supplied"}.
          Human review:{" "}
          {humanReviewItems.size ? "Checklist started" : "Not started"}. Answers
          and accepted changes do not automatically resolve findings.
        </p>
      </section>
      <DeveloperConnectionStatus isSample={isSample} />
      <DeveloperPromptInbox isSample={isSample} />
      <section className="developer-panel">
        <h2>Pending decisions</h2>
        <ul>
          {pending > 0 && (
            <li>
              <Link to="/workspace/questions">
                Inspect {pending} unresolved questions
              </Link>
            </li>
          )}
          {changes > 0 && (
            <li>
              <Link to="/workspace/changes">
                Review {changes} pending scope changes
              </Link>
            </li>
          )}
          {!pending && !changes && (
            <li>
              No pending decisions recorded. Verify the requirements before
              implementation.
            </li>
          )}
        </ul>
      </section>
      <DeveloperProjects compact />
      {project && (
        <section className="developer-panel">
          <h2>Next implementation checks</h2>
          <ul>
            <li>
              <Link to="/workspace/requirements">
                Verify requirements and conditional wording
              </Link>
            </li>
            <li>
              <Link to="/workspace/dependencies">
                Inspect technical inputs and suggested defaults
              </Link>
            </li>
            <li>
              <Link to="/workspace/review">
                Review the handoff package before copying
              </Link>
            </li>
          </ul>
        </section>
      )}
    </>
  );
}

function DeveloperPromptInbox({ isSample }: { isSample: boolean }) {
  const [requests, setRequests] = useState<ClientPromptRequest[]>([]);
  const [replies, setReplies] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [submittingId, setSubmittingId] = useState("");

  useEffect(() => {
    if (isSample) return;
    let active = true;
    async function refresh() {
      try {
        const latest = await getClientPromptRequests();
        if (active) {
          setRequests(latest);
          setError("");
        }
      } catch (cause) {
        if (active) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Could not load client prompts.",
          );
        }
      }
    }

    void refresh();
    const timer = window.setInterval(() => void refresh(), 15000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [isSample]);

  async function submitReply(
    event: FormEvent<HTMLFormElement>,
    request: ClientPromptRequest,
  ) {
    event.preventDefault();
    if (submittingId) return;
    const reply = (replies[request.id] ?? "").trim();
    if (!reply) {
      setError("Enter a response before sending it to the client.");
      return;
    }

    setSubmittingId(request.id);
    setError("");
    setNotice("");
    try {
      const updated = await replyToClientPromptRequest(request.id, reply);
      setRequests((current) =>
        current.map((item) =>
          item.id === updated.id
            ? { ...updated, clientName: item.clientName }
            : item,
        ),
      );
      setReplies((current) => ({
        ...current,
        [updated.id]: updated.developerReply ?? "",
      }));
      setNotice(`Response sent to ${request.clientName || "the client"}.`);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "The response could not be sent.",
      );
    } finally {
      setSubmittingId("");
    }
  }

  if (isSample) return null;
  return (
    <section
      className="developer-panel developer-client-requests"
      aria-labelledby="developer-client-requests-title"
    >
      <h2 id="developer-client-requests-title">Client prompts</h2>
      <p>Prompts sent to your developer account appear here.</p>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {requests.length ? (
        requests.map((request) => (
          <article className="developer-client-request" key={request.id}>
            <div className="developer-client-request-heading">
              <h3>{request.title}</h3>
              <span className={`developer-request-status ${request.status}`}>
                {request.status === "pending" ? "Pending" : "Responded"}
              </span>
            </div>
            <p>
              From {request.clientName || "Client"} ·{" "}
              {new Date(request.createdAt).toLocaleString()}
            </p>
            <p className="developer-request-prompt">{request.prompt}</p>
            {request.deadline && <p>Preferred deadline: {request.deadline}</p>}
            {request.budget && <p>Budget: {request.budget}</p>}
            {request.references.length > 0 && (
              <ul>
                {request.references.map((reference) => (
                  <li key={reference}>{reference}</li>
                ))}
              </ul>
            )}
            {request.developerReply && (
              <p className="developer-request-sent-reply">
                Your latest response: {request.developerReply}
              </p>
            )}
            <form
              className="developer-request-reply"
              onSubmit={(event) => void submitReply(event, request)}
            >
              <label>
                Reply to client
                <textarea
                  rows={3}
                  maxLength={5000}
                  value={
                    replies[request.id] ?? request.developerReply ?? ""
                  }
                  onChange={(event) =>
                    setReplies((current) => ({
                      ...current,
                      [request.id]: event.target.value,
                    }))
                  }
                  required
                />
              </label>
              <button
                className="workspace-secondary-action"
                disabled={submittingId === request.id}
              >
                {submittingId === request.id
                  ? "Sending…"
                  : request.status === "pending"
                    ? "Send response"
                    : "Update response"}
              </button>
            </form>
          </article>
        ))
      ) : (
        !error && <p>No client prompts have been submitted yet.</p>
      )}
    </section>
  );
}

function DeveloperConnectionStatus({ isSample }: { isSample: boolean }) {
  const [client, setClient] = useState<ClientProfile | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (isSample) return;
    void getDeveloperConnection()
      .then((connection) => {
        setClient(connection.client);
        setError("");
      })
      .catch((cause: unknown) => {
        setError(
          cause instanceof DeveloperConnectionError && cause.status === 401
            ? "Sign in to view your client connection."
            : cause instanceof Error
              ? cause.message
              : "Could not check the client connection. Please retry.",
        );
      });
  }, [isSample]);
  return (
    <section className="developer-panel" aria-label="Client connection status">
      <h2>Client connection</h2>
      {isSample ? (
        <p>Demo only. No real client is connected.</p>
      ) : client ? (
        <p>Connected with {client.name}.</p>
      ) : (
        <p>No client is connected to this developer account.</p>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}

function DeveloperProjects({ compact = false }: { compact?: boolean }) {
  const {
    project,
    analysisResult,
    briefDraft,
    isSample,
    humanReviewItems,
    clientWorkspace,
  } = useProject();
  const [search, setSearch] = useState("");
  const title = briefDraft?.projectTitle || project?.title || "";
  const visible =
    project &&
    `${title} ${analysisResult?.summary || project.originalRequest}`
      .toLowerCase()
      .includes(search.toLowerCase().trim());
  if (compact)
    return (
      <section className="developer-panel">
        <h2>{title || "No current project"}</h2>
        <p>
          {analysisResult?.summary ||
            "Open a request you have permission to review."}
        </p>
        <Link
          className="workspace-secondary-action"
          to={project ? "/workspace/requirements" : "/workspace/analyze"}
        >
          {project ? "Inspect current scope" : "Analyze a request"}
        </Link>
        <Link className="workspace-text-action" to="/workspace/projects">
          Available projects
        </Link>
      </section>
    );
  return (
    <section className="developer-panel">
      {compact ? <h2>Available project</h2> : <h1>Assigned projects</h1>}
      <p>
        {isSample
          ? "Shared sample project. No real developer assignment is implied."
          : "Assignments and project history are not connected. The project below, if present, is the current tab's workspace."}
      </p>
      {project && (
        <>
          <label className="developer-search">
            Find a project
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          {visible ? (
            <div
              className="developer-table-scroll"
              role="region"
              aria-label="Available projects"
              tabIndex={0}
            >
              <table>
                <caption className="sr-only">
                  Available project and review status
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Project / objective</th>
                    <th scope="col">Assignment</th>
                    <th scope="col">Review</th>
                    <th scope="col">Next action</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row">
                      <strong>{title}</strong>
                      <p>
                        {analysisResult?.summary || project.originalRequest}
                      </p>
                    </th>
                    <td>
                      Not supplied
                      {isSample && clientWorkspace.submitted && (
                        <p>Client request present in demo</p>
                      )}
                    </td>
                    <td>
                      {humanReviewItems.size
                        ? `${humanReviewItems.size} review checks recorded`
                        : "Not started"}
                    </td>
                    <td>
                      <Link
                        className="workspace-secondary-action"
                        to={
                          analysisResult
                            ? "/workspace/requirements"
                            : "/workspace/analyze"
                        }
                      >
                        Open project
                        <ArrowRight size={16} aria-hidden="true" />
                      </Link>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          ) : (
            <p role="status">No project matches this search.</p>
          )}
        </>
      )}
      {!project && (
        <div className="developer-empty">
          <h2>No assigned project available</h2>
          <p>
            Start with a request you have permission to review. ScopeSeed will
            keep assumptions separate from confirmed scope.
          </p>
          <Link className="workspace-secondary-action" to="/workspace/analyze">
            Analyze a request
          </Link>
        </div>
      )}
    </section>
  );
}

function DeveloperDependencies() {
  const { sourceAnalysis, briefDraft, analysisResult, clientQuestions } =
    useProject();
  const inputs = (briefDraft?.sections ?? []).filter((s) =>
    /constraint|integrat|dependenc|prerequis|technical|platform|hosting|security|performance/i.test(
      s.title,
    ),
  );
  const confirmed =
    analysisResult?.findings.filter(
      (f) =>
        f.status === "confirmed" &&
        !f.exclusion &&
        !hasCondition(f, sourceAnalysis),
    ) ?? [];
  const open =
    analysisResult?.findings.filter(
      (f) => f.status !== "confirmed" || hasCondition(f, sourceAnalysis),
    ) ?? [];
  return (
    <>
      <header className="developer-heading">
        <div>
          <h1>Technical inputs & dependencies</h1>
          <p>
            Only recorded inputs are shown. A suggestion is not a confirmed
            technology choice.
          </p>
        </div>
        <Link className="workspace-secondary-action" to="/workspace/brief">
          Open editable brief
        </Link>
      </header>
      <section className="developer-panel">
        <h2>Recorded constraints, integrations & prerequisites</h2>
        {inputs.length ? (
          inputs.map((s) => (
            <article className="developer-record" key={s.id}>
              <h3>{s.title}</h3>
              <span>
                {s.origin === "source-confirmed"
                  ? "Source-confirmed"
                  : s.origin === "user-added" || s.origin === "user-edited"
                    ? "Manually recorded · verify agreement"
                    : "Unresolved or excluded · not confirmed scope"}
              </span>
              <p>{s.text}</p>
              {s.findingId && (
                <Link
                  to={`/workspace/requirements?finding=${encodeURIComponent(s.findingId)}`}
                >
                  Inspect source requirement
                </Link>
              )}
            </article>
          ))
        ) : (
          <p>
            No separately recorded technical constraints or prerequisites are
            available. Do not infer a stack, provider, integration, or deadline.
          </p>
        )}
      </section>
      <section className="developer-panel">
        <h2>Confirmed implementation inputs</h2>
        <p>
          These describe requested behavior, not an inferred technical solution.
        </p>
        {confirmed.length ? (
          <ul>
            {confirmed.map((f) => (
              <li key={f.id}>
                <strong>{f.title}</strong>
                <p>{f.explanation}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p>No confirmed inputs.</p>
        )}
      </section>
      <section className="developer-panel">
        <h2>AI-suggested developer defaults</h2>
        <p>
          Suggestions require explicit review. They do not expand agreed scope.
        </p>
        {sourceAnalysis?.developer_defaults.length ? (
          sourceAnalysis.developer_defaults.map((d, i) => (
            <article className="developer-record" key={i}>
              <h3>{d.decision}</h3>
              <p>{d.default}</p>
            </article>
          ))
        ) : (
          <p>No developer defaults were supplied.</p>
        )}
      </section>
      <section className="developer-panel">
        <h2>Unresolved decisions & conditional behavior</h2>
        {open.length ? (
          <ul>
            {open.map((f) => (
              <li key={f.id}>
                <strong>{f.title}</strong>
                <p>{f.question || f.explanation}</p>
                {clientQuestions
                  .filter(
                    (q) =>
                      q.active && q.findingId === f.id && q.response.trim(),
                  )
                  .map((q) => (
                    <p key={q.id}>
                      Recorded answer: {q.response} ·{" "}
                      {q.resolution.replaceAll("-", " ")}
                    </p>
                  ))}
              </li>
            ))}
          </ul>
        ) : (
          <p>
            No unresolved findings were supplied. Human review is still
            required.
          </p>
        )}
        <Link className="workspace-secondary-action" to="/workspace/questions">
          Inspect questions
        </Link>
      </section>
      <Link className="workspace-new-button" to="/workspace/deliverables">
        Continue to deliverables
        <ArrowRight size={16} aria-hidden="true" />
      </Link>
    </>
  );
}

function DeveloperChanges() {
  const { changeRequests, isSample, updateChangeRequestStatus } = useProject();
  const groups = [
    ["Accepted for inclusion", "accepted-for-inclusion"],
    ["Pending review", "pending-review"],
    ["Clarification required", "needs-clarification"],
    ["Rejected / not included", "not-included"],
  ] as const;
  return (
    <>
      <header className="developer-heading">
        <div>
          <h1>Scope change log</h1>
          <p>
            {isSample ? "Demo review." : "Read-only review."} Acceptance records a
            decision; it does not
            automatically edit requirements or deliverables.
          </p>
        </div>
      </header>
      <p className="developer-note">
        {isSample
          ? "Statuses reflect decisions made in the shared isolated demo."
          : "These are local workspace records. Server-backed approvals and shared change history are not connected."}
      </p>
      {groups.map(([label, status]) => (
        <section className="developer-panel" key={status}>
          <h2>
            {label}{" "}
            <span className="developer-count">
              {changeRequests.filter((c) => c.status === status).length}
            </span>
          </h2>
          {changeRequests
            .filter((c) => c.status === status)
            .map((c) => (
              <article className="developer-record" key={c.id}>
                <h3>{c.description}</h3>
                <p>{c.reason || "No reason recorded."}</p>
                {c.timing && <p>Requested timing: {c.timing}</p>}
                {isSample && (
                  <label>
                    Demo review status
                    <select
                      value={c.status}
                      onChange={(event) =>
                        updateChangeRequestStatus(c.id, event.target.value as typeof c.status)
                      }
                    >
                      <option value="pending-review">Pending review</option>
                      <option value="accepted-for-inclusion">Accepted for inclusion</option>
                      <option value="needs-clarification">Needs clarification</option>
                      <option value="not-included">Not included</option>
                    </select>
                  </label>
                )}
              </article>
            ))}
          {!changeRequests.some((c) => c.status === status) && (
            <p>No changes in this category.</p>
          )}
        </section>
      ))}
      <Link className="workspace-new-button" to="/workspace/review">
        Continue to documentation
        <ArrowRight size={16} aria-hidden="true" />
      </Link>
    </>
  );
}

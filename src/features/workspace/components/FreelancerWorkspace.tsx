import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import ArrowRight from "lucide-react/icons/arrow-right";
import Copy from "lucide-react/icons/copy";
import FolderPlus from "lucide-react/icons/folder-plus";
import Inbox from "lucide-react/icons/inbox";
import { useProject } from "../../../shared/context/ProjectContext";
import { useWorkspacePreferences } from "../../../shared/context/PreferencesContext";
import {
  analyzeGuestRequest,
  GuestAllowanceUsed,
} from "../../../shared/utils/guestAnalysis";
import { workspaceAnswers } from "../utils/workspaceAnswers";
import { GuestRegistrationDialog } from "../../auth/components/GuestRegistrationDialog";

export function FreelancerOverview({
  projects = false,
}: {
  projects?: boolean;
}) {
  const { preferences } = useWorkspacePreferences();
  const {
    project,
    briefDraft,
    requestDetails,
    clientQuestions,
    changeRequests,
    humanReviewItems,
    reviewedFindingIds,
    analysisResult,
    isSample,
    demoRequestStatus,
    setDemoRequestStatus,
    clearProject,
    draftRequest,
  } = useProject();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [copyStatus, setCopyStatus] = useState("");
  const navigate = useNavigate();
  const unanswered = clientQuestions.filter(
    (q) => q.active && !q.response.trim(),
  ).length;
  const changes = changeRequests.filter(
    (c) => c.status === "pending-review" || c.status === "needs-clarification",
  ).length;
  const unreviewed =
    analysisResult?.findings.filter((f) => !reviewedFindingIds.has(f.id))
      .length ?? 0;
  const reviewComplete = humanReviewItems.size === 4;
  const projectStatus = reviewComplete ? "reviewed" : "in-progress";
  const title = briefDraft?.projectTitle || project?.title;
  const visible =
    project &&
    `${title} ${requestDetails.clientName}`
      .toLowerCase()
      .includes(search.trim().toLowerCase()) &&
    (filter === "all" || filter === projectStatus);
  const resume = unreviewed
    ? "requirements"
    : unanswered
      ? "questions"
      : !reviewComplete
        ? "review"
        : "brief";
  function newProject() {
    if (
      !isSample &&
      (project ||
        draftRequest ||
        requestDetails.title ||
        requestDetails.clientName ||
        requestDetails.references.length)
    ) {
      if (
        !window.confirm(
          "Start a new project? This replaces the current tab’s project and edits. Copy your package first, or cancel to keep working.",
        )
      )
        return;
      clearProject();
    }
    navigate("/workspace/new");
  }
  return (
    <div className="freelancer-dashboard">
      <header className="freelancer-heading">
        <div>
          <span className="workspace-section-label">Freelancer workspace</span>
          <h1>
            {projects
              ? "Projects & requests"
              : preferences.displayName
                ? `Welcome, ${preferences.displayName}`
                : "Your project desk"}
          </h1>
          <p>Keep scope, client decisions and the next action in view.</p>
        </div>
        <button className="workspace-new-button" onClick={newProject}>
          <FolderPlus size={18} aria-hidden="true" />
          New Project
        </button>
      </header>
      {projects && (
        <section
          className="freelancer-connection"
          aria-labelledby="connection-title"
        >
          <div>
            <h2 id="connection-title">Client connection code</h2>
            <p>
              {isSample
                ? "Demo code only. It cannot connect real client accounts."
                : "Client connections are not available yet. No connection code has been issued."}
            </p>
          </div>
          {isSample && (
            <div>
              <code>DEMO-FREELANCER</code>{" "}
              <button
                className="workspace-secondary-action"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText("DEMO-FREELANCER");
                    setCopyStatus("Demo code copied.");
                  } catch {
                    setCopyStatus(
                      "Clipboard unavailable. Select and copy DEMO-FREELANCER above.",
                    );
                  }
                }}
              >
                <Copy size={16} aria-hidden="true" />
                Copy demo code
              </button>
              <p role="status">{copyStatus}</p>
            </div>
          )}
        </section>
      )}
      <div className="freelancer-columns">
        <section
          className="freelancer-projects"
          aria-labelledby="projects-title"
        >
          <h2 id="projects-title">Current project</h2>
          <p className="freelancer-note">
            {isSample
              ? "Sample progress is kept in this tab until reset or exit."
              : "This tab holds one project. Copy your work before reloading or starting another."}
          </p>
          {projects && project && (
            <div className="freelancer-filters">
              <label>
                Search projects
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Project or client name"
                />
              </label>
              <label>
                Status
                <select
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                >
                  <option value="all">All statuses</option>
                  <option value="in-progress">In progress</option>
                  <option value="reviewed">Human-reviewed</option>
                </select>
              </label>
            </div>
          )}
          {visible ? (
            <article className="freelancer-project-row">
              <div>
                <h3>{title}</h3>
                <p>
                  {requestDetails.clientName || "No client details added"} ·{" "}
                  {reviewComplete ? "Human-reviewed draft" : "In progress"}
                </p>
              </div>
              <Link
                className="workspace-secondary-action"
                to={`/workspace/${resume}`}
              >
                Resume project
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </article>
          ) : (
            <div className="freelancer-empty">
              <Inbox size={24} aria-hidden="true" />
              <h3>
                {project
                  ? "No matching project"
                  : "Start with a client request"}
              </h3>
              <p>
                {project
                  ? "Adjust your search or status filter."
                  : "Add the original message, review its evidence, and turn the findings into an editable brief."}
              </p>
              {!project && (
                <button
                  className="workspace-secondary-action"
                  onClick={newProject}
                >
                  Create your first project
                </button>
              )}
            </div>
          )}
        </section>
        <section
          className="freelancer-attention"
          aria-labelledby="attention-title"
        >
          <h2 id="attention-title">Needs attention</h2>
          {project ? (
            <ul>
              {unreviewed > 0 && (
                <li>
                  <Link to="/workspace/requirements">
                    Review {unreviewed} findings against their source
                  </Link>
                </li>
              )}
              {unanswered > 0 && (
                <li>
                  <Link to="/workspace/questions">
                    Record answers to {unanswered} open questions
                  </Link>
                </li>
              )}
              {changes > 0 && (
                <li>
                  <Link to="/workspace/changes">
                    Review {changes} proposed changes
                  </Link>
                </li>
              )}
              <li>
                <Link to="/workspace/review">
                  {reviewComplete
                    ? "Copy your reviewed draft package"
                    : "Complete the human-review checklist"}
                </Link>
              </li>
            </ul>
          ) : (
            <p>
              Analyze a request to see the decisions that need your attention.
            </p>
          )}
        </section>
      </div>
      {projects ? (
        <section
          className="freelancer-incoming"
          aria-labelledby="incoming-title"
        >
          <h2 id="incoming-title">Incoming client requests</h2>
          {isSample && project ? (
            <>
              <p className="freelancer-note">
                Isolated demonstration · request for the sample project ·
                Status: <strong>{demoRequestStatus}</strong>
              </p>
              <details>
                <summary>View original client message</summary>
                <blockquote>{project.originalRequest}</blockquote>
              </details>
              <div className="workspace-inline-actions">
                {demoRequestStatus !== "accepted" && (
                  <button
                    className="workspace-secondary-action"
                    onClick={() => setDemoRequestStatus("accepted")}
                  >
                    Accept sample request
                  </button>
                )}
                {demoRequestStatus !== "declined" && (
                  <button
                    className="workspace-secondary-action"
                    onClick={() => setDemoRequestStatus("declined")}
                  >
                    Decline sample request
                  </button>
                )}
                <button
                  className="workspace-text-action"
                  onClick={() => {
                    setDemoRequestStatus("clarification");
                    navigate("/workspace/questions");
                  }}
                >
                  Clarify sample request
                </button>
              </div>
              <p role="status">
                These actions only update the sample request in this tab. No
                message is sent.
              </p>
            </>
          ) : (
            <p>
              Shared client requests are not connected. You can start a project
              from a message you already have.
            </p>
          )}
        </section>
      ) : (
        <Link className="workspace-text-action" to="/workspace/projects">
          View projects and incoming requests
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}

export function FreelancerReanalysis() {
  const {
    analysisResult,
    changeRequests,
    project,
    isSample,
    clarificationAnswers,
    clientQuestions,
    requestDetails,
    importAnalysis,
  } = useProject();
  const navigate = useNavigate();
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const answers = workspaceAnswers(clarificationAnswers, clientQuestions);
  async function reanalyze() {
    if (pending.current || !project || isSample || !answers.length || changeRequests.length) return;
    if (
      !window.confirm(
        "Reanalyze the original request with recorded answers? On success, the new findings replace edited outputs and reset human review. Your current work stays intact if analysis fails.",
      )
    )
      return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await analyzeGuestRequest(
        project.originalRequest,
        answers,
      );
      importAnalysis(result, answers, [], requestDetails);
      navigate("/workspace/requirements", { state: { reanalysisComparison: analysisResult ? {
        request: result.original_request,
        before: {
          confirmed: analysisResult.findings.filter(f => f.status === "confirmed").length,
          unclear: analysisResult.findings.filter(f => f.status === "unclear").length,
          missing: analysisResult.findings.filter(f => f.status === "missing").length,
        },
        after: { confirmed: result.confirmed.length, unclear: result.unclear.length, missing: result.missing.length },
      } : null } });
    } catch (cause) {
      if (cause instanceof GuestAllowanceUsed) dialog.current?.showModal();
      else
        setError(
          cause instanceof Error
            ? cause.message
            : "Analysis failed. Your answers are still available. Retry when ready.",
        );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return (
    <section className="freelancer-reanalysis" aria-busy={busy}>
      <GuestRegistrationDialog
        dialogRef={dialog}
        onClose={() => {
          dialog.current?.close();
          trigger.current?.focus();
        }}
      />
      <h2>Use your recorded answers</h2>
      <p>
        {isSample
          ? "Demo answers remain in the editable package. Bundled findings stay unchanged; no AI request is sent."
          : "Reanalyze the original message with your recorded answers. Changed findings still require human review."}
      </p>
      {!isSample && (
        <button
          ref={trigger}
          className="workspace-secondary-action"
          disabled={!answers.length || busy || changeRequests.length > 0}
          onClick={() => void reanalyze()}
        >
          {busy
            ? "Analyzing recorded answers…"
            : error
              ? "Retry reanalysis"
              : "Reanalyze with answers"}
        </button>
      )}
      {!isSample && changeRequests.length > 0 && <p role="status">Reanalysis is unavailable while change requests are recorded: the current importer would discard them. Your changes and answers remain intact. Copy the package from Review & Copy while change-aware analysis is being connected.</p>}
      {busy && (
        <p role="status">
          Your existing work remains available until analysis succeeds.
        </p>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}

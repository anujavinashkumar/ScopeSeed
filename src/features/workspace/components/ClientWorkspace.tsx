import { WorkspaceUnavailable } from "../pages/WorkspaceUnavailable";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, Clipboard, Link2, Plus } from "lucide-react";
import { useProject } from "../../../shared/context/ProjectContext";
import { useWorkspacePreferences } from "../../../shared/context/PreferencesContext";
import {
  demoFreelancer,
  validateClientRequest,
} from "../utils/clientWorkspace";
import { extractPdfText } from "../../../shared/utils/extractPdfText";
import { extractDocxText } from "../../../shared/utils/extractDocxText";
import {
  GuestAllowanceUsed,
} from "../../../shared/utils/guestAnalysis";
import { GuestRegistrationDialog } from "../../auth/components/GuestRegistrationDialog";
import "../styles/client.css";

const statusLabels = {
  pending: "Waiting for freelancer review",
  accepted: "Request accepted for review",
  declined: "Request declined",
  clarification: "Freelancer needs more detail",
};

export function ClientWorkspace() {
  const { pathname, hash } = useLocation();
  const page = pathname.split("/")[2] ?? "";
  const { clientWorkspace } = useProject();
  const connectionDialog = useRef<HTMLDialogElement>(null);
  const connectionButton = useRef<HTMLButtonElement>(null);
  const initiallyConnected = useRef(clientWorkspace.connected);
  useEffect(() => {
    if (!initiallyConnected.current) connectionDialog.current?.showModal();
  }, []);
  useEffect(() => {
    if (hash === "#connect-freelancer") connectionDialog.current?.showModal();
  }, [hash, pathname]);
  useEffect(() => {
    if (clientWorkspace.connected) connectionDialog.current?.close();
  }, [clientWorkspace.connected]);
  return (
    <div className="client-workspace">
      <button ref={connectionButton} type="button" className="workspace-text-action" onClick={() => connectionDialog.current?.showModal()}>{clientWorkspace.connected ? "Connection details" : "Connect Developer"}</button>
      <dialog ref={connectionDialog} className="client-connect-dialog" aria-label="Connect Developer" onClose={() => connectionButton.current?.focus()} onClick={event => { if (event.target === event.currentTarget) connectionDialog.current?.close(); }}>
        <button type="button" className="workspace-secondary-action" onClick={() => connectionDialog.current?.close()}>Close connection dialog</button>
        <ConnectFreelancer />
      </dialog>
      {!page ? (
        <ClientDashboard />
      ) : page === "projects" ? (
        <ClientDashboard projects />
      ) : ["new", "analyze"].includes(page) ? (
        <ClientRequest />
      ) : page === "questions" ? (
        <ClientAnswers />
      ) : page === "changes" ? (
        <ClientChanges />
      ) : ["requirements", "review"].includes(page) ? (
        <ClientScope />
      ) : (
        <WorkspaceUnavailable
          title="Page unavailable"
          feature="This workspace destination"
        />
      )}
    </div>
  );
}

function ClientDashboard({ projects = false }: { projects?: boolean }) {
  const { preferences } = useWorkspacePreferences();
  const {
    project,
    clientQuestions,
    clientWorkspace,
    demoRequestStatus,
    changeRequests,
    analysisResult,
  } = useProject();
  const answered = clientQuestions.filter(
    (q) => q.active && q.response.trim(),
  ).length;
  const total = clientQuestions.filter((q) => q.active).length;
  return (
    <>
      <header className="client-heading">
        <div>
          <span className="workspace-section-label">
            Your project, together
          </span>
          <h1>
            {projects
              ? "My projects"
              : preferences.displayName
                ? `Hello, ${preferences.displayName}`
                : "Your project"}
          </h1>
          <p>Share your idea. Answer a few questions. Know what comes next.</p>
        </div>
        <Link className="workspace-new-button" to="/workspace/new">
          <Plus size={18} aria-hidden="true" />
          Start New Request
        </Link>
      </header>

      <section className="client-section">
        <h2>{project?.title || "Your first project starts with an idea"}</h2>
        {project ? (
          <>
            <p>
              {clientWorkspace.submitted
                ? statusLabels[demoRequestStatus]
                : analysisResult
                  ? "Draft scope ready to explore"
                  : "Waiting for scope review"}
            </p>
            {total > 0 && (
              <>
                <label htmlFor="client-progress">
                  {answered} of {total} questions answered
                </label>
                <progress id="client-progress" max={total} value={answered} />
              </>
            )}
            <div className="client-actions">
              <Link
                to={
                  total > answered
                    ? "/workspace/questions"
                    : "/workspace/review"
                }
                className="workspace-secondary-action"
              >
                {total > answered
                  ? "Answer your questions"
                  : "Review your scope"}
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
          </>
        ) : (
          <>
            <p>
              You do not need a finished plan. Tell us what you want to make,
              who it is for, or what problem it should solve.
            </p>
            <Link to="/workspace/analyze">Describe your idea</Link>
          </>
        )}
      </section>
      <section className="client-section">
        <h2>What needs your attention</h2>
        <ul className="client-next">
          {!clientWorkspace.connected && (
            <li>
              Ask your freelancer for their connection code.{" "}
              <Link to="/workspace/projects#connect-freelancer">
                Connection details
              </Link>
            </li>
          )}
          {total > answered && (
            <li>
              <Link to="/workspace/questions">
                Share answers to {total - answered} questions
              </Link>
              . It is okay to say you are unsure.
            </li>
          )}
          {analysisResult && (
            <li>
              <Link to="/workspace/review">
                Read what is included and what still needs a decision
              </Link>
              .
            </li>
          )}
          {changeRequests.length > 0 && (
            <li>
              <Link to="/workspace/changes">
                Check your {changeRequests.length} change request
                {changeRequests.length === 1 ? "" : "s"}
              </Link>
              .
            </li>
          )}
          {!project && (
            <li>
              Start with a short description. You can add details as you go.
            </li>
          )}
        </ul>
      </section>
    </>
  );
}

function ConnectFreelancer() {
  const { isSample, clientWorkspace, setClientWorkspace } = useProject();
  const [code, setCode] = useState("");
  const [found, setFound] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  async function lookup(event: FormEvent) {
    event.preventDefault();
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    setFound(false);
    await new Promise((resolve) => requestAnimationFrame(resolve));
    if (code.trim().toUpperCase() !== demoFreelancer.code)
      setError(`That demo code was not found. Try ${demoFreelancer.code}.`);
    else setFound(true);
    pending.current = false;
    setBusy(false);
  }
  return (
    <section
      className="client-section client-connection"
      id="connect-freelancer"
    >
      <h2>
        <Link2 size={18} aria-hidden="true" />
        {clientWorkspace.connected && isSample
          ? "Your connected developer"
          : "Connect Developer"}
      </h2>
      {!isSample ? (
        <p>
          Freelancer connections are not available yet. You can prepare and
          keep your idea here; nothing will be sent to a developer.
        </p>
      ) : clientWorkspace.connected ? (
        <>
          <strong>{demoFreelancer.name}</strong>
          <p>
            {demoFreelancer.description} · {demoFreelancer.code}
          </p>
          <p className="client-note">
            Connected in this demo only. Switch to Freelancer / Developer in the header to
            see the same project.
          </p>
        </>
      ) : (
        <>
          <p>
            Try the sample code <code>{demoFreelancer.code}</code>. This will
            not connect a real account.
          </p>
          <form onSubmit={(e) => void lookup(e)}>
            <label htmlFor="freelancer-code">Developer code</label>
            <div className="client-input-row">
              <input
                id="freelancer-code"
                value={code}
                maxLength={80}
                onChange={(e) => {
                  setCode(e.target.value);
                  setFound(false);
                  setError("");
                }}
                autoComplete="off"
                aria-describedby="connection-feedback"
                disabled={busy}
              />
              <button
                type="button"
                className="workspace-secondary-action"
                disabled={busy}
                onClick={async () => {
                  try {
                    setCode(await navigator.clipboard.readText());
                    setFound(false);
                    setError("");
                  } catch {
                    setError(
                      "Clipboard access is unavailable. Paste or type the code into the field.",
                    );
                  }
                }}
              >
                <Clipboard size={16} aria-hidden="true" />
                Paste
              </button>
              <button className="workspace-secondary-action" disabled={busy}>
                {busy ? "Looking up…" : "Find freelancer"}
              </button>
            </div>
          </form>
          <p id="connection-feedback" role={error ? "alert" : "status"}>
            {error || (busy ? "Checking the sample freelancer code…" : "")}
          </p>
          {found && (
            <div className="client-confirm">
              <strong>{demoFreelancer.name}</strong>
              <p>
                {demoFreelancer.description} · {demoFreelancer.code}
              </p>
              <p>Is this the sample freelancer you want to connect with?</p>
              <button
                className="workspace-new-button"
                onClick={() =>
                  setClientWorkspace({ ...clientWorkspace, connected: true })
                }
              >
                Confirm demo connection
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

function ClientRequest() {
  const {
    isSample,
    clientWorkspace,
    setClientWorkspace,
    submitDemoRequest,
    project,
    analysisResult,
  } = useProject();
  const { draft } = clientWorkspace;
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [fileStatus, setFileStatus] = useState("");
  const pending = useRef(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const navigate = useNavigate();
  const submitted = Boolean(
    clientWorkspace.submitted &&
    JSON.stringify(draft) === JSON.stringify(clientWorkspace.submitted),
  );
  function update(field: keyof typeof draft, value: string) {
    setClientWorkspace({
      ...clientWorkspace,
      draft: { ...draft, [field]: value },
    });
    setError("");
  }
  async function upload(file: File | undefined) {
    if (!file || pending.current) return;
    if (!/\.(pdf|docx)$/i.test(file.name)) {
      setError("Choose a PDF or DOCX file.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError("Choose a file smaller than 10 MB.");
      return;
    }
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      const text = /\.docx$/i.test(file.name)
        ? (await extractDocxText(file)).text
        : await extractPdfText(file);
      if (!text.trim())
        throw new Error(
          "No readable text was found. You can type your idea below instead.",
        );
      if (
        draft.description.trim() &&
        !window.confirm(
          "Append the document text to your current description? Cancel to keep your description unchanged.",
        )
      )
        return;
      update(
        "description",
        [draft.description, text].filter(Boolean).join("\n\n"),
      );
      setFileStatus(
        `Text added from ${file.name}. Review it before continuing. The original file is not sent.`,
      );
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "The document could not be read. Your description has been kept.",
      );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending.current || submitted || !isSample) return;
    const validation = validateClientRequest(draft);
    if (validation) {
      setError(validation);
      return;
    }
    if (isSample && !clientWorkspace.connected) {
      setError("Connect with the sample freelancer before submitting.");
      return;
    }
    if (
      project &&
      (clientWorkspace.submitted || !isSample) &&
      !window.confirm(
        "Replace the current project request? Existing scope edits may be replaced. Cancel to keep working on them.",
      )
    )
      return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      if (isSample) {
        submitDemoRequest();
        navigate(
          draft.description === analysisResult?.request
            ? "/workspace/questions"
            : "/workspace/review",
        );
      }
    } catch (cause) {
      if (cause instanceof GuestAllowanceUsed) dialog.current?.showModal();
      setError(
        cause instanceof Error
          ? cause.message
          : "We could not analyze your idea. Your information is still here; try again.",
      );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return (
    <>
      <header className="client-heading">
        <div>
          <h1>Tell us about your idea</h1>
          <p>A rough idea is enough. Leave anything you do not know blank.</p>
        </div>
      </header>
      <GuestRegistrationDialog
        dialogRef={dialog}
        onClose={() => {
          dialog.current?.close();
          trigger.current?.focus();
        }}
      />
      <form
        className="client-form client-section"
        onSubmit={(e) => void submit(e)}
        aria-busy={busy}
      >
        <fieldset disabled={busy}>
          <legend>Your project request</legend>
          <label>
            Project title <span>Optional</span>
            <input
              value={draft.title}
              maxLength={160}
              onChange={(e) => update("title", e.target.value)}
            />
          </label>
          <label htmlFor="client-idea">What would you like to make?</label>
          <textarea
            id="client-idea"
            value={draft.description}
            rows={7}
            maxLength={50000}
            onChange={(e) => update("description", e.target.value)}
            aria-describedby="idea-help client-request-error"
          />
          <p id="idea-help" className="client-note">
            Describe it in your own words. What should it do, and who will use
            it?
          </p>
          <label>
            Add text from a PDF or DOCX <span>Optional · up to 10 MB</span>
            <input
              type="file"
              accept=".pdf,.docx"
              onChange={(e) => {
                void upload(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
          <p role="status">{fileStatus}</p>
          <div className="client-two-fields">
            <label>
              Preferred deadline <span>Optional</span>
              <input
                type="date"
                value={draft.deadline}
                onChange={(e) => update("deadline", e.target.value)}
              />
            </label>
            <label>
              Budget or range <span>Optional · include currency</span>
              <input
                value={draft.budget}
                maxLength={160}
                onChange={(e) => update("budget", e.target.value)}
                placeholder="For example, ₹20,000–30,000"
              />
            </label>
          </div>
          <label>
            Reference links <span>Optional · one address per line</span>
            <textarea
              rows={3}
              value={draft.references}
              onChange={(e) => update("references", e.target.value)}
              placeholder="https://example.com"
            />
          </label>
        </fieldset>
        <p className="client-note">
          {isSample
            ? "This submits only to the sample freelancer. The original example has a prepared scope; custom ideas wait for review and will not receive invented results."
            : "Your draft stays in this workspace. Sending requirements needs the shared-project integration; nothing has been submitted."}
        </p>
        <p id="client-request-error" role={error ? "alert" : "status"}>
          {error ||
            (busy
              ? "Working on your request. Please wait…"
              : submitted
                ? "This request is already submitted in the demo. Edit it to submit a replacement."
                : "")}
        </p>
        {isSample && <button
          ref={trigger}
          className="workspace-new-button"
          disabled={busy || submitted}
        >
          {busy
            ? "Please wait…"
            : isSample
              ? "Submit demo request"
              : error
                ? "Retry analysis"
                : "Analyze my idea"}
        </button>}
        {submitted && (
          <Link
            className="workspace-secondary-action"
            to="/workspace/questions"
          >
            Continue to questions
          </Link>
        )}
      </form>
    </>
  );
}

function ClientAnswers() {
  const {
    clientQuestions,
    setClientQuestions,
    clientWorkspace,
    setClientWorkspace,
    isSample,
    invalidateHumanReview,
  } = useProject();
  const questions = clientQuestions.filter((q) => q.active);
  const drafts = clientWorkspace.questionDrafts ?? {};
  const response = (id: string, saved: string) => drafts[id] ?? saved;
  const count = questions.filter((q) =>
    response(q.id, q.response).trim(),
  ).length;
  const [message, setMessage] = useState("");
  function answer(id: string, text: string) {
    setClientWorkspace({
      ...clientWorkspace,
      questionDrafts: { ...drafts, [id]: text },
      answersSubmitted: false,
      scopeConfirmed: false,
    });
    setMessage("");
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!count) {
      setMessage("Answer one question or choose Unsure to continue.");
      return;
    }
    setClientQuestions(
      clientQuestions.map((q) =>
        q.active
          ? {
              ...q,
              response: response(q.id, q.response),
              resolution: response(q.id, q.response).trim()
                ? "response-recorded"
                : "open",
            }
          : q,
      ),
    );
    invalidateHumanReview();
    setClientWorkspace({
      ...clientWorkspace,
      questionDrafts: {},
      answersSubmitted: true,
      scopeConfirmed: false,
    });
    setMessage(
      isSample
        ? "Answers shared with the sample freelancer. You can still edit and submit them again."
        : "Answers saved in this tab only. They have not been sent to a freelancer.",
    );
  }
  return (
    <>
      <header className="client-heading">
        <div>
          <h1>A few questions about your idea</h1>
          <p>Answer what you can. “Unsure” is a useful answer too.</p>
        </div>
      </header>
      {!questions.length ? (
        <EmptyScope />
      ) : (
        <form className="client-form" onSubmit={submit}>
          <section className="client-section">
            <label htmlFor="answer-progress">
              {count} of {questions.length} answers ready
            </label>
            <progress
              id="answer-progress"
              max={questions.length}
              value={count}
            />
            <p className="client-note">
              Your draft answers are kept as you type.{" "}
              {isSample
                ? "Submit to share them within this demo."
                : "Saving keeps them locally; shared answers are not connected yet."}
            </p>
          </section>
          {questions.map((q, index) => (
            <section className="client-section" key={q.id}>
              <label htmlFor={`answer-${q.id}`}>
                <span className="client-note">
                  Question {index + 1}
                  {q.priority === "high" ? " · Please answer this first" : ""}
                </span>
                <strong>{q.wording}</strong>
              </label>
              {q.options?.length ? (
                <div
                  className="client-actions"
                  role="group"
                  aria-label={`Suggested answers for question ${index + 1}`}
                >
                  {q.options.map((option) => (
                    <button
                      type="button"
                      className="workspace-secondary-action"
                      key={option}
                      aria-pressed={response(q.id, q.response) === option}
                      onClick={() => answer(q.id, option)}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              ) : null}
              <textarea
                id={`answer-${q.id}`}
                rows={3}
                value={response(q.id, q.response)}
                maxLength={10000}
                onChange={(e) => answer(q.id, e.target.value)}
              />
              <button
                type="button"
                className="workspace-secondary-action"
                aria-pressed={response(q.id, q.response) === "Unsure"}
                onClick={() => answer(q.id, "Unsure")}
              >
                Unsure
              </button>
            </section>
          ))}
          <p role="status">{message}</p>
          <div className="client-actions">
            <button className="workspace-new-button">
              {isSample ? "Submit demo answers" : "Save answers locally"}
            </button>
            <Link to="/workspace/review" className="workspace-secondary-action">
              Review your scope
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </form>
      )}
    </>
  );
}

function EmptyScope() {
  const { project } = useProject();
  return (
    <section className="client-section">
      <h2>
        {project
          ? "Your request is waiting for review"
          : "Start with your idea"}
      </h2>
      <p>
        {project
          ? "There are no reviewed findings or questions for this request yet. Nothing has been assumed or approved."
          : "Describe your project to see its requirements and questions here."}
      </p>
      <Link to="/workspace/analyze" className="workspace-secondary-action">
        Go to your request
      </Link>
    </section>
  );
}

function ClientScope() {
  const {
    analysisResult,
    project,
    deliverables,
    clientWorkspace,
    isSample,
  } = useProject();
  const [copyMessage, setCopyMessage] = useState("");
  if (!analysisResult)
    return (
      <>
        <h1>Your project scope</h1>
        <EmptyScope />
      </>
    );
  const groups = [
    [
      "What is included",
      analysisResult.findings.filter(
        (f) => f.status === "confirmed" && !f.exclusion,
      ),
    ],
    [
      "Decisions still to make",
      analysisResult.findings.filter(
        (f) => f.status !== "confirmed" && !f.exclusion,
      ),
    ],
    [
      "What is not included",
      analysisResult.findings.filter((f) => f.exclusion),
    ],
  ] as const;
  return (
    <>
      <header className="client-heading">
        <div>
          <h1>{project?.title || "Your project scope"}</h1>
          <p>
            This is a draft understanding of your idea. Questions and changes
            still need discussion.
          </p>
        </div>
      </header>
      {groups.map(([title, findings]) => (
        <section className="client-section" key={title}>
          <h2>{title}</h2>
          {findings.length ? (
            <ul className="client-scope-list">
              {findings.map((f) => (
                <li key={f.id}>
                  <strong>{f.title}</strong>
                  <p>{f.explanation}</p>
                  {f.quote && <blockquote>{f.quote}</blockquote>}
                </li>
              ))}
            </ul>
          ) : (
            <p>
              {title === "What is not included"
                ? "No exclusions have been recorded. This does not mean everything is included."
                : "Nothing recorded here yet."}
            </p>
          )}
        </section>
      ))}
      <section className="client-section">
        <h2>What you can expect to receive</h2>
        {deliverables.some((d) => d.active) ? (
          <ul className="client-scope-list">
            {deliverables
              .filter((d) => d.active)
              .map((d) => (
                <li key={d.id}>
                  <strong>{d.title}</strong>
                  <p>{d.description}</p>
                  <span className="client-note">
                    {d.origin === "source-confirmed"
                      ? "Requested in your description"
                      : "Needs agreement"}
                  </span>
                </li>
              ))}
          </ul>
        ) : (
          <p>No deliverables have been recorded yet.</p>
        )}
      </section>
      <section className="client-section">
        <h2>Your original requirements</h2>
        <p className="client-original">
          {project?.originalRequest || analysisResult.request}
        </p>
        {clientWorkspace.submitted && (
          <p>
            Preferred deadline:{" "}
            {clientWorkspace.submitted.deadline || "Not specified"} · Budget:{" "}
            {clientWorkspace.submitted.budget || "Not specified"}
          </p>
        )}
      </section>
      <p className="client-note">
        {isSample
          ? "Sample findings stay unchanged when answers are recorded. Reviewing this draft does not resolve open decisions or approve later changes."
          : "Scope confirmation and sharing with your freelancer are not connected yet. You can copy this draft for discussion."}
      </p>
      <div className="client-actions">
        <button
          className="workspace-secondary-action"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(
                [
                  project?.title || analysisResult.title,
                  "DRAFT — open decisions still need agreement",
                  ...groups.map(
                    ([title, findings]) =>
                      `${title}\n${findings.map((f) => `${f.title}: ${f.explanation}`).join("\n")}`,
                  ),
                  "Deliverables",
                  ...deliverables
                    .filter((d) => d.active)
                    .map((d) => `${d.title}: ${d.description}`),
                  "Original requirements",
                  project?.originalRequest || analysisResult.request,
                ].join("\n\n"),
              );
              setCopyMessage("Draft summary copied.");
            } catch {
              setCopyMessage(
                "Copy is unavailable. Select the text above and copy it manually.",
              );
            }
          }}
        >
          Copy draft summary
        </button>
        <Link className="workspace-secondary-action" to="/workspace/changes">
          Request a change
        </Link>
      </div>
      <p role="status">
        {copyMessage ||
          (clientWorkspace.scopeConfirmed
            ? "Your review is recorded in this demo only."
            : "")}
      </p>
    </>
  );
}

function ClientChanges() {
  const { isSample, changeRequests, addChangeRequest, project } = useProject();
  const [description, setDescription] = useState("");
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  const last = useRef("");
  const labels = {
    "pending-review": "Waiting for review",
    "accepted-for-inclusion": "Accepted for inclusion",
    "needs-clarification": "More detail requested",
    "not-included": "Not included",
  };
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!description.trim()) {
      setMessage("Describe the extra requirement or change you would like.");
      return;
    }
    const signature = JSON.stringify([description.trim(), reason.trim()]);
    if (signature === last.current) return;
    addChangeRequest({
      description: description.trim(),
      reason: reason.trim(),
      timing: "",
      status: "pending-review",
      origin: "client",
    });
    last.current = signature;
    setDescription("");
    setReason("");
    setMessage(
      "Change sent for review in this demo. It has not been approved or added to the scope.",
    );
  }
  return (
    <>
      <header className="client-heading">
        <div>
          <h1>Request a change</h1>
          <p>
            New ideas are welcome. Your freelancer needs to review their effect
            on the project first.
          </p>
        </div>
      </header>
      {isSample && project ? (
        <form className="client-form client-section" onSubmit={submit}>
          <label>
            What would you like to add or change?
            <textarea
              value={description}
              maxLength={10000}
              rows={4}
              onChange={(e) => {
                setDescription(e.target.value);
                last.current = "";
              }}
            />
          </label>
          <label>
            Why is this needed? <span>Optional</span>
            <textarea
              value={reason}
              maxLength={5000}
              rows={2}
              onChange={(e) => setReason(e.target.value)}
            />
          </label>
          <button className="workspace-new-button">Submit demo change</button>
          <p role="status">{message}</p>
        </form>
      ) : (
        <section className="client-section">
          <p>
            {isSample
              ? "Start a project request before asking for changes."
              : "Shared change requests are not connected yet. Discuss any new requirements with your freelancer before treating them as agreed."}
          </p>
        </section>
      )}
      <section className="client-section">
        <h2>Your change requests</h2>
        {changeRequests.length ? (
          changeRequests.map((c) => (
            <article className="client-change" key={c.id}>
              <strong>{c.description}</strong>
              {c.reason && <p>{c.reason}</p>}
              <p>Status: {labels[c.status]}</p>
            </article>
          ))
        ) : (
          <p>No changes requested. Your current scope remains unchanged.</p>
        )}
      </section>
    </>
  );
}

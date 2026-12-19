import { MicInput, MicTextarea } from "./MicField";
import { WorkspaceUnavailable } from "../pages/WorkspaceUnavailable";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, Plus, X } from "lucide-react";


import { useProject } from "../../../shared/context/ProjectContext";
import { Tabs } from "../../../shared/components/shared";
import {
  demoFreelancer,
  validateClientRequest,
} from "../utils/clientWorkspace";
import { extractPdfText } from "../../../shared/utils/extractPdfText";
import { extractDocxText } from "../../../shared/utils/extractDocxText";
import {
  connectDeveloper,
  DeveloperConnectionError,
  completeDemoRequestConnection,
  getDeveloperConnection,
  type DeveloperConnection,
  type DeveloperProfile,
} from "../../../shared/utils/developerConnections";
import {
  analyzeGuestRequest,
  GuestAllowanceUsed,
} from "../../../shared/utils/guestAnalysis";
import { GuestRegistrationDialog } from "../../auth/components/GuestRegistrationDialog";
import "../styles/client.css";

export function ClientWorkspace() {
  const { pathname, hash } = useLocation();
  const page = pathname.split("/")[2] ?? "";
  const { clientWorkspace, isSample, setClientWorkspace } = useProject();
  const [developer, setDeveloper] = useState<DeveloperProfile | null>(null);
  const [demoAccount, setDemoAccount] = useState(false);
  const [connectionError, setConnectionError] = useState("");
  const [connectionNotice, setConnectionNotice] = useState("");
  const connectionDialog = useRef<HTMLDialogElement>(null);
  const connectionButton = useRef<HTMLButtonElement>(null);
  const initiallyConnected = useRef(clientWorkspace.connected);
  useEffect(() => {
    if (isSample) return;
    void getDeveloperConnection()
      .then((connection) => {
        setDeveloper(connection.developer);
        setDemoAccount(connection.demoAccount);
        setConnectionError("");
      })
      .catch((cause: unknown) => {
        if (
          cause instanceof DeveloperConnectionError &&
          cause.status === 401
        )
          return;
        setConnectionError(
          cause instanceof Error
            ? cause.message
            : "Could not check the developer connection. Please retry.",
        );
      });
  }, [isSample]);
  const connected = isSample ? clientWorkspace.connected : Boolean(developer);
  useEffect(() => {
    if (!initiallyConnected.current) connectionDialog.current?.showModal();
  }, []);
  useEffect(() => {
    if (hash === "#connect-freelancer") connectionDialog.current?.showModal();
  }, [hash, pathname]);
  useEffect(() => {
    if (connected) connectionDialog.current?.close();
  }, [connected]);
  async function completeDemoRequestOutput() {
    try {
      if (isSample) {
        setClientWorkspace((current) => ({ ...current, connected: false }));
      } else if (demoAccount) {
        await completeDemoRequestConnection();
        setDeveloper(null);
      }
      setConnectionNotice(
        "Your request output is ready. The demo developer connection has been ended. You can connect again for another request.",
      );
      setConnectionError("");
    } catch (cause) {
      setConnectionError(
        cause instanceof Error
          ? cause.message
          : "The request output is ready, but the demo connection could not be ended.",
      );
      throw cause;
    }
  }
  return (
    <div className="client-workspace">
      <dialog
        ref={connectionDialog}
        className="client-connect-dialog"
        aria-labelledby="client-connect-title"
        onClose={() => connectionButton.current?.focus()}
        onClick={(event) => {
          if (event.target === event.currentTarget)
            connectionDialog.current?.close();
        }}
      >
        <button
          type="button"
          className="client-dialog-close"
          aria-label="Close connection dialog"
          onClick={() => connectionDialog.current?.close()}
        >
          <X size={20} aria-hidden="true" />
        </button>
        <ConnectFreelancer
          onConnected={(profile) => {
            if (profile) {
              setDeveloper(profile.developer);
              setDemoAccount(profile.demoAccount);
            }
            setConnectionError("");
            setConnectionNotice("");
            connectionDialog.current?.close();
          }}
        />
      </dialog>
      {connectionNotice && <p role="status">{connectionNotice}</p>}
      {connectionError && <p role="alert">{connectionError}</p>}
      {!page || page === "projects" ? (
        <section className="client-home" aria-label="Developer connection">
          <div className="client-developer-row">
            <span className="client-developer-avatar" aria-hidden="true">
              {connected && isSample ? "SF" : "?"}
            </span>
            <div className="client-developer-details">
              <h1>
                {connected
                  ? isSample
                    ? demoFreelancer.name
                    : developer?.name
                  : "No developer connected"}
              </h1>
              {connected && isSample && (
                <p>Demo code: {demoFreelancer.code}</p>
              )}
              {connected && !isSample && developer?.phoneNumber && (
                <p>Developer mobile: {developer.phoneNumber}</p>
              )}
              <p className="client-connection-status">
                {connected
                  ? isSample
                    ? "Connected · demo only"
                    : "Connected"
                  : "Connect a developer to share requirements."}
              </p>
            </div>
            <button
              ref={connectionButton}
              type="button"
              className="workspace-secondary-action"
              onClick={() => connectionDialog.current?.showModal()}
            >
              {connected
                ? "Change Developer"
                : "Connect Developer"}
            </button>
          </div>
          <Link className="workspace-new-button" to="/workspace/analyze">
            <Plus size={18} aria-hidden="true" />
            Start New Request
          </Link>
        </section>
      ) : ["new", "analyze"].includes(page) ? (
        <ClientRequest
          demoAccount={demoAccount}
          developerConnected={connected}
          onDemoRequestOutput={completeDemoRequestOutput}
        />
      ) : ["questions", "changes"].includes(page) ? (
        <ClientInteraction changes={page === "changes"} />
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

function ClientInteraction({ changes }: { changes: boolean }) {
  const navigate = useNavigate();
  const { clientQuestions } = useProject();
  const unanswered = clientQuestions.filter(
    (question) => question.active && !question.response.trim(),
  ).length;
  return (
    <section className="client-interaction" aria-label="Interaction">
      <h1>Interaction</h1>
      <Tabs
        id="client-interaction"
        labels={[
          `Questions & Answers (${unanswered} unanswered)`,
          "Request Changes",
        ]}
        selected={changes ? 1 : 0}
        onSelect={(index) =>
          navigate(index ? "/workspace/changes" : "/workspace/questions")
        }
      >
        <div hidden={changes} className="client-tab-content">
          <ClientAnswers />
        </div>
        <div hidden={!changes} className="client-tab-content">
          <ClientChanges />
        </div>
      </Tabs>
    </section>
  );
}

function ConnectFreelancer({
  onConnected,
}: {
  onConnected: (connection: DeveloperConnection | null) => void;
}) {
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
    try {
      if (isSample) {
        await new Promise((resolve) => requestAnimationFrame(resolve));
        if (
          code.trim().toUpperCase() !== demoFreelancer.code &&
          code.trim() !== demoFreelancer.mobileNumber
        )
          setError(`That demo code was not found. Try ${demoFreelancer.code}.`);
        else setFound(true);
        return;
      }
      const connection = await connectDeveloper(code.trim());
      if (!connection.developer)
        throw new Error("The developer account could not be connected.");
      setClientWorkspace({ ...clientWorkspace, connected: true });
      onConnected(connection);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not connect to this developer. Please try again.",
      );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return (
    <section className="client-connection" id="connect-freelancer">
      <h2 id="client-connect-title">Connect with your developer</h2>
      {isSample && (
        <p className="client-demo-number">
          Demo : {demoFreelancer.mobileNumber}
        </p>
      )}
      <form onSubmit={(event) => void lookup(event)}>
        <label htmlFor="freelancer-code">
          Enter Your Developer Mobile Number
        </label>
        <div className="client-input-row">
          <input
            id="freelancer-code"
            type={isSample ? "text" : "tel"}
            inputMode={isSample ? "text" : "tel"}
            autoComplete={isSample ? "off" : "tel"}
            value={code}
            maxLength={80}
            onChange={(event) => {
              setCode(event.target.value);
              setFound(false);
              setError("");
            }}
            aria-describedby={
              "connection-feedback"
            }
            disabled={busy}
            required
          />
          <button className="workspace-new-button" disabled={busy}>
            {busy ? "Connecting…" : isSample ? "Find Developer" : "Connect Developer"}
          </button>
        </div>
      </form>
      <p id="connection-feedback" role={error ? "alert" : "status"}>
        {error ||
          (isSample
            ? "Demo only. No real account will be connected."
            : "Enter the developer's registered mobile number to connect.")}
      </p>
      {found && (
        <div className="client-confirm">
          <strong>{demoFreelancer.name}</strong>
          <p>
            {demoFreelancer.description} · {demoFreelancer.code}
          </p>
          <button
            type="button"
            className="workspace-new-button"
            onClick={() => {
              setClientWorkspace({ ...clientWorkspace, connected: true });
              onConnected(null);
            }}
          >
            Confirm Connection
          </button>
        </div>
      )}
    </section>
  );
}

function ClientRequest({
  demoAccount,
  developerConnected,
  onDemoRequestOutput,
}: {
  demoAccount: boolean;
  developerConnected: boolean;
  onDemoRequestOutput: () => Promise<void>;
}) {
  const {
    isSample,
    clientWorkspace,
    setClientWorkspace,
    submitDemoRequest,
    project,
    analysisResult,
    importAnalysis,
    requestDetails,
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
    if (
      pending.current ||
      submitted ||
      (!isSample && (!demoAccount || !developerConnected))
    )
      return;
    const validation = validateClientRequest(draft);
    if (validation) {
      setError(validation);
      return;
    }
    if (isSample && !clientWorkspace.connected) {
      setError("Connect with the sample freelancer before submitting.");
      return;
    }
    if (!isSample && !developerConnected) {
      setError("Connect with a developer before submitting your demo request.");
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
        const outputAvailable =
          draft.description === analysisResult?.request;
        submitDemoRequest();
        navigate(outputAvailable ? "/workspace/questions" : "/workspace/review");
        if (outputAvailable) {
          await new Promise<void>((resolve) =>
            requestAnimationFrame(() => resolve()),
          );
          await onDemoRequestOutput();
        }
      } else if (demoAccount) {
        const analysis = await analyzeGuestRequest(draft.description);
        const references = draft.references
          .split("\n")
          .map((reference) => reference.trim())
          .filter(Boolean);
        importAnalysis(analysis, [], [], {
          ...requestDetails,
          title: draft.title.trim(),
          references,
        });
        setClientWorkspace({
          ...clientWorkspace,
          submitted: { ...draft },
          answersSubmitted: false,
          scopeConfirmed: false,
          questionDrafts: {},
        });
        navigate("/workspace/requirements");
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => resolve()),
        );
        await onDemoRequestOutput();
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
      <h1>Requirements</h1>
      <GuestRegistrationDialog
        dialogRef={dialog}
        onClose={() => {
          dialog.current?.close();
          trigger.current?.focus();
        }}
      />
      <form
        className="client-form client-request-form"
        onSubmit={(e) => void submit(e)}
        aria-busy={busy}
      >
        <fieldset disabled={busy}>
          <legend>Your project request</legend>
          <label>
            Project name <span>Optional</span>
            <MicInput
              value={draft.title}
              maxLength={160}
              onChange={(e) => update("title", e.target.value)}
            />
          </label>
          <label htmlFor="client-idea">Describe your requirements</label>
          <MicTextarea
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
          {fileStatus && <p role="status">{fileStatus}</p>}
          <label>
            PDF Link / Reference Link{" "}
            <span>Optional · one address per line</span>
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
            : demoAccount
              ? "The demo request is analyzed live. After its output appears, the developer connection ends; reconnect to submit another request."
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
        <button
          ref={trigger}
          className="workspace-new-button"
          disabled={
            busy ||
            submitted ||
            (!isSample && (!demoAccount || !developerConnected))
          }
        >
          {busy
            ? demoAccount && !isSample
              ? "Analyzing request…"
              : "Please wait…"
            : demoAccount && !isSample
              ? "Analyze & Submit Request"
              : "Submit Requirements"}
        </button>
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
          <h2>Questions &amp; Answers</h2>
          <p>Answer what you can. “Unsure” is a useful answer too.</p>
        </div>
      </header>
      {!questions.length ? (
        <p>
          No developer questions yet. New questions will appear here when
          available.
        </p>
      ) : (
        <form className="client-form" onSubmit={submit}>
          <section className="client-section">
            <label htmlFor="answer-progress">
              {questions.length - count} unanswered · {count} of{" "}
              {questions.length} answers ready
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
            <section
              className={`client-section${response(q.id, q.response).trim() ? "" : " client-question-pending"}`}
              key={q.id}
            >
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
              {q.response.trim() && (
                <p className="client-note">Previous answer: {q.response}</p>
              )}
              <MicTextarea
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
      {clientQuestions.some(
        (question) => !question.active && question.response.trim(),
      ) && (
        <section className="client-section" aria-label="Previous answers">
          <h2>Previous answers</h2>
          {clientQuestions
            .filter((question) => !question.active && question.response.trim())
            .map((question) => (
              <article className="client-change" key={question.id}>
                <strong>{question.wording}</strong>
                <p>{question.response}</p>
              </article>
            ))}
        </section>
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
  const { analysisResult, project, deliverables, clientWorkspace, isSample } =
    useProject();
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
          <h2>Request Changes</h2>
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
            <MicTextarea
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
            <MicTextarea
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

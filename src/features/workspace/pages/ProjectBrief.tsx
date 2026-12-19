import { MicInput, MicTextarea } from "../components/MicField";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ReportLink as Link, ReportNavigation } from "../components/ReportNavigation";
import AlertCircle from "lucide-react/icons/alert-circle";
import ArrowLeft from "lucide-react/icons/arrow-left";
import ArrowRight from "lucide-react/icons/arrow-right";
import Clipboard from "lucide-react/icons/clipboard";
import RotateCcw from "lucide-react/icons/rotate-ccw";
import X from "lucide-react/icons/x";
import {
  projectExamples,
  type Finding,
} from "../../../shared/data/projectExamples";
import { useProject } from "../../../shared/context/ProjectContext";
import type {
  BriefDraft,
  BriefDraftSection,
  BriefOrigin,
} from "../../../shared/types/project";
import { verifyEvidence } from "../../../shared/utils/evidenceVerification";
import "../styles/brief.css";
import { useWorkingIdentity } from "../hooks/useWorkingIdentity";

const originLabels: Record<BriefOrigin, string> = {
  "source-confirmed": "Source-confirmed",
  unclear: "Unclear",
  missing: "Missing",
  "out-of-scope": "Out of scope",
  "user-added": "User-added",
  "user-edited": "User-edited",
};

function makeDemoDraft(request: string): BriefDraft | null {
  const example =
    projectExamples.find((item) => item.request === request) ??
    projectExamples[0];
  const confirmed = example.findings.filter(
    (finding) => finding.status === "confirmed" && !finding.exclusion,
  );
  const exclusions = example.findings.filter((finding) => finding.exclusion);
  const unclear = example.findings.filter(
    (finding) => finding.status === "unclear",
  );
  const missing = example.findings.filter(
    (finding) => finding.status === "missing",
  );

  const sections: BriefDraftSection[] = [
    {
      id: "overview",
      title: "Project Overview",
      text: example.summary,
      originalText: example.summary,
      origin: "source-confirmed",
    },
    {
      id: "scope",
      title: "Confirmed Scope",
      text: confirmed.map((finding) => `- ${finding.title}`).join("\n"),
      originalText: confirmed.map((finding) => `- ${finding.title}`).join("\n"),
      origin: "source-confirmed",
    },
    {
      id: "design",
      title: "Design and Experience",
      text: unclear.length
        ? unclear
            .map((finding) => `- ${finding.title}: To be confirmed`)
            .join("\n")
        : "No unclear design expectations are available.",
      originalText: unclear.length
        ? unclear
            .map((finding) => `- ${finding.title}: To be confirmed`)
            .join("\n")
        : "No unclear design expectations are available.",
      origin: "unclear",
    },
    {
      id: "exclusions",
      title: "Explicit Exclusions",
      text: exclusions.length
        ? exclusions
            .map((finding) => `- ${finding.title.replace(" exclusion", "")}`)
            .join("\n")
        : "No explicit exclusions are available.",
      originalText: exclusions.length
        ? exclusions
            .map((finding) => `- ${finding.title.replace(" exclusion", "")}`)
            .join("\n")
        : "No explicit exclusions are available.",
      origin: "out-of-scope",
    },
    {
      id: "open-decisions",
      title: "Open Decisions",
      text: [...unclear, ...missing]
        .map(
          (finding) =>
            `- ${finding.question || finding.title}: To be confirmed`,
        )
        .join("\n"),
      originalText: [...unclear, ...missing]
        .map(
          (finding) =>
            `- ${finding.question || finding.title}: To be confirmed`,
        )
        .join("\n"),
      origin: "missing",
    },
  ];

  return {
    projectTitle: example.title,
    originalProjectTitle: example.title,
    basedOnRequest: example.request,
    sections,
    userModified: false,
  };
}

// Keep unfinished edits only with this in-memory brief object. New projects,
// reset samples and separate providers cannot inherit another brief's drafts.
const pendingBriefEdits = new WeakMap<
  BriefDraft,
  {
    activeSection: string;
    editingSection: string | null;
    editText: string;
    projectTitleEditing: boolean;
    titleText: string;
  }
>();

export function ProjectBrief() {
  const { config, can } = useWorkingIdentity();
  const canEditBrief = can("editProfessionalBrief");
  const {
    analysisResult,
    briefDraft,
    setBriefDraft,
    updateBriefSection,
    updateBriefProjectTitle,
    draftRequest,
  } = useProject();
  const pendingEdit = briefDraft
    ? pendingBriefEdits.get(briefDraft)
    : undefined;
  const [activeSection, setActiveSection] = useState(
    pendingEdit?.activeSection ?? "overview",
  );
  const [editingSection, setEditingSection] = useState<string | null>(
    pendingEdit?.editingSection ?? null,
  );
  const [editText, setEditText] = useState(pendingEdit?.editText ?? "");
  const [projectTitleEditing, setProjectTitleEditing] = useState(
    pendingEdit?.projectTitleEditing ?? false,
  );
  const [titleText, setTitleText] = useState(pendingEdit?.titleText ?? "");
  const [copyStatus, setCopyStatus] = useState("");
  const [manualCopyOpen, setManualCopyOpen] = useState(false);
  const [resetSection, setResetSection] = useState<BriefDraftSection | null>(
    null,
  );
  const resetDialog = useRef<HTMLDialogElement>(null);
  const resetTrigger = useRef<HTMLButtonElement | null>(null);
  const evidenceDialog = useRef<HTMLDialogElement>(null);
  const [evidenceFinding, setEvidenceFinding] = useState<Finding | null>(null);

  useEffect(() => {
    if (briefDraft)
      pendingBriefEdits.set(briefDraft, {
        activeSection,
        editingSection,
        editText,
        projectTitleEditing,
        titleText,
      });
  }, [
    briefDraft,
    activeSection,
    editingSection,
    editText,
    projectTitleEditing,
    titleText,
  ]);

  useEffect(() => {
    if (!editingSection && !projectTitleEditing) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [editingSection, projectTitleEditing]);

  useEffect(() => {
    if (briefDraft) return;
    const generated = makeDemoDraft(draftRequest);
    if (generated) setBriefDraft(generated);
  }, [briefDraft, draftRequest, setBriefDraft]);

  useEffect(() => {
    if (resetSection) resetDialog.current?.showModal();
  }, [resetSection]);

  useEffect(() => {
    if (evidenceFinding) evidenceDialog.current?.showModal();
  }, [evidenceFinding]);

  if (!briefDraft) {
    return (
      <section className="brief-empty" aria-labelledby="brief-empty-title">
        <AlertCircle size={22} aria-hidden="true" />
        <h1 id="brief-empty-title">No project brief available.</h1>
        <p>Generate or select a project request before creating a document.</p>
        <Link className="workspace-new-button" to="/workspace/analyze">
          Go to Request Analyzer
          <ArrowRight size={17} aria-hidden="true" />
        </Link>
      </section>
    );
  }

  const example =
    analysisResult ??
    projectExamples.find(
      (item) => item.request === briefDraft.basedOnRequest,
    ) ??
    projectExamples[0];
  const staleRequest =
    Boolean(draftRequest) && draftRequest !== briefDraft.basedOnRequest;

  const active =
    briefDraft.sections.find((section) => section.id === activeSection) ??
    briefDraft.sections[0];

  function beginEdit(section: BriefDraftSection) {
    if (
      editingSection &&
      editingSection !== section.id &&
      editText !==
        briefDraft?.sections.find((item) => item.id === editingSection)?.text &&
      !window.confirm(
        "Replace the unfinished section edit? Cancel to keep it, or save it before editing another section.",
      )
    )
      return;
    setEditingSection(section.id);
    setEditText(section.text);
  }

  function cancelEdit() {
    setEditingSection(null);
    setEditText("");
  }

  function saveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingSection) return;
    const section = briefDraft?.sections.find(
      (item) => item.id === editingSection,
    );
    if (!section) return;
    updateBriefSection({
      ...section,
      text: editText,
      origin:
        editText === section.originalText
          ? section.originalText === section.text
            ? section.origin
            : section.origin
          : "user-edited",
    });
    setEditingSection(null);
  }

  function requestReset(
    section: BriefDraftSection,
    trigger: HTMLButtonElement,
  ) {
    resetTrigger.current = trigger;
    setResetSection(section);
  }

  function confirmReset() {
    if (!resetSection) return;
    updateBriefSection({
      ...resetSection,
      text: resetSection.originalText,
      origin:
        resetSection.origin === "user-edited"
          ? resetSection.id === "exclusions"
            ? "out-of-scope"
            : resetSection.id === "open-decisions"
              ? "missing"
              : "source-confirmed"
          : resetSection.origin,
    });
    resetDialog.current?.close();
    setResetSection(null);
    requestAnimationFrame(() => resetTrigger.current?.focus());
  }

  function closeReset() {
    resetDialog.current?.close();
    setResetSection(null);
    requestAnimationFrame(() => resetTrigger.current?.focus());
  }

  function formatBrief() {
    if (!briefDraft) return "";
    return [
      briefDraft.projectTitle,
      "",
      ...briefDraft.sections.flatMap((section) => [
        section.title,
        section.text,
        "",
      ]),
      "Review reminder: Review the brief before sharing. Unresolved decisions remain marked as To be confirmed.",
    ].join("\n");
  }

  async function copyText(text: string, label: string) {
    setCopyStatus("");
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Unsupported");
      await navigator.clipboard.writeText(text);
      setCopyStatus(`${label} copied.`);
    } catch {
      setManualCopyOpen(true);
      setCopyStatus(
        "Clipboard access is unavailable. Select the text below and copy it manually.",
      );
    }
  }

  function addUserNote(section: BriefDraftSection) {
    updateBriefSection({
      ...section,
      text: `${section.text}${section.text ? "\n" : ""}- User-added note: `,
      origin: "user-added",
    });
    beginEdit({
      ...section,
      text: `${section.text}${section.text ? "\n" : ""}- User-added note: `,
      origin: "user-added",
    });
  }

  function openEvidence(finding: Finding) {
    setEvidenceFinding(finding);
  }

  function closeEvidence() {
    evidenceDialog.current?.close();
    setEvidenceFinding(null);
  }

  const unresolved = [
    ...example.findings.filter((finding) => finding.status === "unclear"),
    ...example.findings.filter((finding) => finding.status === "missing"),
  ];

  return (
    <div className="project-brief">
      <ReportNavigation />
      <ol className="brief-workflow" aria-label="Project workflow">
        {["Request", "Requirements", "Brief", "Review"].map((stage) => (
          <li
            key={stage}
            className={stage === "Brief" ? "current" : ""}
            aria-current={stage === "Brief" ? "step" : undefined}
          >
            {stage}
          </li>
        ))}
      </ol>

      <header className="brief-heading">
        <div>
          <span className="workspace-eyebrow">
            {analysisResult?.id === "analysis"
              ? "AI analysis"
              : "Predefined demonstration"}
          </span>
          <h1>Turn understanding into action.</h1>
          <p>Refine your project brief using reviewed requirements.</p>
          <p className="role-page-guidance">{config.pageGuidance.brief}</p>
        </div>
        <div className="brief-status">
          <span>{briefDraft.userModified ? "Edited draft" : "Draft"}</span>
          {staleRequest ? <strong>Based on an earlier request</strong> : null}
        </div>
      </header>

      {staleRequest ? (
        <div className="brief-warning" role="status">
          <AlertCircle size={17} aria-hidden="true" />
          <p>
            The source request has changed. Existing edits remain preserved, but
            old evidence is not associated with the new request.
          </p>
        </div>
      ) : null}

      <div className="brief-toolbar" aria-label="Document actions">
        <button
          type="button"
          onClick={() => copyText(formatBrief(), "Project brief")}
        >
          <Clipboard size={16} aria-hidden="true" />
          Copy Brief
        </button>
        <button type="button" onClick={() => copyText(active.text, "Section")}>
          Copy Section
        </button>
        <Link to="/workspace/requirements">
          <ArrowLeft size={16} aria-hidden="true" />
          Return to Requirements
        </Link>
      </div>
      {copyStatus ? (
        <p className="brief-copy-status" role="status">
          {copyStatus}
        </p>
      ) : null}

      {manualCopyOpen ? (
        <label className="brief-manual-copy">
          Text for manual copying
          <textarea readOnly value={formatBrief()} rows={8} />
        </label>
      ) : null}

      <div className="brief-layout">
        <nav className="brief-outline" aria-label="Document sections">
          {briefDraft.sections.map((section) => (
            <button
              type="button"
              key={section.id}
              className={activeSection === section.id ? "active" : ""}
              aria-current={activeSection === section.id ? "true" : undefined}
              onClick={() => {
                setActiveSection(section.id);
              }}
            >
              {section.title}
            </button>
          ))}
        </nav>

        <article
          className="brief-document"
          aria-labelledby="brief-document-title"
        >
          <div className="document-title-row">
            {projectTitleEditing ? (
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  updateBriefProjectTitle(titleText);
                  setProjectTitleEditing(false);
                }}
              >
                <label htmlFor="brief-project-title">Project title</label>
                <MicInput
                  id="brief-project-title"
                  value={titleText}
                  onChange={(event) => setTitleText(event.target.value)}
                />
                <div>
                  <button type="submit">Save</button>
                  <button
                    type="button"
                    onClick={() => setProjectTitleEditing(false)}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <>
                <h2 id="brief-document-title">{briefDraft.projectTitle}</h2>
                {canEditBrief ? (
                  <button
                    type="button"
                    onClick={() => {
                      setTitleText(briefDraft.projectTitle);
                      setProjectTitleEditing(true);
                    }}
                  >
                    Edit title
                  </button>
                ) : null}
              </>
            )}
          </div>

          {briefDraft.sections.map((section) => (
            <section
              className={`brief-section${activeSection === section.id ? " active" : ""}`}
              id={`brief-${section.id}`}
              key={section.id}
            >
              <header>
                <div>
                  <h3>{section.title}</h3>
                  <span className={`origin origin-${section.origin}`}>
                    {originLabels[section.origin]}
                  </span>
                </div>
                {canEditBrief && editingSection !== section.id ? (
                  <div className="section-actions">
                    <button type="button" onClick={() => beginEdit(section)}>
                      Edit
                    </button>
                    {section.text !== section.originalText ? (
                      <button
                        type="button"
                        ref={resetTrigger}
                        onClick={(event) =>
                          requestReset(section, event.currentTarget)
                        }
                      >
                        <RotateCcw size={15} aria-hidden="true" />
                        Reset
                      </button>
                    ) : null}
                    {section.id === "scope" ||
                    section.id === "design" ||
                    section.id === "exclusions" ? (
                      <button
                        type="button"
                        onClick={() => addUserNote(section)}
                      >
                        Add note
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </header>

              {canEditBrief && editingSection === section.id ? (
                <form className="section-editor" onSubmit={saveEdit}>
                  <label htmlFor={`edit-${section.id}`}>
                    Edit {section.title}
                  </label>
                  <MicTextarea
                    id={`edit-${section.id}`}
                    value={editText}
                    rows={6}
                    onChange={(event) => setEditText(event.target.value)}
                  />
                  <div>
                    <button type="submit">Save Changes</button>
                    <button type="button" onClick={cancelEdit}>
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <div className="brief-section-text">
                  {section.text.split("\n").map((line, index) => (
                    <p key={`${section.id}-${index}`}>{line || "\u00a0"}</p>
                  ))}
                </div>
              )}

              {section.findingId ? (
                <button
                  type="button"
                  className="view-source"
                  onClick={() => {
                    const finding = example.findings.find(
                      (item) => item.id === section.findingId,
                    );
                    if (finding) openEvidence(finding);
                  }}
                >
                  View Source
                </button>
              ) : null}
            </section>
          ))}
        </article>

        <aside
          className="open-decisions"
          aria-labelledby="open-decisions-title"
        >
          <h2 id="open-decisions-title">Open decisions</h2>
          <p>
            These remain unresolved until confirmed through a supported
            workflow.
          </p>
          <div>
            {unresolved.slice(0, 6).map((finding) => (
              <button
                type="button"
                key={finding.id}
                onClick={() => openEvidence(finding)}
              >
                <span>
                  {finding.status === "missing" ? "Missing" : "Unclear"}
                </span>
                <strong>{finding.title}</strong>
                <small>{finding.question}</small>
              </button>
            ))}
          </div>
          <Link to="/workspace/questions">
            Continue to Client Questions
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </aside>
      </div>

      <footer className="brief-next">
        <Link
          className="workspace-secondary-action"
          to="/workspace/requirements"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          Back to Requirements
        </Link>
        <Link className="workspace-new-button" to="/workspace/deliverables">
          Continue to Deliverables
          <ArrowRight size={17} aria-hidden="true" />
        </Link>
      </footer>

      <dialog
        ref={resetDialog}
        className="brief-reset-dialog"
        aria-labelledby="reset-title"
        onCancel={(event) => {
          event.preventDefault();
          closeReset();
        }}
      >
        <div>
          <h2 id="reset-title">Reset this section?</h2>
          <p>
            This replaces your current text with the original generated section.
            This action does not change the underlying findings.
          </p>
          <div>
            <button type="button" onClick={closeReset}>
              Cancel
            </button>
            <button type="button" onClick={confirmReset}>
              Reset Section
            </button>
          </div>
        </div>
      </dialog>

      <dialog
        ref={evidenceDialog}
        className="brief-evidence-dialog"
        aria-labelledby="brief-evidence-title"
        onCancel={(event) => {
          event.preventDefault();
          closeEvidence();
        }}
      >
        {evidenceFinding ? (
          <div>
            <header>
              <div>
                <span>{evidenceFinding.status}</span>
                <h2 id="brief-evidence-title">{evidenceFinding.title}</h2>
              </div>
              <button
                type="button"
                aria-label="Close evidence"
                onClick={closeEvidence}
              >
                <X size={19} aria-hidden="true" />
              </button>
            </header>
            <div>
              <h3>Original extracted finding</h3>
              <p>{evidenceFinding.explanation}</p>
              {evidenceFinding.status === "missing" ? (
                <>
                  <h3>Source evidence</h3>
                  <p>Not specified in the original request.</p>
                </>
              ) : (
                <>
                  <h3>Exact source quote</h3>
                  <blockquote>{evidenceFinding.quote}</blockquote>
                  <p>
                    {verifyEvidence(example.request, evidenceFinding).state ===
                    "verified"
                      ? "Exact evidence verified."
                      : "Source evidence could not be verified."}
                  </p>
                </>
              )}
              {briefDraft.userModified ? (
                <p className="evidence-edited-note">
                  The original evidence belongs to the extracted finding, not
                  necessarily to any edited document wording.
                </p>
              ) : null}
            </div>
          </div>
        ) : null}
      </dialog>
    </div>
  );
}

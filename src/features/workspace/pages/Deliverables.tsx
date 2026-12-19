import { useEffect, useRef, useState, type FormEvent } from "react";
import { ReportLink as Link, ReportNavigation } from "../components/ReportNavigation";
import AlertCircle from "lucide-react/icons/alert-circle";
import ArrowLeft from "lucide-react/icons/arrow-left";
import ArrowRight from "lucide-react/icons/arrow-right";
import Clipboard from "lucide-react/icons/clipboard";
import Pencil from "lucide-react/icons/pencil";
import Plus from "lucide-react/icons/plus";
import RotateCcw from "lucide-react/icons/rotate-ccw";
import Trash2 from "lucide-react/icons/trash-2";
import X from "lucide-react/icons/x";
import {
  projectExamples,
  type Finding,
} from "../../../shared/data/projectExamples";
import { useProject } from "../../../shared/context/ProjectContext";
import type { DeliverableItem } from "../../../shared/types/project";
import { verifyEvidence } from "../../../shared/utils/evidenceVerification";
import "../styles/deliverables.css";
import { useWorkingIdentity } from "../hooks/useWorkingIdentity";

type Filter = "all" | "unchecked" | "checked" | "source" | "manual";

function makeDemoDeliverables(request: string): DeliverableItem[] {
  const example =
    projectExamples.find((item) => item.request === request) ??
    projectExamples[0];
  return example.findings
    .filter((finding) => finding.status === "confirmed" && !finding.exclusion)
    .map((finding) => ({
      id: `deliverable-${finding.id}`,
      title: finding.title,
      description: finding.explanation,
      originalTitle: finding.title,
      originalDescription: finding.explanation,
      origin: "source-confirmed" as const,
      checked: false,
      active: true,
      findingId: finding.id,
    }));
}

export function Deliverables() {
  const { role, config, can } = useWorkingIdentity();
  const canEditDeliverables = can("editProfessionalDeliverables");
  const {
    analysisResult,
    draftRequest,
    deliverables,
    setDeliverables,
    updateDeliverable,
    toggleDeliverable,
    removeDeliverable,
    resetDeliverable,
  } = useProject();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [pendingOpen, setPendingOpen] = useState(true);
  const [excludedOpen, setExcludedOpen] = useState(true);
  const [copyStatus, setCopyStatus] = useState("");
  const [manualCopy, setManualCopy] = useState("");
  const [editItem, setEditItem] = useState<DeliverableItem | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [formError, setFormError] = useState("");
  const [evidenceFinding, setEvidenceFinding] = useState<Finding | null>(null);
  const [removeItem, setRemoveItem] = useState<DeliverableItem | null>(null);
  const evidenceDialog = useRef<HTMLDialogElement>(null);
  const removeDialog = useRef<HTMLDialogElement>(null);
  const removeTrigger = useRef<HTMLButtonElement | null>(null);
  const manualId = useRef(0);

  useEffect(() => {
    if (!analysisResult && deliverables.length === 0) {
      setDeliverables(makeDemoDeliverables(draftRequest));
    }
  }, [analysisResult, deliverables.length, draftRequest, setDeliverables]);

  useEffect(() => {
    if (evidenceFinding) evidenceDialog.current?.showModal();
  }, [evidenceFinding]);

  useEffect(() => {
    if (removeItem) removeDialog.current?.showModal();
  }, [removeItem]);

  const example =
    analysisResult ??
    projectExamples.find((item) => item.request === draftRequest) ??
    projectExamples[0];
  const activeItems = deliverables.filter((item) => item.active);
  const checkedCount = activeItems.filter((item) => item.checked).length;
  const progress =
    activeItems.length === 0
      ? 0
      : Math.round((checkedCount / activeItems.length) * 100);
  const pending = example.findings.filter(
    (finding) => finding.status === "unclear" || finding.status === "missing",
  );
  const exclusions = example.findings.filter((finding) => finding.exclusion);

  const visibleItems = activeItems.filter((item) => {
    const matchesSearch = `${item.title} ${item.description}`
      .toLowerCase()
      .includes(search.trim().toLowerCase());
    const matchesFilter =
      filter === "all" ||
      (filter === "unchecked" && !item.checked) ||
      (filter === "checked" && item.checked) ||
      (filter === "source" && item.origin === "source-confirmed") ||
      (filter === "manual" &&
        (item.origin === "user-added" || item.origin === "user-edited"));
    return matchesSearch && matchesFilter;
  });

  function openAdd() {
    setNewTitle("");
    setNewDescription("");
    setFormError("");
    setAddOpen(true);
  }

  function submitDeliverable(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!newTitle.trim()) {
      setFormError("Enter a deliverable title.");
      return;
    }
    const excluded = exclusions.some((finding) =>
      finding.title
        .toLowerCase()
        .replace(" exclusion", "")
        .split(" ")
        .some(
          (word) => word.length > 3 && newTitle.toLowerCase().includes(word),
        ),
    );
    const item: DeliverableItem = {
      id: `user-${++manualId.current}`,
      title: newTitle.trim(),
      description: newDescription.trim(),
      originalTitle: newTitle.trim(),
      originalDescription: newDescription.trim(),
      origin: "user-added",
      checked: false,
      active: true,
      conflictWithExclusion: excluded,
    };
    setDeliverables([...deliverables, item]);
    setAddOpen(false);
    setFormError("");
  }

  function saveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editItem || !editItem.title.trim()) return;
    updateDeliverable({
      ...editItem,
      title: editItem.title.trim(),
      origin:
        editItem.title === editItem.originalTitle &&
        editItem.description === editItem.originalDescription
          ? editItem.origin
          : editItem.origin === "user-added"
            ? "user-added"
            : "user-edited",
    });
    setEditItem(null);
  }

  function confirmRemove() {
    if (!removeItem) return;
    removeDeliverable(removeItem.id);
    removeDialog.current?.close();
    setRemoveItem(null);
  }

  function closeRemove() {
    removeDialog.current?.close();
    setRemoveItem(null);
    requestAnimationFrame(() => removeTrigger.current?.focus());
  }

  function closeEvidence() {
    evidenceDialog.current?.close();
    setEvidenceFinding(null);
  }

  function openEvidence(item: DeliverableItem) {
    if (!item.findingId) return;
    const finding = example.findings.find(
      (exampleFinding) => exampleFinding.id === item.findingId,
    );
    if (finding) setEvidenceFinding(finding);
  }

  async function copyText(text: string, label: string) {
    setCopyStatus("");
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Unsupported");
      await navigator.clipboard.writeText(text);
      setCopyStatus(`${label} copied.`);
    } catch {
      setManualCopy(text);
      setCopyStatus(
        "Clipboard access is unavailable. Select the text below and copy it manually.",
      );
    }
  }

  function formatCompleteScope() {
    const title = example.title;
    const lines = [
      "PROJECT DELIVERABLES — DRAFT",
      title,
      "",
      ...activeItems.map(
        (item) =>
          `[${item.checked ? "x" : " "}] ${item.title} — ${
            item.origin === "to-be-confirmed"
              ? "To be confirmed"
              : item.origin === "source-confirmed"
                ? "Source-confirmed"
                : item.origin === "user-edited"
                  ? "User-edited"
                  : "User-added"
          }${item.description ? `\n    ${item.description}` : ""}`,
      ),
      "",
      "PENDING CLARIFICATION",
      ...pending.map((finding) => `- ${finding.title}`),
      "",
      "OUT OF SCOPE",
      ...exclusions.map(
        (finding) => `- ${finding.title.replace(" exclusion", "")}`,
      ),
      "",
      "Review reminder: Review this checklist before sharing. Checking an item does not indicate client approval.",
    ];
    return lines.join("\n");
  }

  return (
    <div className="deliverables-page">
      <ReportNavigation />
      <ol className="deliverables-workflow" aria-label="Project workflow">
        {["Request", "Requirements", "Brief", "Review"].map((stage) => (
          <li key={stage}>{stage}</li>
        ))}
      </ol>

      <header className="deliverables-heading">
        <div>
          <span className="workspace-eyebrow">
            {analysisResult?.id === "analysis"
              ? "AI analysis"
              : "Predefined demonstration"}
          </span>
          <h1>Clear expectations. Actionable deliverables.</h1>
          <p>
            Organize what needs to be delivered and what still needs
            clarification.
          </p>
          <p className="role-page-guidance">
            {config.pageGuidance.deliverables}
          </p>
        </div>
        <div className="deliverables-project">
          <span>Current project</span>
          <strong>{example.title}</strong>
        </div>
      </header>

      <section className="checklist-progress" aria-label="Checklist progress">
        <div>
          <span>
            {checkedCount} of {activeItems.length} deliverables checked
          </span>
          <strong>{progress}%</strong>
        </div>
        <progress value={checkedCount} max={activeItems.length || 1}>
          {progress}% checklist progress
        </progress>
      </section>

      <div className="deliverables-toolbar">
        {canEditDeliverables ? (
          <button type="button" onClick={openAdd}>
            <Plus size={16} aria-hidden="true" />
            Add Deliverable
          </button>
        ) : null}
        <button
          type="button"
          onClick={() =>
            copyText(formatCompleteScope(), "Complete delivery scope")
          }
        >
          <Clipboard size={16} aria-hidden="true" />
          Copy Checklist
        </button>
        <Link to="/workspace/brief">
          <ArrowLeft size={16} aria-hidden="true" />
          Back to Brief
        </Link>
      </div>

      {copyStatus ? (
        <p className="deliverables-copy-status" role="status">
          {copyStatus}
        </p>
      ) : null}
      {manualCopy ? (
        <label className="deliverables-manual-copy">
          Text for manual copying
          <textarea readOnly value={manualCopy} rows={10} />
        </label>
      ) : null}

      <div className="deliverables-tools">
        <label className="deliverables-search">
          <span className="sr-only">Search deliverables</span>
          <input
            type="search"
            value={search}
            placeholder="Search deliverables"
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <select
          value={filter}
          aria-label="Filter deliverables"
          onChange={(event) => setFilter(event.target.value as Filter)}
        >
          <option value="all">All deliverables</option>
          <option value="unchecked">Unchecked</option>
          <option value="checked">Checked</option>
          <option value="source">Source-confirmed</option>
          <option value="manual">User-added or edited</option>
        </select>
        <button
          type="button"
          onClick={() => {
            setSearch("");
            setFilter("all");
          }}
        >
          Clear Filters
        </button>
      </div>

      <p className="deliverables-result-count">
        {visibleItems.length} of {activeItems.length} active deliverables
      </p>

      <section
        className="active-deliverables"
        aria-labelledby="active-deliverables-title"
      >
        <h2 id="active-deliverables-title">Active deliverables</h2>
        {visibleItems.length === 0 ? (
          <div className="deliverables-empty">
            <h3>No deliverables match your current filters.</h3>
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setFilter("all");
              }}
            >
              Clear Filters
            </button>
          </div>
        ) : (
          visibleItems.map((item) => (
            <article
              className={
                item.checked ? "deliverable-row checked" : "deliverable-row"
              }
              key={item.id}
            >
              <label className="deliverable-check">
                <input
                  type="checkbox"
                  checked={item.checked}
                  disabled={!canEditDeliverables}
                  onChange={() => toggleDeliverable(item.id)}
                />
                <span className="sr-only">Mark {item.title} checked</span>
              </label>
              <div className="deliverable-content">
                <div className="deliverable-title-line">
                  <h3>{item.title}</h3>
                  <span className={`deliverable-origin ${item.origin}`}>
                    {item.origin === "to-be-confirmed"
                      ? "To be confirmed"
                      : item.origin === "source-confirmed"
                        ? "Source-confirmed"
                        : item.origin === "user-added"
                          ? "User-added"
                          : "User-edited"}
                  </span>
                </div>
                {item.description ? <p>{item.description}</p> : null}
                {item.conflictWithExclusion ? (
                  <p className="deliverable-conflict">
                    <AlertCircle size={15} aria-hidden="true" />
                    Conflict with an explicit exclusion. This remains a manual
                    addition until clarified.
                  </p>
                ) : null}
              </div>
              <div className="deliverable-actions">
                {canEditDeliverables ? (
                  <>
                    {canEditDeliverables &&
                    item.origin !== "source-confirmed" ? (
                      <button type="button" onClick={() => setEditItem(item)}>
                        <Pencil size={15} aria-hidden="true" />
                        Edit
                      </button>
                    ) : (
                      <button type="button" onClick={() => setEditItem(item)}>
                        <Pencil size={15} aria-hidden="true" />
                        Edit
                      </button>
                    )}
                    {item.findingId ? (
                      <button type="button" onClick={() => openEvidence(item)}>
                        View Source
                      </button>
                    ) : null}
                  </>
                ) : null}
                <button
                  type="button"
                  onClick={() =>
                    copyText(
                      `${item.title}\n${item.description}\nOrigin: ${
                        item.origin === "to-be-confirmed"
                          ? "To be confirmed"
                          : item.origin === "source-confirmed"
                            ? "Source-confirmed"
                            : item.origin === "user-edited"
                              ? "User-edited"
                              : "User-added"
                      }`,
                      "Deliverable",
                    )
                  }
                >
                  <Clipboard size={15} aria-hidden="true" />
                  Copy
                </button>
                {item.origin !== "source-confirmed" ? (
                  <button
                    type="button"
                    onClick={(event) => {
                      removeTrigger.current = event.currentTarget;
                      setRemoveItem(item);
                    }}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                    Remove
                  </button>
                ) : (canEditDeliverables &&
                    item.title !== item.originalTitle) ||
                  item.description !== item.originalDescription ? (
                  <button
                    type="button"
                    onClick={() => resetDeliverable(item.id)}
                  >
                    <RotateCcw size={15} aria-hidden="true" />
                    Reset
                  </button>
                ) : null}
              </div>
            </article>
          ))
        )}
      </section>

      <details
        className="deliverables-disclosure"
        open={pendingOpen}
        onToggle={(event) => setPendingOpen(event.currentTarget.open)}
      >
        <summary>Pending clarification ({pending.length})</summary>
        <p>
          These items require clarification before they become confirmed
          deliverables.
        </p>
        <div>
          {pending.map((finding) => (
            <article key={finding.id}>
              <span>
                {finding.status === "missing" ? "Missing" : "Unclear"}
              </span>
              <h3>{finding.title}</h3>
              {finding.question ? <p>{finding.question}</p> : null}
              <Link to="/workspace/questions">Discuss in Client Questions</Link>
            </article>
          ))}
        </div>
      </details>

      <details
        className="deliverables-disclosure out-of-scope"
        open={excludedOpen}
        onToggle={(event) => setExcludedOpen(event.currentTarget.open)}
      >
        <summary>Out of scope ({exclusions.length})</summary>
        {exclusions.map((finding) => (
          <article key={finding.id}>
            <h3>{finding.title.replace(" exclusion", "")}</h3>
            <p>{finding.explanation}</p>
            <button type="button" onClick={() => setEvidenceFinding(finding)}>
              View Source
            </button>
          </article>
        ))}
      </details>

      <footer className="deliverables-next">
        <Link className="workspace-secondary-action" to="/workspace/brief">
          <ArrowLeft size={16} aria-hidden="true" />
          Back to Brief
        </Link>
        <Link
          className="workspace-new-button"
          to={
            role === "freelancer" ? "/workspace/review" : "/workspace/questions"
          }
        >
          {role === "freelancer"
            ? "Continue to Review and Copy"
            : "Continue to Client Questions"}
          <ArrowRight size={17} aria-hidden="true" />
        </Link>
      </footer>

      {addOpen ? (
        <dialog
          open
          className="deliverable-add-dialog"
          aria-labelledby="add-deliverable-title"
          onCancel={(event) => {
            event.preventDefault();
            setAddOpen(false);
          }}
        >
          <form onSubmit={submitDeliverable}>
            <h2 id="add-deliverable-title">Add deliverable</h2>
            <label>
              Deliverable title
              <input
                value={newTitle}
                onChange={(event) => setNewTitle(event.target.value)}
                aria-describedby={
                  formError ? "deliverable-form-error" : undefined
                }
              />
            </label>
            <label>
              Description <span>Optional</span>
              <textarea
                value={newDescription}
                rows={4}
                onChange={(event) => setNewDescription(event.target.value)}
              />
            </label>
            {formError ? (
              <p
                id="deliverable-form-error"
                className="deliverable-form-error"
                role="alert"
              >
                {formError}
              </p>
            ) : null}
            <div>
              <button type="button" onClick={() => setAddOpen(false)}>
                Cancel
              </button>
              <button type="submit">Add Deliverable</button>
            </div>
          </form>
        </dialog>
      ) : null}

      {editItem ? (
        <dialog
          open
          className="deliverable-edit-dialog"
          aria-labelledby="edit-deliverable-title"
          onCancel={(event) => {
            event.preventDefault();
            setEditItem(null);
          }}
        >
          <form onSubmit={saveEdit}>
            <h2 id="edit-deliverable-title">Edit deliverable</h2>
            <label>
              Deliverable title
              <input
                value={editItem.title}
                onChange={(event) =>
                  setEditItem({ ...editItem, title: event.target.value })
                }
              />
            </label>
            <label>
              Description
              <textarea
                value={editItem.description}
                rows={4}
                onChange={(event) =>
                  setEditItem({ ...editItem, description: event.target.value })
                }
              />
            </label>
            {editItem.origin !== "user-added" ? (
              <p>
                Editing changes the working item, not the original extracted
                finding.
              </p>
            ) : null}
            <div>
              <button type="button" onClick={() => setEditItem(null)}>
                Cancel
              </button>
              <button type="submit" disabled={!editItem.title.trim()}>
                Save Changes
              </button>
            </div>
          </form>
        </dialog>
      ) : null}

      <dialog
        ref={removeDialog}
        className="deliverable-remove-dialog"
        aria-labelledby="remove-deliverable-title"
        onCancel={(event) => {
          event.preventDefault();
          closeRemove();
        }}
      >
        <div>
          <h2 id="remove-deliverable-title">Remove deliverable?</h2>
          <p>
            This removes it from your working checklist. It does not delete or
            change the original requirement finding.
          </p>
          <div>
            <button type="button" onClick={closeRemove}>
              Cancel
            </button>
            <button type="button" onClick={confirmRemove}>
              Remove from Checklist
            </button>
          </div>
        </div>
      </dialog>

      <dialog
        ref={evidenceDialog}
        className="deliverable-evidence-dialog"
        aria-labelledby="deliverable-evidence-title"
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
                <h2 id="deliverable-evidence-title">{evidenceFinding.title}</h2>
              </div>
              <button
                type="button"
                aria-label="Close evidence"
                onClick={closeEvidence}
              >
                <X size={19} aria-hidden="true" />
              </button>
            </header>
            <p>{evidenceFinding.explanation}</p>
            {evidenceFinding.quote ? (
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
            ) : (
              <p>Not specified in the original request.</p>
            )}
          </div>
        ) : null}
      </dialog>
    </div>
  );
}

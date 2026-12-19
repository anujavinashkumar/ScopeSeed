import { MicInput, MicTextarea } from "../components/MicField";
import { ClientSharing } from "../components/ClientSharing";
import { useContext, useEffect, useRef, useState, type FormEvent } from "react";
import { ReportLink as Link, ReportNavigation } from "../components/ReportNavigation";
import { ArrowLeft, ArrowRight, Clipboard, Pencil, Plus, RotateCcw, Trash2, X } from "lucide-react";







import {
  type Finding,
} from "../../../shared/data/projectExamples";
import { useProject } from "../../../shared/context/ProjectContext";
import type {
  ClientQuestion,
  QuestionPriority,
  QuestionResolution,
} from "../../../shared/types/project";
import { verifyEvidence } from "../../../shared/utils/evidenceVerification";
import "../styles/questions.css";
import { useWorkingIdentity } from "../hooks/useWorkingIdentity";
import { FreelancerReanalysis } from "../components/FreelancerWorkspace";

type QuestionFilter =
  | "all"
  | "open"
  | "resolved"
  | "user-added"
  | "high"
  | "medium"
  | "low"
  | "unassigned";

import { SampleConversationContext } from "../utils/reportNavigation";

export function ClientQuestions() {
  const conversation = useContext(SampleConversationContext);
  const { role, config, can } = useWorkingIdentity();
  const canCreateQuestions = can("createClarificationQuestions");
  const canRecordProjectQuestion = can("recordProjectQuestion");
  const canAnswerQuestions = can("answerClarificationQuestions");
  const {
    analysisResult,
    isSample,
    clientQuestions,
    setClientQuestions,
    updateClientQuestion,
    removeClientQuestion,
  } = useProject();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<QuestionFilter>("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editQuestion, setEditQuestion] = useState<ClientQuestion | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [newWording, setNewWording] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const [newPriority, setNewPriority] =
    useState<QuestionPriority>("unassigned");
  const [newExplanation, setNewExplanation] = useState("");
  const [formError, setFormError] = useState("");
  const [copyStatus, setCopyStatus] = useState("");
  const [manualCopy, setManualCopy] = useState("");
  const [removeQuestion, setRemoveQuestion] = useState<ClientQuestion | null>(
    null,
  );
  const [evidenceFinding, setEvidenceFinding] = useState<Finding | null>(null);
  const removeDialog = useRef<HTMLDialogElement>(null);
  const evidenceDialog = useRef<HTMLDialogElement>(null);
  const manualId = useRef(0);
  const addDialog = useRef<HTMLDialogElement>(null);
  const editDialog = useRef<HTMLDialogElement>(null);
  const questionTrigger = useRef<HTMLElement | null>(null);
  const editingQuestion = Boolean(editQuestion);
  useEffect(() => {
    const dialog = addOpen ? addDialog.current : editingQuestion ? editDialog.current : null;
    if (!dialog || dialog.open) return;
    questionTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog.showModal();
    return () => { questionTrigger.current?.focus(); };
  }, [addOpen, editingQuestion]);

  useEffect(() => {
    if (removeQuestion) removeDialog.current?.showModal();
  }, [removeQuestion]);

  useEffect(() => {
    if (evidenceFinding) evidenceDialog.current?.showModal();
  }, [evidenceFinding]);

  const example = analysisResult;
  const activeQuestions = clientQuestions.filter((question) => question.active);
  const openQuestions = activeQuestions.filter(
    (question) => question.resolution !== "resolved",
  );
  const resolvedQuestions = activeQuestions.filter(
    (question) => question.resolution === "resolved",
  );
  const visibleQuestions = activeQuestions
    .filter((question) => {
      const matchesSearch = [
        question.wording,
        question.category,
        question.explanation,
        question.response,
      ]
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase());
      const matchesFilter =
        filter === "all" ||
        (filter === "open" && question.resolution !== "resolved") ||
        (filter === "resolved" && question.resolution === "resolved") ||
        (filter === "user-added" && question.origin === "user-added") ||
        (filter === "high" && question.priority === "high") ||
        (filter === "medium" && question.priority === "medium") ||
        (filter === "low" && question.priority === "low") ||
        (filter === "unassigned" && question.priority === "unassigned");
      return matchesSearch && matchesFilter;
    })
    .sort((a, b) =>
      role === "freelancer"
        ? { high: 0, medium: 1, low: 2, unassigned: 3 }[a.priority] -
          { high: 0, medium: 1, low: 2, unassigned: 3 }[b.priority]
        : 0,
    );

  function openAdd() {
    setNewWording("");
    setNewCategory("");
    setNewPriority("unassigned");
    setNewExplanation("");
    setFormError("");
    setAddOpen(true);
  }

  function addQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!newWording.trim()) {
      setFormError("Enter a client question.");
      return;
    }
    const question: ClientQuestion = {
      id: `user-question-${++manualId.current}`,
      wording: newWording.trim(),
      originalWording: newWording.trim(),
      priority: newPriority,
      category: newCategory.trim() || "Uncategorized",
      explanation: newExplanation.trim(),
      origin: "user-added",
      response: "",
      resolution: "open",
      active: true,
    };
    setClientQuestions([...clientQuestions, question]);
    setAddOpen(false);
    setFormError("");
  }

  function saveQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editQuestion || !editQuestion.wording.trim()) {
      setFormError("Enter a client question.");
      return;
    }
    const next: ClientQuestion = {
      ...editQuestion,
      wording: editQuestion.wording.trim(),
      origin:
        editQuestion.origin === "user-added"
          ? "user-added"
          : editQuestion.wording === editQuestion.originalWording
            ? "generated"
            : "user-edited",
      resolution:
        editQuestion.wording !== editQuestion.originalWording &&
        editQuestion.resolution !== "open"
          ? "open"
          : editQuestion.resolution,
    };
    updateClientQuestion(next);
    setEditQuestion(null);
  }

  function resetQuestion(question: ClientQuestion) {
    updateClientQuestion({
      ...question,
      wording: question.originalWording,
      origin: question.origin === "user-added" ? "user-added" : "generated",
    });
  }

  function closeRemove() {
    removeDialog.current?.close();
    setRemoveQuestion(null);
  }

  function confirmRemove() {
    if (!removeQuestion) return;
    removeClientQuestion(removeQuestion.id);
    removeDialog.current?.close();
    setRemoveQuestion(null);
  }

  function openEvidence(question: ClientQuestion) {
    if (!question.findingId) return;
    const finding = example?.findings.find(
      (item) => item.id === question.findingId,
    );
    if (finding) setEvidenceFinding(finding);
  }

  function closeEvidence() {
    evidenceDialog.current?.close();
    setEvidenceFinding(null);
  }

  function updateResolution(
    question: ClientQuestion,
    resolution: QuestionResolution,
  ) {
    if (resolution === "resolved" && !question.response.trim()) return;
    updateClientQuestion({ ...question, resolution });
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

  function formatQuestions(questions: ClientQuestion[]) {
    return [
      "CLIENT CLARIFICATION QUESTIONS",
      "",
      ...questions.map(
        (question, index) => `${index + 1}. ${question.wording}`,
      ),
      "",
      "Review reminder: Questions remain open until reviewed and resolved explicitly.",
    ].join("\n");
  }

  if (!analysisResult) return <section><h1>Analyze a request first</h1><Link to="/workspace/analyze">Analyze Request</Link></section>;

  return (
    <div className="client-questions-page">
      <ReportNavigation />

      <header className="questions-heading">
        <div>
          <span className="workspace-eyebrow">
            {isSample ? "Sample project" : "Project questions"}
          </span>
          {role === "freelancer" ? <h2>Questions and client responses</h2> : <h1>Questions and client responses</h1>}
          <p>Resolve uncertainty before committing to project scope.</p>
          <p className="role-page-guidance">{config.pageGuidance.questions}</p>
        </div>
        <div className="questions-project">
          <span>Current project</span>
          <strong>{example?.title ?? "Current request"}</strong>
        </div>
      </header>

      <section className="question-summary" aria-label="Question summary">
        <div>
          <span>Total questions</span>
          <strong>{activeQuestions.length}</strong>
        </div>
        <div>
          <span>Open questions</span>
          <strong>{openQuestions.length}</strong>
        </div>
        <div>
          <span>Resolved questions</span>
          <strong>{resolvedQuestions.length}</strong>
        </div>
        <div>
          <span>Priority assigned</span>
          <strong>
            {
              activeQuestions.filter(
                (question) => question.priority !== "unassigned",
              ).length
            }
          </strong>
        </div>
      </section>

      <div className="questions-toolbar">
        {canCreateQuestions && <ClientSharing />}
        {canCreateQuestions || canRecordProjectQuestion ? (
          <button type="button" onClick={openAdd}>
            <Plus size={16} aria-hidden="true" />
            Add Question
          </button>
        ) : null}
        <button
          type="button"
          onClick={() =>
            copyText(formatQuestions(openQuestions), "Open questions")
          }
        >
          <Clipboard size={16} aria-hidden="true" />
          Copy Open Questions
        </button>
        <button
          type="button"
          onClick={() =>
            copyText(formatQuestions(activeQuestions), "All questions")
          }
        >
          Copy All Questions
        </button>
        <Link to="/workspace/brief">
          <ArrowLeft size={16} aria-hidden="true" />
          Project Brief
        </Link>
      </div>

      {copyStatus ? (
        <p className="questions-copy-status" role="status">
          {copyStatus}
        </p>
      ) : null}
      {manualCopy ? (
        <label className="questions-manual-copy">
          Text for manual copying
          <textarea readOnly value={manualCopy} rows={8} />
        </label>
      ) : null}

      <div className="questions-tools">
        <label className="questions-search">
          <span className="sr-only">Search questions</span>
          <input
            type="search"
            value={search}
            placeholder="Search questions"
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <select
          value={filter}
          aria-label="Filter questions"
          onChange={(event) => setFilter(event.target.value as QuestionFilter)}
        >
          <option value="all">All questions</option>
          <option value="open">Open</option>
          <option value="resolved">Resolved</option>
          <option value="high">High priority</option>
          <option value="medium">Medium priority</option>
          <option value="low">Low priority</option>
          <option value="unassigned">Priority not assigned</option>
          <option value="user-added">User-added</option>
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

      <p className="questions-result-count">
        {visibleQuestions.length} of {activeQuestions.length} questions
      </p>

      <section className="questions-list" aria-label="Clarification questions">
        {visibleQuestions.length === 0 ? (
          <div className="questions-empty">
            <h2>No questions match your current filters.</h2>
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
          visibleQuestions.map((question) => (
            <article
              className={`question-row ${
                expandedId === question.id ? "expanded" : ""
              }`}
              key={question.id}
            >
              <button
                type="button"
                className="question-expand"
                aria-expanded={expandedId === question.id}
                aria-controls={expandedId === question.id ? `question-details-${question.id}` : undefined}
                onClick={() =>
                  setExpandedId(expandedId === question.id ? null : question.id)
                }
              >
                <span
                  className={`question-priority priority-${question.priority}`}
                >
                  {question.priority === "unassigned"
                    ? "Priority not assigned"
                    : `${question.priority} priority`}
                </span>
                <strong>{question.wording}</strong>
                <span className="question-status">
                  {question.resolution === "resolved"
                    ? "Resolved"
                    : question.resolution === "response-recorded"
                      ? "Response recorded"
                      : "Open"}
                </span>
              </button>

              {conversation && <div className="question-demo-response">
                {question.response.trim() ? <p><strong>Client response:</strong> {question.response}</p> : conversation.pendingIds.includes(question.id) ? <p role="status">Awaiting response</p> : conversation.sendableIds.includes(question.id) ? <button type="button" className="workspace-secondary-action" onClick={() => conversation.askQuestions([question.id])}>Send Question</button> : <p>No predefined reply. Record this clarification manually.</p>}
              </div>}

              {expandedId === question.id ? (
                <div className="question-details" id={`question-details-${question.id}`}>
                  <div className="question-origin">
                    <span>{question.category}</span>
                    <span>
                      {question.origin === "generated"
                        ? "Generated question"
                        : question.origin === "user-edited"
                          ? "User-edited"
                          : "User-added"}
                    </span>
                  </div>
                  <h3>Why this question matters</h3>
                  {question.explanation ? (
                    <p>{question.explanation}</p>
                  ) : (
                    <p>No explanation was supplied for this question.</p>
                  )}

                  {question.findingId ? (
                    <button
                      type="button"
                      className="question-source"
                      onClick={() => openEvidence(question)}
                    >
                      View Source
                    </button>
                  ) : (
                    <p className="question-no-source">
                      No source reference is attached to this user-added
                      question.
                    </p>
                  )}

                  {canAnswerQuestions ? (
                    <label className="question-response">
                      {conversation ? "Review client response" : "Client response - recorded manually"}
                      <MicTextarea
                        id={`client-response-${question.id}`}
                        value={question.response}
                        rows={4}
                        placeholder="Record what the client clarified..."
                        onChange={(event) => {
                          const response = event.target.value;
                          updateClientQuestion({
                            ...question,
                            response,
                            resolution:
                              response.trim() &&
                              question.resolution === "resolved"
                                ? "open"
                                : response.trim()
                                  ? "response-recorded"
                                  : "open",
                          });
                        }}
                      />
                    </label>
                  ) : null}

                  {canCreateQuestions && (!conversation || conversation.responsesVisible) ? (
                    <div className="question-resolution">
                      {question.resolution === "resolved" ? (
                        <button
                          type="button"
                          onClick={() =>
                            updateClientQuestion({
                              ...question,
                              resolution: "open",
                            })
                          }
                        >
                          Reopen
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={!question.response.trim()}
                          onClick={() => updateResolution(question, "resolved")}
                        >
                          Mark Resolved
                        </button>
                      )}
                    </div>
                  ) : null}

                  <div className="question-actions">
                    {canCreateQuestions ||
                    (question.origin === "user-added" &&
                      canRecordProjectQuestion) ? (
                      <button
                        type="button"
                        onClick={() => setEditQuestion(question)}
                      >
                        <Pencil size={15} aria-hidden="true" />
                        Edit
                      </button>
                    ) : null}
                    {(canCreateQuestions ||
                      (question.origin === "user-added" &&
                        canRecordProjectQuestion)) &&
                    (question.origin !== "generated" ||
                      question.wording !== question.originalWording) ? (
                      <button
                        type="button"
                        onClick={() => resetQuestion(question)}
                      >
                        <RotateCcw size={15} aria-hidden="true" />
                        Reset
                      </button>
                    ) : null}
                    {(canCreateQuestions ||
                      (question.origin === "user-added" &&
                        canRecordProjectQuestion)) &&
                    question.origin !== "generated" ? (
                      <button
                        type="button"
                        onClick={() => setRemoveQuestion(question)}
                      >
                        <Trash2 size={15} aria-hidden="true" />
                        Remove
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => copyText(question.wording, "Question")}
                    >
                      <Clipboard size={15} aria-hidden="true" />
                      Copy
                    </button>
                  </div>
                </div>
              ) : null}
            </article>
          ))
        )}
      </section>

      {clientQuestions.some(question => !question.active && question.response.trim()) && (
        <details className="questions-previous-responses">
          <summary>Previous client responses</summary>
          {clientQuestions.filter(question => !question.active && question.response.trim()).map(question => (
            <article key={question.id}><h3>{question.wording}</h3><p>{question.response}</p></article>
          ))}
        </details>
      )}
      {can("editOwnRequest") && (!conversation ? <FreelancerReanalysis /> : conversation.responsesVisible && <Link className="workspace-secondary-action" to="/workspace/brief">Refine Project Brief</Link>)}
      <footer className="questions-next">
        <Link
          className="workspace-secondary-action"
          to="/workspace/requirements"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          Back to Analysis
        </Link>
        <Link
          className="workspace-new-button"
          to="/workspace/brief"
        >
          Continue to Brief
          <ArrowRight size={17} aria-hidden="true" />
        </Link>
      </footer>

      {addOpen ? (
        <dialog
          ref={addDialog}
          className="question-add-dialog"
          aria-labelledby="add-question-title"
          onCancel={(event) => {
            event.preventDefault();
            setAddOpen(false);
          }}
        >
          <form onSubmit={addQuestion}>
            <h2 id="add-question-title">Add question</h2>
            <label>
              Question wording
              <MicTextarea
                value={newWording}
                rows={3}
                onChange={(event) => setNewWording(event.target.value)}
              />
            </label>
            <label>
              Category <span>Optional</span>
              <MicInput
                value={newCategory}
                onChange={(event) => setNewCategory(event.target.value)}
                placeholder="Uncategorized"
              />
            </label>
            <label>
              Priority <span>Optional</span>
              <select
                value={newPriority}
                onChange={(event) =>
                  setNewPriority(event.target.value as QuestionPriority)
                }
              >
                <option value="unassigned">Priority not assigned</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </label>
            <label>
              Explanation <span>Optional</span>
              <MicTextarea
                value={newExplanation}
                rows={3}
                onChange={(event) => setNewExplanation(event.target.value)}
              />
            </label>
            {formError ? (
              <p className="question-form-error" role="alert">
                {formError}
              </p>
            ) : null}
            <div>
              <button type="button" onClick={() => setAddOpen(false)}>
                Cancel
              </button>
              <button type="submit">Add Question</button>
            </div>
          </form>
        </dialog>
      ) : null}

      {editQuestion ? (
        <dialog
          ref={editDialog}
          className="question-edit-dialog"
          aria-labelledby="edit-question-title"
          onCancel={(event) => {
            event.preventDefault();
            setEditQuestion(null);
            setFormError("");
          }}
        >
          <form onSubmit={saveQuestion}>
            <h2 id="edit-question-title">Edit question</h2>
            <label>
              Question wording
              <MicTextarea
                value={editQuestion.wording}
                rows={3}
                onChange={(event) =>
                  setEditQuestion({
                    ...editQuestion,
                    wording: event.target.value,
                  })
                }
              />
            </label>
            <label>
              Category
              <MicInput
                value={editQuestion.category}
                onChange={(event) =>
                  setEditQuestion({
                    ...editQuestion,
                    category: event.target.value,
                  })
                }
              />
            </label>
            <label>
              Priority
              <select
                value={editQuestion.priority}
                onChange={(event) =>
                  setEditQuestion({
                    ...editQuestion,
                    priority: event.target.value as QuestionPriority,
                  })
                }
              >
                <option value="unassigned">Priority not assigned</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </label>
            <label>
              Explanation
              <MicTextarea
                value={editQuestion.explanation}
                rows={3}
                onChange={(event) =>
                  setEditQuestion({
                    ...editQuestion,
                    explanation: event.target.value,
                  })
                }
              />
            </label>
            {editQuestion.resolution !== "open" ? (
              <p className="question-resolution-warning">
                Editing this question reopens its previous resolution state.
              </p>
            ) : null}
            {formError ? (
              <p className="question-form-error" role="alert">
                {formError}
              </p>
            ) : null}
            <div>
              <button
                type="button"
                onClick={() => {
                  setEditQuestion(null);
                  setFormError("");
                }}
              >
                Cancel
              </button>
              <button type="submit" disabled={!editQuestion.wording.trim()}>
                Save Changes
              </button>
            </div>
          </form>
        </dialog>
      ) : null}

      <dialog
        ref={removeDialog}
        className="question-remove-dialog"
        aria-labelledby="remove-question-title"
        onCancel={(event) => {
          event.preventDefault();
          closeRemove();
        }}
      >
        <div>
          <h2 id="remove-question-title">Remove question?</h2>
          <p>
            This removes the item from the working question list. It does not
            change or delete the underlying requirement finding.
          </p>
          <div>
            <button type="button" onClick={closeRemove}>
              Cancel
            </button>
            <button type="button" onClick={confirmRemove}>
              Remove Question
            </button>
          </div>
        </div>
      </dialog>

      <dialog
        ref={evidenceDialog}
        className="question-evidence-dialog"
        aria-labelledby="question-evidence-title"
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
                <h2 id="question-evidence-title">{evidenceFinding.title}</h2>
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
            {evidenceFinding.status === "missing" ? (
              <p>Not specified in the original request.</p>
            ) : (
              <>
                <h3>Exact source quote</h3>
                <blockquote>{evidenceFinding.quote}</blockquote>
                <p>
                  {verifyEvidence(example?.request ?? "", evidenceFinding).state ===
                  "verified"
                    ? "Exact evidence verified."
                    : "Source evidence could not be verified."}
                </p>
              </>
            )}
          </div>
        ) : null}
      </dialog>
    </div>
  );
}

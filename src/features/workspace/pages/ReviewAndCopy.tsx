import { useState } from "react";
import { ReportLink as Link, ReportNavigation } from "../components/ReportNavigation";
import AlertTriangle from "lucide-react/icons/triangle-alert";
import ArrowRight from "lucide-react/icons/arrow-right";
import Clipboard from "lucide-react/icons/clipboard";
import Pencil from "lucide-react/icons/pencil";
import { projectExamples } from "../../../shared/data/projectExamples";
import { useProject } from "../../../shared/context/ProjectContext";
import type { HumanReviewItem } from "../../../shared/types/project";
import "../styles/review.css";
import { useWorkingIdentity } from "../hooks/useWorkingIdentity";

type Preview = "brief" | "deliverables" | "questions";

export function ReviewAndCopy() {
  const { role, config, can } = useWorkingIdentity();
  const {
    analysisResult,
    draftRequest,
    briefDraft,
    deliverables,
    clientQuestions,
    humanReviewItems,
    toggleHumanReviewItem,
    requestDetails,
    changeRequests,
  } = useProject();
  const [preview, setPreview] = useState<Preview>("brief");
  const [copyStatus, setCopyStatus] = useState("");
  const [manualCopy, setManualCopy] = useState("");
  const example =
    analysisResult ??
    projectExamples.find((item) => item.request === draftRequest) ??
    projectExamples[0];

  const confirmedCount = example.findings.filter(
    (finding) => finding.status === "confirmed",
  ).length;
  const unclearCount = example.findings.filter(
    (finding) => finding.status === "unclear",
  ).length;
  const missingCount = example.findings.filter(
    (finding) => finding.status === "missing",
  ).length;
  const unresolvedCount = unclearCount + missingCount;
  const activeDeliverables = deliverables.filter((item) => item.active);
  const activeDeliverablesForDisplay =
    analysisResult || deliverables.length > 0
      ? activeDeliverables
      : example.findings
          .filter(
            (finding) => finding.status === "confirmed" && !finding.exclusion,
          )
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
            conflictWithExclusion: false,
          }));
  const exclusions = example.findings.filter((finding) => finding.exclusion);
  const activeQuestions =
    analysisResult || clientQuestions.length > 0
      ? clientQuestions.filter((question) => question.active)
      : example.findings
          .filter((finding) => finding.status !== "confirmed")
          .map((finding) => ({
            id: `question-${finding.id}`,
            wording: finding.question,
            originalWording: finding.question,
            priority: "unassigned" as const,
            category:
              finding.status === "missing"
                ? "Missing decision"
                : "Unclear requirement",
            explanation: finding.explanation,
            origin: "generated" as const,
            findingId: finding.id,
            response: "",
            resolution: "open" as const,
            active: true,
          }));

  const staleRequest =
    Boolean(briefDraft?.basedOnRequest) &&
    briefDraft?.basedOnRequest !== draftRequest;
  const conflict =
    activeDeliverablesForDisplay.some((item) => item.conflictWithExclusion) ||
    activeDeliverablesForDisplay.some((item) =>
      exclusions.some(
        (finding) =>
          item.origin === "user-added" &&
          finding.title
            .toLowerCase()
            .replace(" exclusion", "")
            .split(" ")
            .some(
              (word) =>
                word.length > 3 && item.title.toLowerCase().includes(word),
            ),
      ),
    );

  const reviewProgress = humanReviewItems.size;
  const reviewStatus =
    reviewProgress === 0
      ? unresolvedCount
        ? "Review required — unresolved decisions remain"
        : "Draft"
      : reviewProgress < 4
        ? "Review in progress"
        : "User-reviewed draft";

  const reviewItems: Array<{
    id: HumanReviewItem;
    label: string;
  }> = [
    {
      id: "requirements",
      label: "I reviewed the original client requirements.",
    },
    { id: "brief", label: "I checked the project brief." },
    {
      id: "deliverables",
      label: "I checked the deliverables and unresolved scope.",
    },
  ];
  if (unresolvedCount > 0) {
    reviewItems.push({
      id: "unresolved",
      label: "I understand that unresolved decisions remain.",
    });
  }

  function formatBrief() {
    if (!briefDraft) {
      return [
        example.title,
        "",
        "Predefined demonstration — no editable brief is available.",
        "",
        "Review reminder: Review this draft before sharing.",
      ].join("\n");
    }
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

  function formatDeliverables() {
    return [
      "PROJECT DELIVERABLES — DRAFT",
      briefDraft?.projectTitle ?? example.title,
      "",
      ...activeDeliverablesForDisplay.map(
        (item) =>
          `[${item.checked ? "x" : " "}] ${item.title} — ${
            item.origin === "to-be-confirmed"
              ? "To be confirmed"
              : item.origin === "source-confirmed"
                ? "Source-confirmed"
                : item.origin === "user-edited"
                  ? "User-edited"
                  : "User-added"
          }`,
      ),
      "",
      "PENDING CLARIFICATION",
      ...example.findings
        .filter((finding) => finding.status !== "confirmed")
        .map((finding) => `- ${finding.title}`),
      "",
      "OUT OF SCOPE",
      ...exclusions.map(
        (finding) => `- ${finding.title.replace(" exclusion", "")}`,
      ),
      "",
      "Review reminder: Checking an item does not indicate client approval.",
    ].join("\n");
  }

  function formatQuestions(openOnly: boolean) {
    const questions = openOnly
      ? activeQuestions.filter((question) => question.resolution !== "resolved")
      : activeQuestions;
    return [
      "CLIENT CLARIFICATION QUESTIONS",
      "",
      ...questions.map(
        (question, index) =>
          `${index + 1}. ${question.wording}${
            question.resolution === "resolved" ? " — Resolved" : ""
          }`,
      ),
      "",
      "Review reminder: These questions remain open until resolved explicitly.",
    ].join("\n");
  }

  function formatPackage() {
    return [
      ...(role === "freelancer"
        ? [
            "PROJECT DETAILS — supplied by you",
            requestDetails.title ? `Project: ${requestDetails.title}` : "",
            requestDetails.clientName
              ? `Client: ${requestDetails.clientName}`
              : "",
            requestDetails.clientEmail
              ? `Client email: ${requestDetails.clientEmail}`
              : "",
            "REFERENCES (not fetched)",
            ...requestDetails.references,
            "ORIGINAL REQUEST",
            example.request,
            "SOURCE FINDINGS",
            ...example.findings.map(
              (f) =>
                `${f.status.toUpperCase()}${f.exclusion ? " — EXCLUDED" : ""}: ${f.title}\n${f.explanation}\n${f.quote ? `Evidence: ${f.quote}` : "No quoted evidence"}${f.evidenceSource ? `\nAnswer source: ${f.evidenceSource}` : ""}`,
            ),
            "RECORDED ANSWERS",
            ...activeQuestions
              .filter((q) => q.response.trim())
              .map(
                (q) => `${q.wording}\n${q.response}\nStatus: ${q.resolution}`,
              ),
            "PROPOSED CHANGES — local notes, not client approval",
            ...changeRequests.map(
              (c) =>
                `${c.description}\nReason: ${c.reason}\nTiming: ${c.timing}\nStatus: ${c.status}`,
            ),
            "",
          ]
        : []),
      "SCOPESEED PROJECT PACKAGE — DRAFT",
      "",
      formatBrief(),
      "",
      formatDeliverables(),
      "",
      formatQuestions(false),
      "",
      "Human review does not constitute client approval.",
    ].join("\n");
  }

  function formatClientSummary() {
    return [
      "SCOPESEED — CLIENT PROJECT SUMMARY",
      "",
      briefDraft?.projectTitle ?? example.title,
      "",
      "PROJECT PURPOSE",
      briefDraft?.sections.find((section) => section.id === "overview")?.text ??
        "To be confirmed.",
      "",
      "EXPECTED FUNCTIONALITY",
      briefDraft?.sections.find((section) => section.id === "scope")?.text ??
        "To be confirmed.",
      "",
      "UNRESOLVED DECISIONS",
      ...example.findings
        .filter((finding) => finding.status !== "confirmed")
        .map((finding) => `- ${finding.title}: To be confirmed`),
      "",
      "RECORDED QUESTIONS",
      ...activeQuestions
        .filter((question) => question.response)
        .map(
          (question) =>
            `- ${question.wording}\n  Recorded answer: ${question.response}`,
        ),
      "",
      "Review reminder: This summary is a draft and has not been professionally approved.",
    ].join("\n");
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

  return (
    <div className="review-copy-page">
      <ReportNavigation />
      <ol className="review-workflow" aria-label="Project workflow">
        {["Request", "Requirements", "Brief", "Review"].map((stage) => (
          <li
            key={stage}
            className={stage === "Review" ? "current" : ""}
            aria-current={stage === "Review" ? "step" : undefined}
          >
            {stage}
          </li>
        ))}
      </ol>

      <header className="review-heading">
        <div>
          <span className="workspace-eyebrow">Final clarity check</span>
          <h1>Review with confidence. Share with clarity.</h1>
          <p>Your project documentation, together in one focused review.</p>
          <p className="role-page-guidance">{config.pageGuidance.review}</p>
        </div>
        <div
          className={`review-status ${humanReviewItems.size === 4 ? "complete" : ""}`}
        >
          <span>Document state</span>
          <strong>{reviewStatus}</strong>
        </div>
      </header>

      <section className="review-summary" aria-label="Requirement summary">
        <div>
          <span>Confirmed</span>
          <strong>{confirmedCount}</strong>
        </div>
        <div className="unclear">
          <span>Unclear</span>
          <strong>{unclearCount}</strong>
        </div>
        <div className="missing">
          <span>Missing</span>
          <strong>{missingCount}</strong>
        </div>
        <Link to="/workspace/requirements">
          Review Requirements
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </section>

      {unresolvedCount > 0 ? (
        <div className="review-warning" role="status">
          <AlertTriangle size={18} aria-hidden="true" />
          <p>
            Unresolved decisions remain. You can share this document as a draft,
            but it should not be treated as a fully agreed project
            specification.
          </p>
          <Link to="/workspace/questions">Open Client Questions</Link>
        </div>
      ) : null}

      {staleRequest ? (
        <div className="review-warning" role="status">
          <AlertTriangle size={18} aria-hidden="true" />
          <p>
            This project package is based on an earlier request. Existing output
            edits are preserved, but they need human reconciliation.
          </p>
        </div>
      ) : null}

      {conflict ? (
        <div className="review-warning conflict" role="status">
          <AlertTriangle size={18} aria-hidden="true" />
          <p>
            A manual deliverable may conflict with an explicit exclusion. Review
            the source request before sharing.
          </p>
        </div>
      ) : null}

      <div className="review-layout">
        <nav className="review-preview-tabs" aria-label="Document preview">
          {[
            ["brief", "Project Brief"],
            ["deliverables", "Deliverables"],
            ["questions", "Client Questions"],
          ].map(([value, label]) => (
            <button
              type="button"
              key={value}
              aria-pressed={preview === value}
              className={preview === value ? "active" : ""}
              onClick={() => setPreview(value as Preview)}
            >
              {label}
            </button>
          ))}
        </nav>

        <article className="document-preview" aria-label={`${preview} preview`}>
          {preview === "brief" ? (
            <>
              <div className="preview-heading">
                <div>
                  <span>Current edited project brief</span>
                  <h2>{briefDraft?.projectTitle ?? example.title}</h2>
                </div>
                {can("editProfessionalBrief") ? (
                  <Link to="/workspace/brief">
                    <Pencil size={15} aria-hidden="true" />
                    Edit Project Brief
                  </Link>
                ) : null}
              </div>
              {briefDraft ? (
                briefDraft.sections.map((section) => (
                  <section key={section.id} className="preview-section">
                    <header>
                      <h3>{section.title}</h3>
                      <span>{section.origin.replace("-", " ")}</span>
                    </header>
                    {section.text.split("\n").map((line, index) => (
                      <p key={`${section.id}-${index}`}>{line || "\u00a0"}</p>
                    ))}
                  </section>
                ))
              ) : (
                <p>
                  No editable project brief is available in the current state.
                </p>
              )}
            </>
          ) : preview === "deliverables" ? (
            <>
              <div className="preview-heading">
                <div>
                  <span>Current edited checklist</span>
                  <h2>Project deliverables</h2>
                </div>
                {can("editProfessionalDeliverables") ? (
                  <Link to="/workspace/deliverables">
                    <Pencil size={15} aria-hidden="true" />
                    Edit Deliverables
                  </Link>
                ) : null}
              </div>
              <ul className="preview-deliverables">
                {activeDeliverablesForDisplay.map((item) => (
                  <li key={item.id}>
                    <span>{item.checked ? "☑" : "☐"}</span>
                    <div>
                      <strong>{item.title}</strong>
                      {item.description ? <p>{item.description}</p> : null}
                      <small>{item.origin.replace("-", " ")}</small>
                    </div>
                  </li>
                ))}
              </ul>
              {exclusions.length > 0 ? (
                <section className="preview-exclusions">
                  <h3>Out of scope</h3>
                  {exclusions.map((finding) => (
                    <p key={finding.id}>
                      - {finding.title.replace(" exclusion", "")}
                    </p>
                  ))}
                </section>
              ) : null}
            </>
          ) : (
            <>
              <div className="preview-heading">
                <div>
                  <span>Current edited questions</span>
                  <h2>Client clarification questions</h2>
                </div>
                {can("createClarificationQuestions") ? (
                  <Link to="/workspace/questions">
                    <Pencil size={15} aria-hidden="true" />
                    Edit Client Questions
                  </Link>
                ) : null}
              </div>
              <ol className="preview-questions">
                {activeQuestions.map((question) => (
                  <li key={question.id}>
                    <div>
                      <strong>{question.wording}</strong>
                      <span>
                        {question.priority === "unassigned"
                          ? "Priority not assigned"
                          : question.priority}
                        {" · "}
                        {question.resolution === "resolved"
                          ? "Resolved"
                          : "Open"}
                      </span>
                    </div>
                  </li>
                ))}
              </ol>
            </>
          )}
        </article>

        <aside className="review-panel" aria-labelledby="human-review-title">
          <h2 id="human-review-title">Human review checklist</h2>
          <p>These acknowledgments do not indicate client approval.</p>
          <div className="review-progress">
            <span>
              {humanReviewItems.size} of {reviewItems.length} checked
            </span>
            <strong>
              {reviewItems.length
                ? Math.round((humanReviewItems.size / reviewItems.length) * 100)
                : 0}
              %
            </strong>
          </div>
          <fieldset>
            {reviewItems.map((item) => (
              <label key={item.id}>
                <input
                  type="checkbox"
                  checked={humanReviewItems.has(item.id)}
                  onChange={() => toggleHumanReviewItem(item.id)}
                />
                <span>{item.label}</span>
              </label>
            ))}
          </fieldset>
        </aside>
      </div>

      {copyStatus ? (
        <p className="review-copy-status" role="status">
          {copyStatus}
        </p>
      ) : null}
      {manualCopy ? (
        <label className="review-manual-copy">
          Text for manual copying
          <textarea readOnly value={manualCopy} rows={10} />
        </label>
      ) : null}

      <footer className="review-actions">
        <div>
          {can("copyProfessionalPackage") ? (
            <button
              type="button"
              onClick={() => copyText(formatBrief(), "Project brief")}
            >
              <Clipboard size={16} aria-hidden="true" />
              Copy Brief
            </button>
          ) : null}
          {can("copyProfessionalPackage") ? (
            <button
              type="button"
              onClick={() => copyText(formatDeliverables(), "Deliverables")}
            >
              <Clipboard size={16} aria-hidden="true" />
              Copy Deliverables
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => copyText(formatQuestions(true), "Open questions")}
          >
            <Clipboard size={16} aria-hidden="true" />
            Copy Open Questions
          </button>
          <button
            type="button"
            onClick={() => copyText(formatQuestions(false), "All questions")}
          >
            <Clipboard size={16} aria-hidden="true" />
            Copy All Questions
          </button>
        </div>
        <button
          type="button"
          className="copy-package"
          onClick={() =>
            copyText(
              can("copyProfessionalPackage")
                ? formatPackage()
                : formatClientSummary(),
              can("copyProfessionalPackage")
                ? "Complete project package"
                : "Client summary",
            )
          }
        >
          <Clipboard size={17} aria-hidden="true" />
          {can("copyProfessionalPackage")
            ? "Copy Complete Project Package"
            : "Copy Client Summary"}
        </button>
      </footer>
    </div>
  );
}

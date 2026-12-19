import { hasCondition } from "../utils/developerWorkspace";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { ReportLink as Link, ReportNavigation } from "../components/ReportNavigation";
import AlertCircle from "lucide-react/icons/alert-circle";
import ArrowLeft from "lucide-react/icons/arrow-left";
import ArrowRight from "lucide-react/icons/arrow-right";
import Check from "lucide-react/icons/check";
import Clipboard from "lucide-react/icons/clipboard";
import Filter from "lucide-react/icons/filter";
import Search from "lucide-react/icons/search";
import Undo2 from "lucide-react/icons/undo-2";
import X from "lucide-react/icons/x";
import {
  projectExamples,
  type Finding,
  type ProjectExample,
} from "../../../shared/data/projectExamples";
import type { Status } from "../../../shared/data/homepageExamples";
import { useProject } from "../../../shared/context/ProjectContext";
import {
  verifyEvidence,
  type EvidenceVerification,
} from "../../../shared/utils/evidenceVerification";
import { PromptScoreboard } from "../../../shared/components/PromptScoreboard";
import "../styles/requirements.css";
import { useWorkingIdentity } from "../hooks/useWorkingIdentity";

type ClassificationFilter =
  "all" | "excluded" | "conditional" | Status | "reviewed" | "not-reviewed";

const classificationLabels: Record<Status, string> = {
  confirmed: "Confirmed",
  unclear: "Unclear",
  missing: "Missing",
};

function evidenceLabel(evidence: EvidenceVerification) {
  if (evidence.state === "verified") return "Exact evidence verified";
  if (evidence.state === "ambiguous")
    return "Evidence present, position ambiguous";
  if (evidence.state === "mismatch")
    return "Evidence does not match the original request";
  if (evidence.state === "not-expected")
    return "No evidence expected for missing decision";
  return "Evidence unavailable";
}

function HighlightedRequest({
  request: originalRequest,
  finding,
}: {
  request: string;
  finding: Finding;
}) {
  const request = finding.evidenceSource ?? originalRequest;
  const evidence = verifyEvidence(request, finding);
  if (evidence.state === "verified") {
    const start = evidence.indices[0];
    const end = start + (finding.quote?.length ?? 0);
    return (
      <p className="source-text">
        {request.slice(0, start)}
        <mark className={`source-highlight ${finding.status}`}>
          {request.slice(start, end)}
        </mark>
        {request.slice(end)}
      </p>
    );
  }
  if (evidence.state === "ambiguous" && finding.quote) {
    const parts: ReactNode[] = [];
    let cursor = 0;
    evidence.indices.forEach((start, index) => {
      parts.push(request.slice(cursor, start));
      parts.push(
        <mark
          className={`source-highlight ${finding.status}`}
          key={`${start}-${index}`}
        >
          {finding.quote}
        </mark>,
      );
      cursor = start + finding.quote!.length;
    });
    parts.push(request.slice(cursor));
    return <p className="source-text">{parts}</p>;
  }
  return <p className="source-text">{request}</p>;
}

export function RequirementReview() {
  const { state } = useLocation();
  const comparison = state?.reanalysisComparison as { request: string; before: Record<Status, number>; after: Record<Status, number> } | undefined;
  const [searchParams, setSearchParams] = useSearchParams();
  const { role, config } = useWorkingIdentity();
  const {
    analysisResult,
    clarificationAnswers,
    clientQuestions,
    sourceAnalysis,
    draftRequest,
    reviewedFindingIds,
    toggleReviewedFinding,
    isSample,
  } = useProject();
  const result: ProjectExample = analysisResult ?? {
    ...projectExamples[0],
    title: "No analysis available",
    request: draftRequest,
    findings: [],
  };

  const [filter, setFilter] = useState<ClassificationFilter>("all");
  const [reviewFilter, setReviewFilter] = useState<
    "all" | "reviewed" | "not-reviewed"
  >("all");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(() =>
    role === "developer" ? searchParams.get("finding") : null,
  );
  const [clipboardStatus, setClipboardStatus] = useState("");
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [sourceOpen, setSourceOpen] = useState(false);
  const evidenceDialog = useRef<HTMLDialogElement>(null);
  const sourceDialog = useRef<HTMLDialogElement>(null);
  const selectedTrigger = useRef<HTMLButtonElement | null>(null);
  const sourceTrigger = useRef<HTMLButtonElement | null>(null);

  const selectedFinding =
    result.findings.find((finding) => finding.id === selectedId) ?? null;
  const focusedFinding = result.findings.find((finding) => finding.id === focusedId) ?? null;
  const answerEvidence = Boolean(focusedFinding?.evidenceSource || focusedFinding?.evidence?.[0]?.source === "answer");

  useEffect(() => {
    if (selectedFinding) evidenceDialog.current?.showModal();
  }, [selectedFinding]);

  useEffect(() => {
    if (sourceOpen) sourceDialog.current?.showModal();
  }, [sourceOpen]);

  const counts = {
    confirmed: result.findings.filter(
      (finding) =>
        finding.status === "confirmed" &&
        (role !== "developer" ||
          (!finding.exclusion && !hasCondition(finding, sourceAnalysis))),
    ).length,
    unclear: result.findings.filter((finding) => finding.status === "unclear")
      .length,
    missing: result.findings.filter((finding) => finding.status === "missing")
      .length,
  };

  const visibleFindings = result.findings.filter((finding) => {
    const classificationMatches =
      filter === "all" ||
      (filter === "excluded" && finding.exclusion) ||
      (filter === "conditional" &&
        !finding.exclusion &&
        hasCondition(finding, sourceAnalysis)) ||
      (filter === "confirmed" &&
        finding.status === "confirmed" &&
        (role !== "developer" ||
          (!finding.exclusion && !hasCondition(finding, sourceAnalysis)))) ||
      (filter === "unclear" && finding.status === "unclear") ||
      (filter === "missing" && finding.status === "missing") ||
      (filter === "reviewed" && reviewedFindingIds.has(finding.id)) ||
      (filter === "not-reviewed" && !reviewedFindingIds.has(finding.id));
    const reviewMatches =
      reviewFilter === "all" ||
      (reviewFilter === "reviewed" && reviewedFindingIds.has(finding.id)) ||
      (reviewFilter === "not-reviewed" && !reviewedFindingIds.has(finding.id));
    const haystack = [
      finding.title,
      finding.explanation,
      finding.quote ?? "",
      finding.question,
    ]
      .join(" ")
      .toLowerCase();
    return (
      classificationMatches &&
      reviewMatches &&
      haystack.includes(search.trim().toLowerCase())
    );
  });

  function closeEvidence() {
    evidenceDialog.current?.close();
    setSelectedId(null);
    if (searchParams.has("finding")) {
      const next = new URLSearchParams(searchParams);
      next.delete("finding");
      setSearchParams(next, { replace: true });
    }
    requestAnimationFrame(() => selectedTrigger.current?.focus());
  }

  function closeSource() {
    sourceDialog.current?.close();
    setSourceOpen(false);
    requestAnimationFrame(() => sourceTrigger.current?.focus());
  }

  async function copyOriginalRequest() {
    setClipboardStatus("");
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Unsupported");
      await navigator.clipboard.writeText(result.request);
      setClipboardStatus("Original request copied.");
    } catch {
      setClipboardStatus(
        "Clipboard access is unavailable. Select the text in the original request dialog and copy it manually.",
      );
    }
  }

  function clearFilters() {
    setFilter("all");
    setReviewFilter("all");
    setSearch("");
  }

  const reviewProgress =
    result.findings.length === 0
      ? 0
      : Math.round((reviewedFindingIds.size / result.findings.length) * 100);

  if (!analysisResult) return <section className="freelancer-empty"><h1>No analysis available</h1><p>Analyze your request to review its evidence. No sample findings have been substituted.</p><Link to="/workspace/analyze">Analyze a request</Link></section>;

  return (
    <div className="requirement-review">
      <ReportNavigation />
      {comparison && analysisResult?.request === comparison.request &&
        (["confirmed", "unclear", "missing"] as const).every(status =>
          Number.isInteger(comparison.before?.[status]) && comparison.before[status] >= 0 &&
          comparison.after?.[status] === analysisResult.findings.filter(f => f.status === status).length) && (
        <section className="reanalysis-comparison" aria-label="Reanalysis comparison">
          <h2>What changed after your answers</h2>
          <p>Classification counts from the previous and new analyses. Review the evidence before accepting the updated scope.</p>
          <table><thead><tr><th scope="col">Classification</th><th scope="col">Before</th><th scope="col">After</th></tr></thead>
            <tbody>{(["confirmed", "unclear", "missing"] as const).map(status => <tr key={status}><th scope="row">{classificationLabels[status]}</th><td>{comparison.before[status]}</td><td>{comparison.after[status]}</td></tr>)}</tbody>
          </table>
        </section>
      )}
      <ol className="requirements-workflow" aria-label="Project workflow">
        {["Request", "Requirements", "Brief", "Review"].map((stage) => (
          <li
            key={stage}
            className={stage === "Requirements" ? "current" : ""}
            aria-current={stage === "Requirements" ? "step" : undefined}
          >
            {stage}
          </li>
        ))}
      </ol>

      <header className="requirements-heading">
        <div>
          <span className="workspace-eyebrow">Evidence lens</span>
          <h1>{result.title}</h1>
          <p>{result.summary}</p>
          <p>
            {role === "general"
              ? "Review your requirements against their original wording before preparing your brief."
              : "Review your client's requirements and verify the original wording before preparing your project brief."}
          </p>
          <p className="role-page-guidance">
            {config.pageGuidance.requirements}
          </p>
        </div>
        <div className="heading-actions">
          <button
            ref={sourceTrigger}
            type="button"
            onClick={() => setSourceOpen(true)}
          >
            View Original Request
          </button>
          <Link to="/workspace/analyze">
            <ArrowLeft size={16} aria-hidden="true" />
            Back to Request
          </Link>
        </div>
      </header>

      <div className="demo-result-note" role="note">
        <AlertCircle size={17} aria-hidden="true" />
        <p>
          <strong>
            {analysisResult?.id === "analysis"
              ? "AI analysis."
              : "Predefined demonstration."}
          </strong>{" "}
          {analysisResult?.id === "analysis"
            ? "Review findings against the original request and clarification answers."
            : "This review uses bundled example findings."}
        </p>
      </div>

      {analysisResult.qualityScore ? (
        <PromptScoreboard score={analysisResult.qualityScore} />
      ) : null}

      <section className="requirement-summary" aria-label="Requirement summary">
        <button
          type="button"
          className={filter === "all" ? "active" : ""}
          aria-pressed={filter === "all"}
          onClick={() => setFilter("all")}
        >
          <span>All</span>
          <strong>{result.findings.length}</strong>
        </button>
        {(["confirmed", "unclear", "missing"] as const).map((status) => (
          <button
            type="button"
            key={status}
            className={`summary-${status}${filter === status ? " active" : ""}`}
            aria-pressed={filter === status}
            onClick={() => setFilter(status)}
          >
            <span>{classificationLabels[status]}</span>
            <strong>{counts[status]}</strong>
          </button>
        ))}
      </section>

      {role === "developer" && (
        <div
          className="developer-steps"
          role="group"
          aria-label="Additional requirement filters"
        >
          <button
            className="workspace-secondary-action"
            aria-pressed={filter === "excluded"}
            onClick={() => setFilter("excluded")}
          >
            Excluded requirements
          </button>
          <button
            className="workspace-secondary-action"
            aria-pressed={filter === "conditional"}
            onClick={() => setFilter("conditional")}
          >
            Conditional wording
          </button>
          <p>
            Conditional wording and exclusions are kept outside the
            confirmed-scope filter. Recorded answers still require review.
          </p>
        </div>
      )}
      <div className="requirement-tools">
        <label className="requirement-search">
          <Search size={17} aria-hidden="true" />
          <span className="sr-only">Search requirements</span>
          <input
            type="search"
            value={search}
            placeholder="Search requirements"
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <label className="review-filter">
          <Filter size={16} aria-hidden="true" />
          <span className="sr-only">Filter review state</span>
          <select
            value={reviewFilter}
            onChange={(event) =>
              setReviewFilter(
                event.target.value as "all" | "reviewed" | "not-reviewed",
              )
            }
          >
            <option value="all">All review states</option>
            <option value="reviewed">Reviewed</option>
            <option value="not-reviewed">Not reviewed</option>
          </select>
        </label>
        <button className="clear-filters" type="button" onClick={clearFilters}>
          Clear Filters
        </button>
      </div>

      <div className="review-progress" aria-label="Review progress">
        <span>
          {reviewedFindingIds.size} of {result.findings.length} findings marked
          reviewed
        </span>
        <strong>{reviewProgress}%</strong>
      </div>

      <div className="requirements-split">
      <aside className="requirements-source" aria-label="Original request and selected evidence">
        <h2>Original client request</h2>
        {focusedFinding && !answerEvidence ? <HighlightedRequest request={result.request} finding={focusedFinding} /> : <p className="source-text">{result.request}</p>}
        <p role="status">{answerEvidence ? "Answer evidence is available in View Details; it is not attributed to the original request." : focusedFinding ? evidenceLabel(verifyEvidence(result.request, focusedFinding)) : "Select a finding to highlight its exact source wording."}</p>
        <button type="button" className="workspace-secondary-action" onClick={copyOriginalRequest}>Copy Original Request</button>
        <p role="status">{clipboardStatus}</p>
      </aside>
      <section className="requirement-list" aria-label="Requirement findings">
        {visibleFindings.length === 0 ? (
          <div className="requirement-empty">
            <h2>
              {result.findings.length
                ? "No requirements match your current filters."
                : "No requirements were supplied in this analysis."}
            </h2>
            <button type="button" onClick={clearFilters}>
              Clear Filters
            </button>
          </div>
        ) : (
          (["confirmed", "unclear", "missing"] as const).map((category) => <section className={`requirement-group group-${category}`} key={category} aria-label={`${classificationLabels[category]} requirements`}>
          <h2>{classificationLabels[category]} <span>{visibleFindings.filter((finding) => finding.status === category).length}</span></h2>
          {!visibleFindings.some((finding) => finding.status === category) && <p className="requirement-empty-category">No {classificationLabels[category].toLowerCase()} findings match this view.</p>}
          {visibleFindings.filter((finding) => finding.status === category).map((finding) => {
            const evidence = verifyEvidence(result.request, finding);
            const isReviewed = reviewedFindingIds.has(finding.id);
            return (
              <article
                className={`requirement-row ${finding.status}`}
                key={finding.id}
              >
                <div className="requirement-status">
                  <span aria-hidden="true">
                    {finding.status === "confirmed"
                      ? "✓"
                      : finding.status === "unclear"
                        ? "?"
                        : "−"}
                  </span>
                </div>
                <div className="requirement-main">
                  <div className="requirement-title-line">
                    <h3><button className="requirement-evidence-trigger" type="button" aria-pressed={focusedId === finding.id} onClick={() => setFocusedId(finding.id)}>{finding.title}</button></h3>
                    {!finding.exclusion && hasCondition(finding, sourceAnalysis) && <span className="exclusion-label">Conditional</span>}
                    {finding.exclusion ? (
                      <span className="exclusion-label">
                        Explicit exclusion · Out of scope
                      </span>
                    ) : null}
                  </div>
                  <p>{finding.explanation}</p>
                  <div className="requirement-meta">
                    <span>{classificationLabels[finding.status]}</span>
                    <span>{evidenceLabel(evidence)}</span>
                    <span>{isReviewed ? "Reviewed" : "Not reviewed"}</span>
                  </div>
                </div>
                <div className="requirement-actions">
                  <button
                    type="button"
                    onClick={() => toggleReviewedFinding(finding.id)}
                  >
                    {isReviewed ? (
                      <>
                        <Undo2 size={15} aria-hidden="true" />
                        Undo Review
                      </>
                    ) : (
                      <>
                        <Check size={15} aria-hidden="true" />
                        Mark Reviewed
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={(event) => {
                      selectedTrigger.current =
                        event.currentTarget as HTMLButtonElement;
                      setSelectedId(finding.id);
                      setFocusedId(finding.id);
                    }}
                  >
                    View Details
                    <ArrowRight size={15} aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
          </section>)
        )}
      </section>
      </div>

      <footer className="requirements-next">
        <Link className="workspace-secondary-action" to="/workspace/analyze">
          <ArrowLeft size={16} aria-hidden="true" />
          Back to Request
        </Link>
        <Link
          className="workspace-new-button"
          to={
            role === "developer" && !isSample
              ? "/workspace/dependencies"
              : role === "freelancer" || role === "general" || role === "developer"
                ? "/workspace/questions"
                : "/workspace/brief"
          }
        >
          {role === "developer" && !isSample
            ? "Continue to Dependencies"
            : role === "general"
              ? "Continue to Clarifications"
              : role === "freelancer" || role === "developer"
                ? "Continue to Client Questions"
                : "Continue to Project Brief"}
          <ArrowRight size={17} aria-hidden="true" />
        </Link>
      </footer>

      <dialog
        ref={evidenceDialog}
        className="evidence-dialog"
        aria-labelledby="evidence-title"
        onCancel={(event) => {
          event.preventDefault();
          closeEvidence();
        }}
      >
        {selectedFinding ? (
          <div className="evidence-sheet">
            <header>
              <div>
                <span className={`evidence-status ${selectedFinding.status}`}>
                  {classificationLabels[selectedFinding.status]}
                </span>
                <h2 id="evidence-title">{selectedFinding.title}</h2>
              </div>
              <button
                type="button"
                aria-label="Close evidence"
                onClick={closeEvidence}
              >
                <X size={19} aria-hidden="true" />
              </button>
            </header>
            <div
              className="evidence-scroll"
              tabIndex={0}
              role="region"
              aria-label="Requirement evidence and explanation"
            >
              <span className="evidence-label">
                {selectedFinding.evidenceSource
                  ? "Clarification answer"
                  : role === "general"
                    ? "Your original request"
                    : "Original client request"}
              </span>
              <HighlightedRequest
                request={result.request}
                finding={selectedFinding}
              />
              <div className="verification-state">
                {evidenceLabel(verifyEvidence(result.request, selectedFinding))}
              </div>
              {selectedFinding.evidence?.map((evidence, index) => (
                <section key={index}>
                  <h3>
                    {evidence.source === "answer"
                      ? "Clarification answer evidence"
                      : "Request evidence"}
                  </h3>
                  <blockquote>{evidence.quote}</blockquote>
                  <p>Occurrence {evidence.occurrence}</p>
                  {role === "developer" && (
                    <details>
                      <summary>Open exact source</summary>
                      {evidence.source === "request" ||
                      clarificationAnswers.some(
                        (a) => a.answer_id === evidence.answer_id,
                      ) ? (
                        <HighlightedRequest
                          request={
                            evidence.source === "request"
                              ? result.request
                              : clarificationAnswers.find(
                                  (a) => a.answer_id === evidence.answer_id,
                                )!.text
                          }
                          finding={{
                            ...selectedFinding,
                            quote: evidence.quote,
                            evidence: [evidence],
                            evidenceSource: undefined,
                          }}
                        />
                      ) : (
                        <p>The original answer source is unavailable.</p>
                      )}
                    </details>
                  )}
                  {evidence.source === "answer" && (
                    <p>
                      {
                        clarificationAnswers.find(
                          (a) => a.answer_id === evidence.answer_id,
                        )?.text
                      }
                    </p>
                  )}
                </section>
              ))}
              {role === "developer" &&
                clientQuestions
                  .filter(
                    (q) =>
                      q.active &&
                      q.findingId === selectedFinding.id &&
                      q.response.trim(),
                  )
                  .map((q) => (
                    <section key={q.id}>
                      <h3>Related recorded answer</h3>
                      <p>{q.wording}</p>
                      <blockquote>{q.response}</blockquote>
                      <p>
                        {q.resolution.replaceAll("-", " ")} — does not
                        automatically confirm this requirement.
                      </p>
                    </section>
                  ))}
              <section>
                <h3>Classification explanation</h3>
                <p>{selectedFinding.explanation}</p>
              </section>
              {selectedFinding.status !== "confirmed" ? (
                <section>
                  <h3>
                    {selectedFinding.status === "missing"
                      ? "Clarification question"
                      : "Relevant next question"}
                  </h3>
                  {selectedFinding.question ? (
                    <p>{selectedFinding.question}</p>
                  ) : (
                    <p>
                      No clarification question was supplied by the analysis
                      result.
                    </p>
                  )}
                </section>
              ) : null}
            </div>
            <footer>
              <button type="button" onClick={closeEvidence}>
                Close
              </button>
              <button
                type="button"
                onClick={() => toggleReviewedFinding(selectedFinding.id)}
              >
                {reviewedFindingIds.has(selectedFinding.id) ? (
                  <>
                    <Undo2 size={16} aria-hidden="true" />
                    Undo Review
                  </>
                ) : (
                  <>
                    <Check size={16} aria-hidden="true" />
                    Mark Reviewed
                  </>
                )}
              </button>
            </footer>
          </div>
        ) : null}
      </dialog>

      <dialog
        ref={sourceDialog}
        className="source-dialog"
        aria-labelledby="source-title"
        onCancel={(event) => {
          event.preventDefault();
          closeSource();
        }}
      >
        <div className="source-sheet">
          <header>
            <div>
              <span className="workspace-eyebrow">Exact source</span>
              <h2 id="source-title">
                {role === "general"
                  ? "Your original request"
                  : "Original client request"}
              </h2>
            </div>
            <button
              type="button"
              aria-label="Close original request"
              onClick={closeSource}
            >
              <X size={19} aria-hidden="true" />
            </button>
          </header>
          <textarea
            readOnly
            value={result.request}
            aria-label="Original client request text"
          />
          <p className="clipboard-status" role="status">
            {clipboardStatus}
          </p>
          <footer>
            <button type="button" onClick={closeSource}>
              Close
            </button>
            <button type="button" onClick={copyOriginalRequest}>
              <Clipboard size={16} aria-hidden="true" />
              Copy Original Request
            </button>
          </footer>
        </div>
      </dialog>
    </div>
  );
}

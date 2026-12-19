import { useWorkspaceMode } from "../../workspace/context/WorkspaceModeContext";
import { useProject } from "../../../shared/context/ProjectContext";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { routes } from "../../../app/routes";
import { AnalysisLoadingAnimation } from "../../../shared/components/AnalysisLoadingAnimation";
import { PromptScoreboard } from "../../../shared/components/PromptScoreboard";
import { analyzeUpdatedPrompt } from "../../../shared/utils/analyzePrompt";
import {
  findHighlightRanges,
  isPromptAnalysis,
  type AnalysisHighlight,
  type ClarificationAnswer,
  type Evidence,
  type FindingCategory,
  type PromptAnalysis,
} from "../../../shared/utils/promptReport";
import "../styles/report.css";

type ReportData = {
  requestText: string;
  references: string[];
  sourceFileName: string | null;
  clarificationAnswers: ClarificationAnswer[];
  analysis: PromptAnalysis;
};

type DisplayFinding = {
  id: string;
  title: string;
  detail: string;
  evidence: Evidence[];
  question_ids: string[];
  category: FindingCategory;
};

type ReportSelection = {
  reportKey: string;
  key: string;
  findingIds: string[];
};

const categoryDescriptions: Record<FindingCategory, string> = {
  confirmed: "Requirements explicitly stated in the request or answers.",
  unclear: "The wording can be read in more than one materially different way.",
  missing: "Information needed to build, deliver, or verify the project.",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isClarificationAnswer(value: unknown): value is ClarificationAnswer {
  return (
    isRecord(value) &&
    typeof value.answer_id === "string" &&
    typeof value.question_id === "string" &&
    typeof value.question === "string" &&
    typeof value.text === "string"
  );
}

function readReportData(value: unknown): ReportData | null {
  if (
    !isRecord(value) ||
    typeof value.requestText !== "string" ||
    !Array.isArray(value.references) ||
    !value.references.every((reference) => typeof reference === "string") ||
    !(typeof value.sourceFileName === "string" || value.sourceFileName === null)
  ) {
    return null;
  }

  const clarificationAnswers =
    "clarificationAnswers" in value ? value.clarificationAnswers : [];
  if (
    !Array.isArray(clarificationAnswers) ||
    !clarificationAnswers.every(isClarificationAnswer) ||
    !isPromptAnalysis(value.analysis, clarificationAnswers) ||
    value.analysis.original_request !== value.requestText
  ) {
    return null;
  }

  return {
    requestText: value.requestText,
    references: value.references,
    sourceFileName: value.sourceFileName,
    clarificationAnswers,
    analysis: value.analysis,
  };
}

function allFindings(analysis: PromptAnalysis): DisplayFinding[] {
  return [
    ...analysis.confirmed.map((finding) => ({
      ...finding,
      question_ids: [],
      category: "confirmed" as const,
    })),
    ...analysis.unclear.map((finding) => ({
      ...finding,
      category: "unclear" as const,
    })),
    ...analysis.missing.map((finding) => ({
      ...finding,
      category: "missing" as const,
    })),
  ];
}

function linkedFindingIds(
  analysis: PromptAnalysis,
  findingIds: string[],
  questionIds: string[] = [],
): string[] {
  const ids = new Set(findingIds);
  for (const question of analysis.questions) {
    if (questionIds.includes(question.id)) {
      question.finding_ids.forEach((id) => ids.add(id));
    }
  }
  return [...ids];
}

function evidenceForFindings(findings: DisplayFinding[]): AnalysisHighlight[] {
  return findings.flatMap((finding) =>
    finding.evidence
      .filter((item) => item.source === "request")
      .map((item) => ({
        text: item.quote,
        occurrence: item.occurrence,
        category: finding.category,
      })),
  );
}

function EvidenceList({ evidence }: { evidence: Evidence[] }) {
  return evidence.length ? (
    <span className="report-card-evidence">
      {evidence.map((item, index) => (
        <span className="report-card-quote" key={`${item.source}-${index}`}>
          {item.source === "request"
            ? `Request: “${item.quote}”`
            : `Answer ${item.answer_id}: “${item.quote}”`}
        </span>
      ))}
    </span>
  ) : null;
}

function HighlightedText({
  text,
  highlights,
}: {
  text: string;
  highlights: AnalysisHighlight[];
}) {
  const ranges = findHighlightRanges(text, highlights);
  const segments: ReactNode[] = [];
  let cursor = 0;
  for (const [index, range] of ranges.entries()) {
    if (range.start > cursor) {
      segments.push(text.slice(cursor, range.start));
    }
    segments.push(
      <mark
        className={`report-highlight ${range.category}`}
        key={`highlight-${index}`}
      >
        {text.slice(range.start, range.end)}
      </mark>,
    );
    cursor = range.end;
  }
  segments.push(text.slice(cursor));
  return <pre className="report-input-text">{segments}</pre>;
}

function ReportColumn({
  idPrefix,
  title,
  description,
  items,
  originalCount,
  emptyMessage,
  variant,
  selectedKey,
  onSelect,
  onDismiss,
}: {
  idPrefix: string;
  title: string;
  description: string;
  items: DisplayFinding[];
  originalCount: number;
  emptyMessage: string;
  variant: FindingCategory;
  selectedKey: string | null;
  onSelect: (key: string, findingIds: string[]) => void;
  onDismiss?: (id: string) => void;
}) {
  const categoryKey = `category:${variant}`;
  return (
    <section
      className={`report-column ${variant}${selectedKey === categoryKey ? " selected" : ""}`}
      aria-labelledby={`${idPrefix}-report-${variant}`}
    >
      <h2 id={`${idPrefix}-report-${variant}`}>
        <button
          className="report-category-toggle"
          type="button"
          aria-pressed={selectedKey === categoryKey}
          onClick={() =>
            onSelect(
              categoryKey,
              items.map((item) => item.id),
            )
          }
        >
          <span
            className={`report-category-dot ${variant}`}
            aria-hidden="true"
          />
          <span>{title}</span>
          <span className="report-category-count">{items.length}</span>
        </button>
      </h2>
      <p className="report-category-description">{description}</p>
      {items.length ? (
        <ul className="report-card-list">
          {items.map((item) => {
            const itemKey = `finding:${item.id}`;
            return (
              <li
                className={`report-card ${variant}${selectedKey === itemKey ? " selected" : ""}`}
                key={item.id}
              >
                <button
                  className="report-card-select"
                  type="button"
                  aria-pressed={selectedKey === itemKey}
                  onClick={() => onSelect(itemKey, [item.id])}
                >
                  <span className="report-card-heading">
                    <span
                      className="report-card-title"
                      role="heading"
                      aria-level={3}
                    >
                      {item.title}
                    </span>
                  </span>
                  <EvidenceList evidence={item.evidence} />
                  <span className="report-card-detail">{item.detail}</span>
                </button>
                {onDismiss ? (
                  <button
                    className="report-card-dismiss"
                    type="button"
                    aria-label={`Dismiss ${item.title} from this report`}
                    onClick={() => onDismiss(item.id)}
                  >
                    ×
                  </button>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="report-empty-message">
          {originalCount
            ? "All findings in this category were dismissed from this view."
            : emptyMessage}
        </p>
      )}
    </section>
  );
}

function AnalysisReport({
  data,
  heading,
  idPrefix,
  reportKey,
  inputTitle,
  selection,
  onSelect,
  dismissedFindingIds = new Set(),
  onDismissFinding,
}: {
  data: ReportData;
  heading: string;
  idPrefix: string;
  reportKey: string;
  inputTitle: string;
  selection: ReportSelection | null;
  onSelect: (reportKey: string, key: string, findingIds: string[]) => void;
  dismissedFindingIds?: Set<string>;
  onDismissFinding?: (id: string) => void;
}) {
  const findings = allFindings(data.analysis);
  const visibleFindings = findings.filter(
    (finding) => !dismissedFindingIds.has(finding.id),
  );
  const selectedKey = selection?.reportKey === reportKey ? selection.key : null;
  const selectedFindingIds =
    selection?.reportKey === reportKey ? selection.findingIds : [];
  const selectedFindings = visibleFindings.filter((finding) =>
    selectedFindingIds.includes(finding.id),
  );
  const highlights = evidenceForFindings(selectedFindings);
  const hasAnswerEvidence = selectedFindings.some((finding) =>
    finding.evidence.some((item) => item.source === "answer"),
  );
  const readinessLabels = {
    needs_answers: "Needs clarification",
    ready_with_defaults: "Ready with defaults",
    ready: "Ready",
  };
  const readinessLabel = readinessLabels[data.analysis.readiness];
  const selectItem = (key: string, findingIds: string[]) =>
    onSelect(reportKey, key, findingIds);

  function answerHighlights(answerId: string): AnalysisHighlight[] {
    return selectedFindings.flatMap((finding) =>
      finding.evidence
        .filter(
          (item) => item.source === "answer" && item.answer_id === answerId,
        )
        .map((item) => ({
          text: item.quote,
          occurrence: item.occurrence,
          category: finding.category,
        })),
    );
  }

  const confirmedItems = visibleFindings.filter(
    (finding) => finding.category === "confirmed",
  );
  const unclearItems = visibleFindings.filter(
    (finding) => finding.category === "unclear",
  );
  const missingItems = visibleFindings.filter(
    (finding) => finding.category === "missing",
  );
  const originalCountByCategory = {
    confirmed: data.analysis.confirmed.length,
    unclear: data.analysis.unclear.length,
    missing: data.analysis.missing.length,
  };

  return (
    <section className="report-analysis-result">
      <h2 className="report-section-heading" id={`${idPrefix}-heading`}>
        {heading}
      </h2>
      <section
        className="report-summary"
        aria-labelledby={`${idPrefix}-summary-title`}
      >
        <div className="report-summary-heading">
          <div>
            <h3 id={`${idPrefix}-summary-title`}>Project goal</h3>
            <p>{data.analysis.goal}</p>
          </div>
          <span
            role="status"
            className={`report-readiness ${data.analysis.readiness.replaceAll("_", "-")}`}
            aria-label={`Readiness: ${readinessLabel}`}
          >
            {readinessLabel}
          </span>
        </div>
        <div className="report-counts" aria-label="Finding counts">
          {(["confirmed", "unclear", "missing"] as const).map((category) => (
            <span className={`report-count ${category}`} key={category}>
              <strong>{data.analysis.counts[category]}</strong>
              {category}
            </span>
          ))}
        </div>
        {data.analysis.prompt_score ? (
          <PromptScoreboard score={data.analysis.prompt_score} />
        ) : null}
      </section>

      <section
        className="report-input-box"
        aria-labelledby={`${idPrefix}-input-title`}
      >
        <div className="report-box-heading">
          <h3 id={`${idPrefix}-input-title`}>{inputTitle}</h3>
          {data.sourceFileName ? (
            <span className="report-file-name">{data.sourceFileName}</span>
          ) : null}
        </div>
        {selectedKey ? (
          <p className="report-highlight-status" role="status">
            {highlights.length
              ? "Highlighted original-request phrases linked to this selection."
              : hasAnswerEvidence
                ? "No matching original-request phrase; answer evidence is highlighted below."
                : "No exact source phrases are linked to this selection."}
          </p>
        ) : null}
        <HighlightedText
          text={data.requestText || "No prompt text was submitted."}
          highlights={highlights}
        />
        {data.references.length ? (
          <div className="report-references">
            <h3>Links</h3>
            <ul>
              {data.references.map((reference) => (
                <li key={reference}>
                  <a href={reference} target="_blank" rel="noopener noreferrer">
                    {reference}
                  </a>
                </li>
              ))}
            </ul>
            <p>
              Links are included as references; their page content was not
              fetched.
            </p>
          </div>
        ) : null}
      </section>

      {data.clarificationAnswers.length ? (
        <section
          className="report-input-box report-answers-source"
          aria-labelledby={`${idPrefix}-answers-title`}
        >
          <h3 id={`${idPrefix}-answers-title`}>Clarification answers</h3>
          <div className="report-answer-source-list">
            {data.clarificationAnswers.map((answer) => (
              <article key={answer.answer_id}>
                <h4>{answer.question}</h4>
                <HighlightedText
                  text={answer.text}
                  highlights={answerHighlights(answer.answer_id)}
                />
              </article>
            ))}
          </div>
        </section>
      ) : null}

      <div className="report-columns">
        <ReportColumn
          idPrefix={idPrefix}
          title="Confirmed"
          description={categoryDescriptions.confirmed}
          variant="confirmed"
          items={confirmedItems}
          originalCount={originalCountByCategory.confirmed}
          emptyMessage="No confirmed requirements were identified."
          selectedKey={selectedKey}
          onSelect={selectItem}
          onDismiss={onDismissFinding}
        />
        <ReportColumn
          idPrefix={idPrefix}
          title="Unclear"
          description={categoryDescriptions.unclear}
          variant="unclear"
          items={unclearItems}
          originalCount={originalCountByCategory.unclear}
          emptyMessage="No materially unclear points were identified."
          selectedKey={selectedKey}
          onSelect={selectItem}
          onDismiss={onDismissFinding}
        />
        <ReportColumn
          idPrefix={idPrefix}
          title="Missing"
          description={categoryDescriptions.missing}
          variant="missing"
          items={missingItems}
          originalCount={originalCountByCategory.missing}
          emptyMessage="No essential information is missing."
          selectedKey={selectedKey}
          onSelect={selectItem}
          onDismiss={onDismissFinding}
        />
      </div>
    </section>
  );
}

function completeReportText(data: ReportData) {
  const analysis = data.analysis;
  return [
    analysis.goal,
    `Readiness: ${analysis.readiness}`,
    "ORIGINAL REQUEST",
    data.requestText,
    "REFERENCES",
    ...data.references,
    "CLARIFICATION ANSWERS",
    ...data.clarificationAnswers.map((a) => `${a.question}\n${a.text}`),
    ...allFindings(analysis).map(
      (f) =>
        `${f.category.toUpperCase()}: ${f.title}\n${f.detail}\n${f.evidence.map((e) => `${e.source === "answer" ? `Answer ${e.answer_id}` : "Request"} (occurrence ${e.occurrence}): ${e.quote}`).join("\n")}`,
    ),
    "QUESTIONS",
    ...analysis.questions.map(
      (q) =>
        `${q.question} (${q.priority}; ${q.required ? "required" : "optional"})\n${q.options.join(" / ")}${q.condition ? `\nIf: ${q.condition}` : ""}`,
    ),
  ].join("\n\n");
}

export function Report() {
  const { setMode } = useWorkspaceMode();
  const location = useLocation();
  const navigate = useNavigate();
  const {
    importAnalysis,
    analysisKey,
    briefDraft,
    project,
    deliverables,
    clientQuestions,
  } = useProject();
  const data = readReportData(location.state);
  const [answerValues, setAnswerValues] = useState<Record<string, string>>({});
  const [copyStatus, setCopyStatus] = useState("");
  const [reportCopyStatus, setReportCopyStatus] = useState("");
  const [manualReportCopy, setManualReportCopy] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [isSubmittingAnswers, setIsSubmittingAnswers] = useState(false);
  const submittingAnswers = useRef(false);
  const [followUpReport, setFollowUpReport] = useState<ReportData | null>(null);
  const [selection, setSelection] = useState<ReportSelection | null>(null);
  const [dismissedFindingIds, setDismissedFindingIds] = useState<Set<string>>(
    () => new Set(),
  );

  useEffect(() => {
    if (!Object.values(answerValues).some((value) => value.trim())) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [answerValues]);

  if (!data) {
    return (
      <section className="container report-empty-page">
        <h1>Report unavailable</h1>
        <p>Submit a prompt from the home page to create a report.</p>
        <Link className="button primary" to={routes.home.href}>
          Return to home
        </Link>
      </section>
    );
  }

  const reportData = data;
  const currentReport = followUpReport ?? reportData;
  const currentReportKey = followUpReport ? "answered" : "user-input";
  const recordedQuestionIds = new Set(
    currentReport.clarificationAnswers.map((answer) => answer.question_id),
  );
  const suggestedQuestions = currentReport.analysis.questions.filter(
    (question) =>
      question.finding_ids.some((id) => !dismissedFindingIds.has(id)) &&
      !recordedQuestionIds.has(question.id),
  );
  const questionsForCopy = suggestedQuestions
    .map((question, index) => `${index + 1}. ${question.question}`)
    .join("\n");
  const answeredCount = currentReport.clarificationAnswers.length;

  async function copySuggestedQuestions() {
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard access is unavailable.");
      }
      await navigator.clipboard.writeText(questionsForCopy);
      setCopyStatus("Suggested questions copied.");
    } catch {
      setCopyStatus(
        "Could not access the clipboard. Select the questions and copy them manually.",
      );
    }
  }

  async function submitAnswers(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingAnswers.current) return;
    if (!navigator.onLine) {
      setSubmitError(
        "Reanalysis requires a connection. Your answers are kept here; reconnect and retry.",
      );
      return;
    }
    const newAnswers: ClarificationAnswer[] = [];
    for (const question of suggestedQuestions) {
      const text = answerValues[question.id]?.trim();
      if (text) {
        newAnswers.push({
          answer_id: `answer-${answeredCount + newAnswers.length + 1}`,
          question_id: question.id,
          question: question.question,
          text,
        });
      }
    }
    if (!newAnswers.length) {
      setSubmitError("Answer at least one question before submitting.");
      return;
    }

    const clarificationAnswers = [
      ...currentReport.clarificationAnswers,
      ...newAnswers,
    ];
    setSubmitError("");
    submittingAnswers.current = true;
    setIsSubmittingAnswers(true);
    try {
      const analysis = await analyzeUpdatedPrompt(
        reportData.requestText,
        clarificationAnswers,
      );
      setFollowUpReport({
        ...reportData,
        clarificationAnswers,
        analysis,
      });
      setAnswerValues({});
      setSelection(null);
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : "An unexpected error occurred while updating the report.",
      );
    } finally {
      submittingAnswers.current = false;
      setIsSubmittingAnswers(false);
    }
  }

  function selectReportItem(
    reportKey: string,
    key: string,
    findingIds: string[],
  ) {
    setSelection((current) =>
      current?.reportKey === reportKey && current.key === key
        ? null
        : { reportKey, key, findingIds },
    );
  }

  return (
    <div className="container report-page">
      <header className="page-intro">
        <span className="eyebrow">Quality Analysis</span>
        <h1>
          Project <em>brief.</em>
        </h1>
        <p>
          A build-ready review of your request. Select findings, brief fields,
          or checks to highlight their source evidence.
        </p>
      </header>

      <AnalysisReport
        data={data}
        heading="Project brief analysis"
        idPrefix="user-input"
        reportKey="user-input"
        inputTitle="Original request"
        selection={selection}
        onSelect={selectReportItem}
        dismissedFindingIds={dismissedFindingIds}
        onDismissFinding={(id) => {
          setDismissedFindingIds((current) => new Set(current).add(id));
          setSelection((current) =>
            current?.findingIds.includes(id) ? null : current,
          );
        }}
      />

      {followUpReport ? (
        <AnalysisReport
          data={followUpReport}
          heading="Updated brief with your answers"
          idPrefix="answered"
          reportKey="answered"
          inputTitle="Original request"
          selection={selection}
          onSelect={selectReportItem}
          dismissedFindingIds={dismissedFindingIds}
          onDismissFinding={(id) =>
            setDismissedFindingIds((current) => new Set(current).add(id))
          }
        />
      ) : null}

      {suggestedQuestions.length ? (
        <section
          className="report-follow-up"
          aria-labelledby="report-follow-up-title"
          aria-busy={isSubmittingAnswers}
        >
          <div className="report-follow-up-heading">
            <div>
              <h2 id="report-follow-up-title">Answer open questions</h2>
              <p>
                Questions still open for the latest brief. Your answers will
                update the brief and remove resolved questions.
              </p>
            </div>
          </div>
          <div className="report-follow-up-grid">
            <section
              className="report-follow-up-panel"
              aria-labelledby="report-suggested-questions-title"
            >
              <div className="report-follow-up-panel-heading">
                <h3 id="report-suggested-questions-title">
                  Questions from the brief
                </h3>
                <button
                  className="button secondary report-copy-questions"
                  type="button"
                  onClick={copySuggestedQuestions}
                >
                  Copy all questions
                </button>
              </div>
              <ol className="report-suggested-questions">
                {suggestedQuestions.map((question) => {
                  const key = `question:${question.id}`;
                  const findingIds = linkedFindingIds(
                    currentReport.analysis,
                    question.finding_ids,
                  );
                  return (
                    <li key={question.id}>
                      <button
                        className={`report-question-select${selection?.reportKey === currentReportKey && selection.key === key ? " selected" : ""}`}
                        type="button"
                        aria-pressed={
                          selection?.reportKey === currentReportKey &&
                          selection.key === key
                        }
                        onClick={() =>
                          selectReportItem(currentReportKey, key, findingIds)
                        }
                      >
                        <span
                          className={`report-priority ${question.priority}`}
                        >
                          {question.required ? "Required" : "Optional"} ·{" "}
                          {question.priority} priority
                        </span>
                        <span>{question.question}</span>
                        {question.options.length ? (
                          <span className="report-question-options">
                            Options: {question.options.join(" · ")}
                          </span>
                        ) : null}
                        {question.condition ? (
                          <span className="report-question-condition">
                            If: {question.condition}
                          </span>
                        ) : null}
                      </button>
                    </li>
                  );
                })}
              </ol>
              {copyStatus ? (
                <p className="report-follow-up-status" role="status">
                  {copyStatus}
                </p>
              ) : null}
            </section>

            <form
              className={`report-follow-up-panel report-answers-form${isSubmittingAnswers ? " analysis-loading-container" : ""}`}
              onSubmit={submitAnswers}
              aria-label={isSubmittingAnswers ? "Updating the analysis" : undefined}
              aria-busy={isSubmittingAnswers}
            >
              <h3>Your answers</h3>
              <p className="report-answer-help">
                Answer any questions you can. Leave the others blank to keep
                them open for a later review.
              </p>
              {suggestedQuestions.map((question, index) => {
                const answerId = `report-answer-${question.id}`;
                return (
                  <div className="report-answer-field" key={question.id}>
                    <label htmlFor={answerId}>
                      {index + 1}. {question.question}
                    </label>
                    <textarea
                      id={answerId}
                      value={answerValues[question.id] ?? ""}
                      onChange={(event) =>
                        setAnswerValues((current) => ({
                          ...current,
                          [question.id]: event.currentTarget.value,
                        }))
                      }
                      placeholder="Type your answer..."
                      rows={3}
                      maxLength={5000}
                      disabled={isSubmittingAnswers}
                    />
                  </div>
                );
              })}
              <p className="report-answer-disclosure">
                Submitting sends the original request and your answers to
                TokenRouter for another analysis. API use may incur charges.
              </p>
              {isSubmittingAnswers ? (
                <AnalysisLoadingAnimation message="Updating your analysis. Please wait…" />
              ) : null}
              {submitError ? (
                <p className="report-follow-up-status error" role="alert">
                  {submitError}
                </p>
              ) : null}
              <div className="report-answer-actions">
                <button
                  className="button primary"
                  type="submit"
                  disabled={
                    isSubmittingAnswers ||
                    !suggestedQuestions.some((question) =>
                      answerValues[question.id]?.trim(),
                    )
                  }
                >
                  {isSubmittingAnswers ? "Updating brief…" : "Submit answers"}
                </button>
              </div>
            </form>
          </div>
        </section>
      ) : null}

      <section className="report-input-box" aria-label="Copy complete report">
        <button
          className="button secondary"
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(
                completeReportText(currentReport),
              );
              setReportCopyStatus(
                "Complete report copied, including source evidence and all generated outputs.",
              );
            } catch {
              setManualReportCopy(true);
              setReportCopyStatus("Select and copy the complete report below.");
            }
          }}
        >
          Copy complete report
        </button>
        <p role="status">{reportCopyStatus}</p>
        {manualReportCopy && (
          <textarea
            rows={16}
            readOnly
            aria-label="Complete report text"
            value={completeReportText(currentReport)}
            onFocus={(event) => event.currentTarget.select()}
          />
        )}
      </section>
      <div className="report-actions">
        <button
          className="button primary"
          type="button"
          disabled={isSubmittingAnswers}
          onClick={() => {
            if (Object.values(answerValues).some((value) => value.trim())) {
              setSubmitError(
                "Submit your answers before continuing so they are preserved in the workspace.",
              );
              return;
            }
            const dismissed = [...dismissedFindingIds].sort();
            const key = JSON.stringify([
              currentReport.analysis,
              currentReport.clarificationAnswers,
              dismissed,
            ]);
            if (
              key !== analysisKey &&
              (project ||
                briefDraft ||
                deliverables.length ||
                clientQuestions.length) &&
              !window.confirm(
                "Replace the existing workspace with this analysis? Current workspace edits will be lost. Cancel to keep them.",
              )
            )
              return;
            setMode(null);
            importAnalysis(
              currentReport.analysis,
              currentReport.clarificationAnswers,
              dismissed,
            );
            navigate(routes.workspace.requirements);
          }}
        >
          Continue to Workspace
        </button>
        <Link className="button secondary" to={routes.home.href}>
          Back to prompt
        </Link>
      </div>
    </div>
  );
}

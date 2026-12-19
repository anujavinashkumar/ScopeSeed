import { useState } from "react";
import type { ReportData } from "../pages/Report";
import type { AnalysisQuestion } from "../../../shared/utils/promptReport";
import "../styles/report.css";

type BriefField = { label: string; value: string };
type ChecklistItem = { id: string; text: string; checked: boolean };

function initialBriefFields(data: ReportData): BriefField[] {
  return data.analysis.brief.map(({ label, value }) => ({ label, value }));
}

function initialChecklist(data: ReportData): ChecklistItem[] {
  const items = data.analysis.deliverables.flatMap((deliverable, deliverableIndex) =>
    deliverable.acceptance_criteria.map((criterion, criterionIndex) => ({
      id: `deliverable-${deliverableIndex}-criterion-${criterionIndex}`,
      text: criterion.check,
      checked: false,
    })),
  );
  if (items.length) return items;
  return data.analysis.deliverables.map((deliverable, index) => ({
    id: `deliverable-${index}`,
    text: deliverable.title,
    checked: false,
  }));
}

function markdownFor(
  data: ReportData,
  fields: BriefField[],
  checklist: ChecklistItem[],
  questions: AnalysisQuestion[],
) {
  const lines = [
    `# ${data.analysis.goal}`,
    "",
    "## Project brief",
    ...fields.flatMap(({ label, value }) => [
      `### ${label}`,
      value.trim() || "_To be confirmed_",
      "",
    ]),
    "## Checklist",
    ...(checklist.length
      ? checklist.map((item) => `- [${item.checked ? "x" : " "}] ${item.text}`)
      : ["- No checklist items were generated."]),
    "",
    "## Open questions",
    ...(questions.length
      ? questions.map((question) => `- ${question.question}`)
      : ["- No open questions."]),
  ];
  return lines.join("\n").trimEnd();
}

export function ReportWorkProducts({
  data,
  questions,
}: {
  data: ReportData;
  questions: AnalysisQuestion[];
}) {
  const [fields, setFields] = useState(() => initialBriefFields(data));
  const [checklist, setChecklist] = useState(() => initialChecklist(data));
  const [newChecklistItem, setNewChecklistItem] = useState("");
  const [status, setStatus] = useState("");
  const [manualCopy, setManualCopy] = useState(false);

  const markdown = markdownFor(data, fields, checklist, questions);

  function addBriefField() {
    setFields((current) => [...current, { label: "New section", value: "" }]);
  }

  function addChecklistItem() {
    const text = newChecklistItem.trim();
    if (!text) return;
    let itemNumber = checklist.length + 1;
    while (checklist.some((item) => item.id === `custom-${itemNumber}`)) {
      itemNumber += 1;
    }
    setChecklist((current) => [
      ...current,
      {
        id: `custom-${itemNumber}`,
        text,
        checked: false,
      },
    ]);
    setNewChecklistItem("");
  }

  async function copyMarkdown() {
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard access is unavailable.");
      }
      await navigator.clipboard.writeText(markdown);
      setManualCopy(false);
      setStatus("Editable brief copied as Markdown.");
    } catch {
      setManualCopy(true);
      setStatus("Select and copy the Markdown below.");
    }
  }

  function downloadMarkdown() {
    const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "scopeseed-project-brief.md";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
    setStatus("Markdown brief downloaded.");
  }

  return (
    <section className="report-work-products" aria-labelledby="report-work-title">
      <div className="report-work-products-heading">
        <div>
          <h2 id="report-work-title">Editable brief and checklist</h2>
          <p>
            Edit these working notes, track delivery checks, then copy or
            download a Markdown brief. Changes stay in this page.
          </p>
        </div>
        <div className="report-work-product-actions">
          <button className="button secondary" type="button" onClick={copyMarkdown}>
            Copy Markdown
          </button>
          <button className="button primary" type="button" onClick={downloadMarkdown}>
            Download .md
          </button>
        </div>
      </div>

      <div className="report-work-product-grid">
        <section className="report-work-product-panel">
          <div className="report-follow-up-panel-heading">
            <h3>Project brief</h3>
            <button className="button secondary" type="button" onClick={addBriefField}>
              Add section
            </button>
          </div>
          {fields.map((field, index) => (
            <div className="report-editable-field" key={`brief-field-${index}`}>
              <label>
                Section title
                <input
                  value={field.label}
                  maxLength={120}
                  onChange={(event) => {
                    const value = event.currentTarget.value;
                    setFields((current) =>
                      current.map((item, itemIndex) =>
                        itemIndex === index
                          ? { ...item, label: value }
                          : item,
                      ),
                    );
                  }}
                />
              </label>
              <label>
                Notes
                <textarea
                  value={field.value}
                  maxLength={5000}
                  rows={3}
                  onChange={(event) => {
                    const value = event.currentTarget.value;
                    setFields((current) =>
                      current.map((item, itemIndex) =>
                        itemIndex === index
                          ? { ...item, value }
                          : item,
                      ),
                    );
                  }}
                />
              </label>
              <button
                className="report-remove-action"
                type="button"
                onClick={() =>
                  setFields((current) =>
                    current.filter((_, itemIndex) => itemIndex !== index),
                  )
                }
              >
                Remove section
              </button>
            </div>
          ))}
        </section>

        <section className="report-work-product-panel">
          <h3>Delivery checklist</h3>
          {checklist.length ? (
            <ul className="report-editable-checklist">
              {checklist.map((item) => (
                <li key={item.id}>
                  <div>
                    <input
                      type="checkbox"
                      checked={item.checked}
                      onChange={(event) => {
                        const checked = event.currentTarget.checked;
                        setChecklist((current) =>
                          current.map((entry) =>
                            entry.id === item.id
                              ? { ...entry, checked }
                              : entry,
                          ),
                        );
                      }}
                    />
                    <input
                      aria-label="Checklist item"
                      value={item.text}
                      maxLength={500}
                      onChange={(event) => {
                        const text = event.currentTarget.value;
                        setChecklist((current) =>
                          current.map((entry) =>
                            entry.id === item.id
                              ? { ...entry, text }
                              : entry,
                          ),
                        );
                      }}
                    />
                  </div>
                  <button
                    className="report-remove-action"
                    type="button"
                    aria-label={`Remove checklist item ${item.text}`}
                    onClick={() =>
                      setChecklist((current) =>
                        current.filter((entry) => entry.id !== item.id),
                      )
                    }
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="report-empty-message">
              No acceptance checks were generated. Add your own below.
            </p>
          )}
          <form
            className="report-add-checklist"
            onSubmit={(event) => {
              event.preventDefault();
              addChecklistItem();
            }}
          >
            <label htmlFor="report-new-checklist-item">Add a checklist item</label>
            <div>
              <input
                id="report-new-checklist-item"
                value={newChecklistItem}
                maxLength={500}
                onChange={(event) => setNewChecklistItem(event.currentTarget.value)}
              />
              <button className="button secondary" type="submit">
                Add
              </button>
            </div>
          </form>
        </section>
      </div>
      <p className="report-follow-up-status" role="status">
        {status}
      </p>
      {manualCopy ? (
        <textarea
          className="report-markdown-fallback"
          aria-label="Editable brief Markdown"
          readOnly
          rows={14}
          value={markdown}
          onFocus={(event) => event.currentTarget.select()}
        />
      ) : null}
    </section>
  );
}

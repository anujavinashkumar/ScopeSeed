import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import {
  downloadPromptHistoryPdf,
  getPromptHistory,
  type PromptHistoryEntry,
} from "../../../shared/utils/promptHistory";

const promptDate = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

export function PromptHistoryPanel() {
  const [prompts, setPrompts] = useState<PromptHistoryEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isDownloading, setIsDownloading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void getPromptHistory()
      .then((history) => {
        if (active) setPrompts(history);
      })
      .catch((cause) => {
        if (active)
          setError(
            cause instanceof Error
              ? cause.message
              : "Prompt history could not be loaded.",
          );
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function downloadPdf() {
    setError("");
    setIsDownloading(true);
    try {
      const blob = await downloadPromptHistoryPdf();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "prompt-history.pdf";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Prompt history PDF could not be downloaded.",
      );
    } finally {
      setIsDownloading(false);
    }
  }

  return (
    <section
      className="workspace-panel prompt-history-panel"
      aria-labelledby="prompt-history-title"
    >
      <div className="prompt-history-heading">
        <div>
          <span className="workspace-section-label">Saved prompts</span>
          <h2 id="prompt-history-title">Prompt history</h2>
          <p>
            Submitted prompts and their analysis are saved with timestamps in
            India Standard Time.
          </p>
        </div>
        <button
          className="prompt-history-download"
          type="button"
          onClick={() => void downloadPdf()}
          disabled={!prompts.length || isLoading || isDownloading}
        >
          <Download size={17} aria-hidden="true" />
          {isDownloading ? "Preparing PDF…" : "Download PDF"}
        </button>
      </div>

      {error && (
        <p className="workspace-feedback" role="alert">
          {error}
        </p>
      )}
      {isLoading ? (
        <p className="prompt-history-empty" role="status">
          Loading prompt history…
        </p>
      ) : prompts.length ? (
        <ol className="prompt-history-list">
          {prompts.map((entry) => (
            <li className="prompt-history-entry" key={entry.id}>
              <time dateTime={entry.createdAt}>
                {promptDate.format(new Date(entry.createdAt))}
              </time>
              <p>{entry.prompt}</p>
              {entry.outputUnavailable && (
                <p className="prompt-history-output-warning" role="status">
                  This saved analysis could not be read, but the prompt is
                  preserved.
                </p>
              )}
              {entry.output && (
                <details className="prompt-history-output">
                  <summary>View saved analysis and explanation</summary>
                  <p>
                    <strong>Goal:</strong> {entry.output.goal}
                  </p>
                  {(
                    [
                      ["Confirmed requirements", entry.output.confirmed],
                      ["Needs clarification", entry.output.unclear],
                      ["Missing information", entry.output.missing],
                    ] as const
                  ).map(
                    ([label, findings]) =>
                      findings.length > 0 && (
                        <section key={label}>
                          <h3>{label}</h3>
                          <ul>
                            {findings.map((finding) => (
                              <li key={finding.id}>
                                <strong>{finding.title}:</strong>{" "}
                                {finding.detail}
                              </li>
                            ))}
                          </ul>
                        </section>
                      ),
                  )}
                </details>
              )}
              {!entry.output && !entry.outputUnavailable && (
                <p className="prompt-history-output-empty">
                  No analysis was saved for this prompt.
                </p>
              )}
            </li>
          ))}
        </ol>
      ) : (
        !error && (
          <p className="prompt-history-empty">
            No prompts saved yet. Submit a prompt from the home page while
            signed in.
          </p>
        )
      )}
    </section>
  );
}

import { useState, type FormEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import { routes } from "../../../app/routes";
import {
  createClientAnswerCode,
  parseClientQuestionToken,
  type ClientQuestionPayload,
} from "../../../shared/utils/clientAnswerLinks";
import "../styles/report.css";

export function ClientAnswerPage() {
  const location = useLocation();
  return (
    <ClientAnswerForm
      key={location.hash}
      token={location.hash.slice(1)}
    />
  );
}

function ClientAnswerForm({ token }: { token: string }) {
  const [payloadResult] = useState<
    { payload: ClientQuestionPayload; error: "" } | { payload: null; error: string }
  >(() => {
    if (!token) {
      return {
        payload: null,
        error: "This link does not include any questions to answer.",
      };
    }
    try {
      return { payload: parseClientQuestionToken(token), error: "" };
    } catch (error) {
      return {
        payload: null,
        error:
          error instanceof Error
            ? error.message
            : "This client-answer link is invalid.",
      };
    }
  });
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [responseCode, setResponseCode] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  function submitAnswers(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!payloadResult.payload) return;
    try {
      const code = createClientAnswerCode(
        payloadResult.payload.questions.map((question) => ({
          questionId: question.id,
          question: question.question,
          text: answers[question.id] ?? "",
        })),
      );
      setResponseCode(code);
      setError("");
      setStatus("Response code generated. Copy it and send it back to your freelancer.");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not create a response code.",
      );
    }
  }

  async function copyResponseCode() {
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard access is unavailable.");
      }
      await navigator.clipboard.writeText(responseCode);
      setStatus("Response code copied.");
    } catch {
      setStatus("Select the response code and copy it manually.");
    }
  }

  return (
    <div className="container report-page client-answer-page">
      <header className="page-intro">
        <span className="eyebrow">Client response</span>
        <h1>
          {payloadResult.payload
            ? payloadResult.payload.title
            : "Answer the project questions"}
        </h1>
        <p>
          Answer the questions you can. A response code will be created in this
          browser; it is not uploaded or saved to a ScopeSeed server.
        </p>
      </header>

      {payloadResult.payload ? (
        <form className="report-follow-up" onSubmit={submitAnswers}>
          <div className="client-answer-questions">
            {payloadResult.payload.questions.map((question, index) => (
              <div className="report-answer-field" key={question.id}>
                <label htmlFor={`client-answer-${question.id}`}>
                  {index + 1}. {question.question}
                  {question.required ? " (required)" : " (optional)"}
                </label>
                {question.options.length ? (
                  <p className="report-question-options">
                    Suggested options: {question.options.join(" · ")}
                  </p>
                ) : null}
                <textarea
                  id={`client-answer-${question.id}`}
                  value={answers[question.id] ?? ""}
                  required={question.required}
                  maxLength={5000}
                  rows={3}
                  onChange={(event) => {
                    const value = event.currentTarget.value;
                    setAnswers((current) => ({
                      ...current,
                      [question.id]: value,
                    }));
                  }}
                />
              </div>
            ))}
          </div>
          {error ? (
            <p className="report-follow-up-status error" role="alert">
              {error}
            </p>
          ) : null}
          <div className="report-answer-actions">
            <button className="button primary" type="submit">
              Generate response code
            </button>
          </div>
        </form>
      ) : (
        <section className="report-follow-up">
          <p role="alert" className="report-follow-up-status error">
            {payloadResult.error}
          </p>
          <Link className="button secondary" to={routes.home.href}>
            Return to ScopeSeed
          </Link>
        </section>
      )}

      {responseCode ? (
        <section className="report-follow-up" aria-labelledby="response-code-title">
          <h2 id="response-code-title">Your response code</h2>
          <p>
            Send this code to the person who shared the questions. It contains
            your answers, but not the original project request.
          </p>
          <textarea
            className="client-answer-code"
            aria-label="Client response code"
            readOnly
            value={responseCode}
            onFocus={(event) => event.currentTarget.select()}
            rows={5}
          />
          <div className="report-answer-actions">
            <button
              className="button secondary"
              type="button"
              onClick={() => void copyResponseCode()}
            >
              Copy response code
            </button>
          </div>
          <p className="report-follow-up-status" role="status">
            {status}
          </p>
        </section>
      ) : null}
    </div>
  );
}

import { MicTextarea } from "../components/MicField";
import { useState, type FormEvent } from "react";
import { useWorkingIdentity } from "../hooks/useWorkingIdentity";
import { useProject } from "../../../shared/context/ProjectContext";
import "../styles/change-requests.css";

import { ReportNavigation } from "../components/ReportNavigation";

export function ChangeRequests({ embedded = false }: { embedded?: boolean }) {
  const { role, can } = useWorkingIdentity();
  const { changeRequests, addChangeRequest, updateChangeRequestStatus } =
    useProject();
  const [description, setDescription] = useState("");
  const [reason, setReason] = useState("");
  const [timing, setTiming] = useState("");
  const [error, setError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!description.trim()) {
      setError("Describe what should change.");
      return;
    }
    addChangeRequest({
      description: description.trim(),
      reason: reason.trim(),
      timing: timing.trim(),
      status: "pending-review",
      origin: role === "freelancer" ? "professional" : "client",
    });
    setDescription("");
    setReason("");
    setTiming("");
    setError("");
  }

  return (
    <div className="change-requests-page">
      {!embedded && role === "freelancer" && <ReportNavigation />}
      <header className="change-requests-heading">
        <span className="workspace-eyebrow">Session workspace</span>
        <h1>
          {role === "freelancer" ? "Review scope changes" : "Request a change"}
        </h1>
        <p>
          Record a proposed change without automatically replacing the project
          brief or deliverables.
        </p>
      </header>
      {role === "freelancer" && (
        <p className="role-page-guidance">
          Local review notes only. No client is notified, and a review status
          does not change the agreed scope or automatically edit your documents.
        </p>
      )}

      {can("requestScopeChange") ? (
        <form className="change-request-form" onSubmit={submit}>
          <label>
            What should change?
            <MicTextarea
              value={description}
              rows={5}
              onChange={(event) => setDescription(event.target.value)}
              aria-invalid={error ? "true" : "false"}
            />
          </label>
          <label>
            Why is the change needed? <span>Optional</span>
            <MicTextarea
              value={reason}
              rows={3}
              onChange={(event) => setReason(event.target.value)}
            />
          </label>
          <label>
            Desired timing <span>Optional</span>
            <input
              value={timing}
              onChange={(event) => setTiming(event.target.value)}
            />
          </label>
          {error ? <p role="alert">{error}</p> : null}
          <button type="submit">Record Change Request</button>
        </form>
      ) : (
        <p className="role-restriction">
          This working mode does not record client change requests.
        </p>
      )}

      <section
        className="change-request-list"
        aria-labelledby="change-list-title"
      >
        <h2 id="change-list-title">Recorded change requests</h2>
        {changeRequests.length === 0 ? (
          <p>No change requests have been recorded in this session.</p>
        ) : (
          changeRequests.map((request) => (
            <article key={request.id}>
              <strong>{request.description}</strong>
              {request.reason ? <p>{request.reason}</p> : null}
              {request.timing ? <p>Desired timing: {request.timing}</p> : null}
              <span>Status: {request.status.replaceAll("-", " ")}</span>
              {can("reviewScopeChange") ? (
                <label>
                  Review status
                  <select
                    value={request.status}
                    onChange={(event) =>
                      updateChangeRequestStatus(
                        request.id,
                        event.target.value as typeof request.status,
                      )
                    }
                  >
                    <option value="pending-review">Pending review</option>
                    <option value="accepted-for-inclusion">
                      Accepted for inclusion
                    </option>
                    <option value="needs-clarification">
                      Needs clarification
                    </option>
                    <option value="not-included">Not included</option>
                  </select>
                </label>
              ) : null}
            </article>
          ))
        )}
      </section>
    </div>
  );
}

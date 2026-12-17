import { useRef, useState } from "react";
import { useProject } from "../../../shared/context/ProjectContext";

// The existing demo shares one project automatically. No live delivery is simulated.
export function ClientSharing() {
  const { isSample, project, requestDetails, clientQuestions, clientWorkspace } = useProject();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [search, setSearch] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  if (!isSample || !project) return null;
  const recipient = requestDetails.clientName || "Sample client";
  const matches = recipient.toLowerCase().includes(search.trim().toLowerCase());
  const questions = clientQuestions.filter(q => q.active);
  return <>
    <button ref={trigger} type="button" onClick={() => { setSearch(""); setConfirmed(false); dialog.current?.showModal(); }}>Send to Client — demo</button>
    <dialog ref={dialog} className="client-connect-dialog" aria-labelledby="sharing-title" onClose={() => trigger.current?.focus()} onClick={e => { if (e.target === e.currentTarget) dialog.current?.close(); }}>
      <button type="button" onClick={() => dialog.current?.close()}>Close</button>
      <h2 id="sharing-title">Review shared demo questions</h2>
      <p>Project: {project.title}</p>
      <label className="professional-search">Search the associated client<input type="search" value={search} onChange={e => { setSearch(e.target.value); setConfirmed(false); }} /></label>
      {matches ? <label><input type="radio" name="question-recipient" checked readOnly /> {recipient}</label> : <p>No matching recipient. Other projects cannot be selected here.</p>}
      <ol>{questions.map(q => <li key={q.id}>{q.wording}</li>)}</ol>
      <p>The current demo automatically shares active questions with its client view. This does not send a real message.</p>
      {!clientWorkspace.connected && <p>Connect the sample developer from the Client workspace first.</p>}
      <button type="button" disabled={!matches || !questions.length || !clientWorkspace.connected || confirmed} onClick={() => setConfirmed(true)}>Confirm demo recipient</button>
      {confirmed && <p role="status">These questions are available in the Client demo for this project. Switch role to answer them.</p>}
    </dialog>
  </>;
}

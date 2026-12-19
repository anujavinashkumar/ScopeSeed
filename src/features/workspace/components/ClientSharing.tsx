import { useContext, useState } from "react";
import { useProject } from "../../../shared/context/ProjectContext";

import { SampleConversationContext } from "../utils/reportNavigation";

export function ClientSharing() {
  const conversation = useContext(SampleConversationContext);
  const {
    isSample,
    project,
    requestDetails,
    clientQuestions,
    clientWorkspace,
  } = useProject();
  const [message, setMessage] = useState("");
  const questions = clientQuestions.filter((question) => question.active);
  const available =
    isSample && project && clientWorkspace.connected && questions.length > 0;
  if (conversation) return <div className="professional-sharing">
    <button type="button" className="workspace-secondary-action" disabled={!available || !questions.some(question => conversation.sendableIds.includes(question.id) && !conversation.pendingIds.includes(question.id))} onClick={() => conversation.askQuestions()}>Send Questions</button>
    <p role="status">{conversation.pendingIds.length ? "Awaiting response" : conversation.responsesVisible ? "Responses ready for review" : ""}</p>
  </div>;
  return (
    <div className="professional-sharing">
      <button
        type="button"
        className="workspace-secondary-action"
        disabled={!available}
        onClick={() =>
          setMessage(
            `Questions for ${project?.title} are already available to ${requestDetails.clientName || "the sample client"} in this demo. No real message was sent.`,
          )
        }
      >
        Send Questions to Client
      </button>
      <p role="status">
        {message ||
          (isSample
            ? clientWorkspace.connected
              ? "Active questions are shared automatically within this demo."
              : "Connect the sample client to share questions."
            : "Question delivery is unavailable. Copy questions to share them.")}
      </p>
    </div>
  );
}

import { useState } from "react";
import { useProject } from "../../../shared/context/ProjectContext";

export function ClientSharing() {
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

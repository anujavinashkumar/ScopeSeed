import { useEffect, useRef, useState } from "react";
import { useProject } from "../../../shared/context/ProjectContext";
import { isUsableSampleSnapshot } from "../../../shared/utils/sampleSnapshot";
import { demoClient, demoClientAnswers } from "../data/demoClient";

export function DemoClientSeed({ storageKey }: { storageKey: string }) {
  const {
    isSample,
    clientWorkspace,
    clientQuestions,
    setClientWorkspace,
    setClientQuestions,
    setRequestDetails,
    addChangeRequest,
  } = useProject();
  const seeded = useRef(false);
  const [needsSeed] = useState(() => {
    try {
      return !isUsableSampleSnapshot(
        JSON.parse(sessionStorage.getItem(storageKey) ?? "null"),
      );
    } catch {
      return true;
    }
  });
  useEffect(() => {
    if (!isSample || !needsSeed || seeded.current) return;
    seeded.current = true;
    const draft = { ...clientWorkspace.draft, title: demoClient.project };
    setClientWorkspace({
      ...clientWorkspace,
      draft,
      submitted: draft,
      connected: true,
      answersSubmitted: true,
    });
    setRequestDetails({
      title: demoClient.project,
      clientName: demoClient.name,
      clientEmail: "",
      references: [],
    });
    setClientQuestions(
      clientQuestions.map((question) => {
        const response = demoClientAnswers[question.findingId ?? ""];
        return response
          ? { ...question, response, resolution: "response-recorded" }
          : question;
      }),
    );
    addChangeRequest({
      description: demoClient.change,
      reason: "Sample client request",
      timing: "",
      status: "pending-review",
      origin: "client",
    });
  }, [
    isSample,
    needsSeed,
    clientWorkspace,
    clientQuestions,
    setClientWorkspace,
    setClientQuestions,
    setRequestDetails,
    addChangeRequest,
  ]);
  return null;
}

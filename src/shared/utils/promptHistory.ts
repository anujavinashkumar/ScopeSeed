import { isPromptAnalysis, type PromptAnalysis } from "./promptReport";

export type PromptHistoryEntry = {
  id: string;
  prompt: string;
  output: PromptAnalysis | null;
  createdAt: string;
};

function isPromptHistoryEntry(value: unknown): value is PromptHistoryEntry {
  if (!value || typeof value !== "object") return false;
  const entry = value as Record<string, unknown>;
  return (
    typeof entry.id === "string" &&
    typeof entry.prompt === "string" &&
    (entry.output === null ||
      (isPromptAnalysis(entry.output) &&
        entry.output.original_request === entry.prompt)) &&
    typeof entry.createdAt === "string" &&
    !Number.isNaN(Date.parse(entry.createdAt))
  );
}

async function errorMessage(response: Response) {
  try {
    const body = (await response.json()) as { error?: unknown };
    if (typeof body.error === "string") return body.error;
  } catch {
    // Keep a useful request error when the server response is not JSON.
  }
  return "The prompt history service could not complete this request.";
}

export async function savePromptHistory(
  prompt: string,
  output: PromptAnalysis,
) {
  const response = await fetch("/api/prompt-history", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt, output }),
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error(await errorMessage(response));
}

export async function getPromptHistory(): Promise<PromptHistoryEntry[]> {
  const response = await fetch("/api/prompt-history", {
    credentials: "same-origin",
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error(await errorMessage(response));

  const body = (await response.json()) as { prompts?: unknown };
  if (
    !Array.isArray(body.prompts) ||
    !body.prompts.every(isPromptHistoryEntry)
  ) {
    throw new Error("The server returned invalid prompt history.");
  }
  return body.prompts;
}

export async function downloadPromptHistoryPdf(): Promise<Blob> {
  const response = await fetch("/api/prompt-history/pdf", {
    credentials: "same-origin",
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw new Error(await errorMessage(response));
  if (!response.headers.get("content-type")?.includes("application/pdf")) {
    throw new Error("The server did not return a PDF file.");
  }
  return response.blob();
}

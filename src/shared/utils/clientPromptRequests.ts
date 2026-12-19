export type ClientPromptRequest = {
  id: string;
  title: string;
  prompt: string;
  deadline: string;
  budget: string;
  references: string[];
  status: "pending" | "responded";
  developerReply: string | null;
  createdAt: string;
  respondedAt: string | null;
  clientName?: string;
};

type RequestDraft = Omit<
  ClientPromptRequest,
  | "id"
  | "status"
  | "developerReply"
  | "createdAt"
  | "respondedAt"
  | "clientName"
>;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function isClientPromptRequest(value: unknown): value is ClientPromptRequest {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.title === "string" &&
    typeof value.prompt === "string" &&
    typeof value.deadline === "string" &&
    typeof value.budget === "string" &&
    Array.isArray(value.references) &&
    value.references.every((reference) => typeof reference === "string") &&
    (value.status === "pending" || value.status === "responded") &&
    (typeof value.developerReply === "string" ||
      value.developerReply === null) &&
    typeof value.createdAt === "string" &&
    (typeof value.respondedAt === "string" || value.respondedAt === null) &&
    (value.clientName === undefined || typeof value.clientName === "string")
  );
}

async function request(
  path: string,
  method: "GET" | "POST" | "PATCH",
  body?: object,
): Promise<unknown> {
  const response = await fetch(`/api/client-requests${path}`, {
    method,
    credentials: "same-origin",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20000),
  });
  let result: unknown = null;
  try {
    result = await response.json();
  } catch {
    if (response.ok)
      throw new Error("The client request service returned an invalid response.");
  }
  const error = isRecord(result) ? result.error : null;
  if (!response.ok) {
    throw new Error(
      typeof error === "string"
        ? error
        : "The client request could not be completed. Please try again.",
    );
  }
  return result;
}

function parseRequest(value: unknown): ClientPromptRequest {
  if (!isClientPromptRequest(value)) {
    throw new Error("The account service returned an invalid client request.");
  }
  return value;
}

export async function getClientPromptRequests(): Promise<
  ClientPromptRequest[]
> {
  const result = await request("", "GET");
  if (!isRecord(result) || !Array.isArray(result.requests)) {
    throw new Error("The account service returned an invalid request list.");
  }
  return result.requests.map(parseRequest);
}

export async function submitClientPromptRequest(
  input: RequestDraft,
): Promise<ClientPromptRequest> {
  const result = await request("", "POST", input);
  if (!isRecord(result)) {
    throw new Error("The account service returned an invalid client request.");
  }
  return parseRequest(result.request);
}

export async function replyToClientPromptRequest(
  id: string,
  reply: string,
): Promise<ClientPromptRequest> {
  const result = await request(
    `/${encodeURIComponent(id)}/reply`,
    "PATCH",
    { reply },
  );
  if (!isRecord(result)) {
    throw new Error("The account service returned an invalid client request.");
  }
  return parseRequest(result.request);
}

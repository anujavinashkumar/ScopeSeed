export type DeveloperProfile = {
  name: string;
  phoneNumber: string | null;
};

export type ClientProfile = {
  name: string;
};

export type DeveloperConnection = {
  developer: DeveloperProfile | null;
  client: ClientProfile | null;
  demoAccount: boolean;
};

export class DeveloperConnectionError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "DeveloperConnectionError";
  }
}

async function request(
  path: string,
  mobileNumber?: string,
): Promise<DeveloperConnection> {
  type ResponseBody = {
    connection?: Omit<DeveloperConnection, "demoAccount">;
    demoAccount?: unknown;
    error?: unknown;
  };
  const response = await fetch(`/api/connections${path}`, {
    method: mobileNumber ? "POST" : "GET",
    credentials: "same-origin",
    headers: mobileNumber ? { "Content-Type": "application/json" } : undefined,
    body: mobileNumber ? JSON.stringify({ mobileNumber }) : undefined,
    signal: AbortSignal.timeout(20000),
  });
  let result: ResponseBody | null = null;
  try {
    result = (await response.json()) as ResponseBody;
  } catch {
    // The status below still identifies a failed request if the body is not JSON.
  }
  if (!response.ok) {
    throw new DeveloperConnectionError(
      typeof result?.error === "string"
        ? result.error
        : "The developer connection could not be completed. Please try again.",
      response.status,
    );
  }
  if (
    !result?.connection ||
    typeof result.demoAccount !== "boolean" ||
    (result.connection.developer !== null &&
      (typeof result.connection.developer?.name !== "string" ||
        (result.connection.developer.phoneNumber !== null &&
          typeof result.connection.developer.phoneNumber !== "string"))) ||
    (result.connection.client !== null &&
      typeof result.connection.client?.name !== "string")
  ) {
    throw new Error("The account service returned an invalid connection.");
  }
  return { ...result.connection, demoAccount: result.demoAccount };
}

export function getDeveloperConnection() {
  return request("/current");
}

export function connectDeveloper(mobileNumber: string) {
  return request("", mobileNumber);
}

export async function completeDemoRequestConnection() {
  const response = await fetch(
    "/api/connections/demo-request-complete",
    {
      method: "POST",
      credentials: "same-origin",
      signal: AbortSignal.timeout(20000),
    },
  );
  const result = (await response.json().catch(() => null)) as
    | { disconnected?: unknown; error?: unknown }
    | null;
  if (!response.ok) {
    throw new DeveloperConnectionError(
      typeof result?.error === "string"
        ? result.error
        : "The demo connection could not be ended. Please try again.",
      response.status,
    );
  }
  if (result?.disconnected !== true)
    throw new Error("The account service returned an invalid disconnect result.");
}

import { AnalysisError } from "./analysis.mjs";

export class RequestError extends Error {
  constructor(message, statusCode) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function handleErrorMiddleware(error, request, response, fallback = {}) {
  const isExpectedError =
    error instanceof RequestError || error instanceof AnalysisError;
  const statusCode = isExpectedError ? error.statusCode : (fallback.statusCode ?? 500);
  const message = isExpectedError
    ? error.message
    : (fallback.message ?? "An unexpected server error occurred.");
  const requestPath = String(request.url ?? "/").split("?", 1)[0] || "/";

  if (statusCode >= 500) {
    console.error(
      `Unhandled request error: ${request.method ?? "UNKNOWN"} ${requestPath}`,
      error,
    );
  }

  if (response.destroyed || response.writableEnded) return;
  if (response.headersSent) {
    response.destroy();
    return;
  }

  response.writeHead(statusCode, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  });
  response.end(JSON.stringify({ error: message }));
}

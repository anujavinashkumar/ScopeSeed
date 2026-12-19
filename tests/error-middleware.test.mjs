import test from "node:test";
import assert from "node:assert/strict";
import {
  handleErrorMiddleware,
  RequestError,
} from "../server/error-handler.mjs";

function createResponse() {
  return {
    destroyed: false,
    headersSent: false,
    writableEnded: false,
    writeHead(statusCode, headers) {
      this.statusCode = statusCode;
      this.headers = headers;
      this.headersSent = true;
    },
    end(body) {
      this.body = body;
      this.writableEnded = true;
    },
    destroy() {
      this.destroyed = true;
    },
  };
}

test("error middleware returns expected client errors as JSON", () => {
  const response = createResponse();
  const error = new RequestError("Invalid request.", 400);

  handleErrorMiddleware(error, { method: "POST", url: "/api/test" }, response);

  assert.equal(response.statusCode, 400);
  assert.equal(response.headers["content-type"], "application/json; charset=utf-8");
  assert.deepEqual(JSON.parse(response.body), { error: "Invalid request." });
});

test("error middleware hides unexpected server details", () => {
  const response = createResponse();
  const originalError = console.error;
  console.error = () => {};

  try {
    handleErrorMiddleware(
      new Error("sensitive internal detail"),
      { method: "GET", url: "/api/test?token=secret" },
      response,
    );
  } finally {
    console.error = originalError;
  }

  assert.equal(response.statusCode, 500);
  assert.deepEqual(JSON.parse(response.body), {
    error: "An unexpected server error occurred.",
  });
});

test("error middleware supports endpoint-safe fallback responses", () => {
  const response = createResponse();
  const originalError = console.error;
  console.error = () => {};

  try {
    handleErrorMiddleware(
      new Error("sensitive internal detail"),
      { method: "POST", url: "/api/source/fetch" },
      response,
      { statusCode: 502, message: "The source could not be fetched." },
    );
  } finally {
    console.error = originalError;
  }

  assert.equal(response.statusCode, 502);
  assert.deepEqual(JSON.parse(response.body), {
    error: "The source could not be fetched.",
  });
});

test("error middleware destroys responses that already sent headers", () => {
  const response = createResponse();
  response.headersSent = true;

  handleErrorMiddleware(
    new RequestError("Invalid request.", 400),
    { method: "GET", url: "/api/test" },
    response,
  );

  assert.equal(response.destroyed, true);
  assert.equal(response.body, undefined);
});

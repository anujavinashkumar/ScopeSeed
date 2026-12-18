import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { serveStatic } from "./static.mjs";
import { AnalysisError, analyzePromptWithProviders } from "./analysis.mjs";
import {
  persistentAuth,
  initializeAuthStore,
  findAuthUserByEmail,
  createAuthUser,
  createAuthSession,
  findAuthSession,
  deleteAuthSession,
  ensureDemoAccount,
  closeAuthStore,
} from "./auth-store.mjs";
import { fetchGoogleSource } from "./source-fetch.mjs";

const port = Number(process.env.PORT ?? 3001);
const maxBodyBytes = 200_000;
const maxVoiceBodyBytes = 26 * 1024 * 1024;
const maxPromptLength = 50_000;
const maxSourceTextLength = 50_000;
const sessionLifetimeMs = 7 * 24 * 60 * 60 * 1000;
const allowedOrigin =
  process.env.ALLOWED_ORIGIN ||
  process.env.RENDER_EXTERNAL_URL ||
  "http://127.0.0.1:5173";
const host = process.env.HOST ?? "127.0.0.1";
const authUsers = new Map();
const authSessions = new Map();
const demoEmail = "demo@scopeseed.com";
const demoPassword = "DemoPass123!";
const registrationPasswordPattern = /^[A-Za-z0-9@#!]{8,16}$/;
const emailPattern =
  /^[^\s@]+@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i;
const registrationEmailPattern =
  /^[A-Za-z0-9]+(?:\.[A-Za-z0-9]+)*@[A-Za-z0-9]+(?:\.[A-Za-z0-9]+)+$/;

function parseCookies(request) {
  const cookies = {};
  for (const pair of String(request.headers.cookie ?? "").split(";")) {
    const separator = pair.indexOf("=");
    if (separator < 0) continue;
    cookies[pair.slice(0, separator).trim()] = pair.slice(separator + 1).trim();
  }
  return cookies;
}

function setSessionCookie(response, sessionId) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  response.setHeader(
    "set-cookie",
    `scopeseed_session=${sessionId}; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800${secure}`,
  );
}

function normalizeEmail(value) {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return emailPattern.test(email) ? email : null;
}

function normalizeRegistrationEmail(value) {
  const email = normalizeEmail(value);
  return email &&
    email.length <= 25 &&
    registrationEmailPattern.test(email)
    ? email
    : null;
}

function hashPassword(password, salt = randomBytes(16).toString("base64")) {
  const hash = scryptSync(password, salt, 64).toString("base64");
  return { salt, hash };
}

function verifyPassword(password, stored) {
  if (!stored?.salt || !stored?.hash) return false;
  const actual = scryptSync(password, stored.salt, 64);
  const expected = Buffer.from(stored.hash, "base64");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

class RequestError extends Error {
  constructor(message, statusCode) {
    super(message);
    this.statusCode = statusCode;
  }
}

function sendJson(response, statusCode, body) {
  response.writeHead(statusCode, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  });
  response.end(JSON.stringify(body));
}

async function readJsonBody(request) {
  const chunks = [];
  let totalBytes = 0;

  for await (const chunk of request) {
    totalBytes += chunk.length;
    if (totalBytes > maxBodyBytes) {
      throw new RequestError("Request body is too large.", 413);
    }
    chunks.push(chunk);
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new RequestError("Request body must be valid JSON.", 400);
  }
}

async function readRequestBody(request, maxBytes) {
  const chunks = [];
  let totalBytes = 0;
  for await (const chunk of request) {
    totalBytes += chunk.length;
    if (totalBytes > maxBytes)
      throw new RequestError("The voice recording is too large.", 413);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

const server = createServer(async (request, response) => {
  if (request.url === "/health" && request.method === "GET") {
    sendJson(response, 200, { status: "ok" });
    return;
  }

  if (request.url === "/api/source/voice/transcribe" && request.method === "POST") {
    try {
      const pythonApi = process.env.PYTHON_SOURCE_API_URL?.replace(/\/$/, "");
      if (!pythonApi)
        throw new RequestError("Voice transcription service is unavailable.", 503);
      const contentType = request.headers["content-type"];
      if (!contentType?.startsWith("multipart/form-data"))
        throw new RequestError("Content-Type must be multipart/form-data.", 415);
      const body = await readRequestBody(request, maxVoiceBodyBytes);
      const pythonResponse = await fetch(`${pythonApi}/voice/transcribe`, {
        method: "POST",
        headers: { "Content-Type": contentType },
        body,
        signal: AbortSignal.timeout(120000),
      });
      const result = await pythonResponse.json().catch(() => null);
      if (!pythonResponse.ok) {
        const detail =
          typeof result?.detail === "string"
            ? result.detail
            : "Voice transcription failed.";
        throw new RequestError(detail, pythonResponse.status);
      }
      sendJson(response, 200, {
        text: typeof result?.text === "string" ? result.text : "",
      });
    } catch (error) {
      if (error instanceof RequestError) {
        sendJson(response, error.statusCode, { error: error.message });
        return;
      }
      sendJson(response, 502, {
        error: error instanceof Error ? error.message : "Voice transcription failed.",
      });
    }
    return;
  }

  if (request.url === "/api/source/fetch" && request.method === "POST") {
    try {
      if (!request.headers["content-type"]?.startsWith("application/json")) {
        throw new RequestError("Content-Type must be application/json.", 415);
      }
      const body = await readJsonBody(request);
      const url = typeof body?.url === "string" ? body.url.trim() : "";
      if (!url)
        throw new RequestError(
          "Enter a website or Google Drive link.",
          400,
        );
      let text = "";
      const pythonApi = process.env.PYTHON_SOURCE_API_URL?.replace(/\/$/, "");
      if (pythonApi) {
        const pythonResponse = await fetch(`${pythonApi}/source/fetch`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url }),
          signal: AbortSignal.timeout(25000),
        });
        const pythonResult = await pythonResponse.json().catch(() => null);
        if (!pythonResponse.ok) {
          const detail =
            typeof pythonResult?.detail === "string"
              ? pythonResult.detail
              : "The source URL could not be fetched.";
          throw new RequestError(detail, pythonResponse.status === 422 ? 422 : 502);
        }
        text = typeof pythonResult?.text === "string" ? pythonResult.text : "";
      } else {
        text = await fetchGoogleSource(url);
      }
      if (!text?.trim())
        throw new RequestError(
          "No readable text was found in this Google Drive file.",
          422,
        );
      const sourceText =
        text.length > maxSourceTextLength
          ? `${text.slice(0, maxSourceTextLength)}\n\n[Source text truncated to 50,000 characters.]`
          : text;
      sendJson(response, 200, { text: sourceText });
    } catch (error) {
      if (error instanceof RequestError) {
        sendJson(response, error.statusCode, { error: error.message });
        return;
      }
      sendJson(response, 502, {
        error:
          error instanceof Error
            ? error.message
            : "The Google Drive file could not be fetched.",
      });
    }
    return;
  }

  if (request.url?.startsWith("/api/auth/")) {
    const origin = request.headers.origin;
    if (origin && origin !== allowedOrigin) {
      sendJson(response, 403, { error: "Origin not allowed." });
      return;
    }
  }

  if (request.url === "/api/auth/session" && request.method === "GET") {
    const sessionId = parseCookies(request).scopeseed_session;
    let session = null;
    if (sessionId) {
      session = persistentAuth
        ? await findAuthSession(sessionId).catch(() => null)
        : authSessions.get(sessionId);
    }
    if (!session || (!persistentAuth && session.expiresAt <= Date.now())) {
      if (sessionId && !persistentAuth) authSessions.delete(sessionId);
      sendJson(response, 401, { error: "Not authenticated." });
      return;
    }
    sendJson(response, 200, { user: persistentAuth ? session : session.user });
    return;
  }

  if (request.url === "/api/auth/register" && request.method === "POST") {
    try {
      if (!request.headers["content-type"]?.startsWith("application/json")) {
        throw new RequestError("Content-Type must be application/json.", 415);
      }
      const body = await readJsonBody(request);
      const email = normalizeRegistrationEmail(body?.email);
      if (!email) {
        throw new RequestError(
          "Use up to 25 characters with letters, numbers, @, and dots, and include a valid domain.",
          400,
        );
      }
      if (typeof body.password !== "string" || body.password.length < 8) {
        throw new RequestError("Password must be at least 8 characters.", 400);
      }
      if (!registrationPasswordPattern.test(body.password)) {
        throw new RequestError(
          "Use 8–16 characters with letters, numbers, and only @, #, or !.",
          400,
        );
      }
      if (persistentAuth) {
        if (await findAuthUserByEmail(email)) {
          throw new RequestError(
            "An account already exists for this email address.",
            409,
          );
        }
      } else if (authUsers.has(email)) {
        throw new RequestError(
          "An account already exists for this email address.",
          409,
        );
      }
      const name = typeof body.name === "string" ? body.name.trim() : "";
      if (!name) throw new RequestError("Enter your name.", 400);
      const role = ["freelancer", "client", "developer", "general"].includes(
        body.role,
      )
        ? body.role
        : "general";
      const interests = Array.isArray(body.interests)
        ? body.interests
            .filter((interest) => typeof interest === "string")
            .map((interest) => interest.trim())
            .filter(Boolean)
            .slice(0, 12)
        : [];
      const password = hashPassword(body.password);
      const user = { id: randomUUID(), name, email, role, interests };
      if (persistentAuth) {
        await createAuthUser({ ...user, password });
      } else {
        authUsers.set(email, { ...user, password });
      }

      const sessionId = randomBytes(32).toString("base64url");
      const session = { id: user.id, name: user.name, role: user.role };
      if (persistentAuth) {
        await createAuthSession(
          sessionId,
          user.id,
          Date.now() + sessionLifetimeMs,
        );
      } else {
        authSessions.set(sessionId, {
          user: session,
          expiresAt: Date.now() + sessionLifetimeMs,
        });
      }
      setSessionCookie(response, sessionId);
      sendJson(response, 200, { user: session });
    } catch (error) {
      if (error instanceof RequestError) {
        sendJson(response, error.statusCode, { error: error.message });
        return;
      }
      console.error("Unexpected registration server error.", error);
      sendJson(response, 500, { error: "The account could not be created." });
    }
    return;
  }

  if (request.url === "/api/auth/login" && request.method === "POST") {
    try {
      if (!request.headers["content-type"]?.startsWith("application/json")) {
        throw new RequestError("Content-Type must be application/json.", 415);
      }
      const body = await readJsonBody(request);
      const email = normalizeEmail(body?.email);
      if (!email) throw new RequestError("Enter a valid email address.", 400);
      if (typeof body.password !== "string" || body.password.length === 0) {
        throw new RequestError("Enter your password.", 400);
      }
      const account = persistentAuth
        ? await findAuthUserByEmail(email)
        : authUsers.get(email);
      const passwordRecord = persistentAuth
        ? { salt: account?.password_salt, hash: account?.password_hash }
        : account?.password;
      if (persistentAuth && account) {
        account.password = passwordRecord;
      }
      if (!account || !verifyPassword(body.password, account.password)) {
        throw new RequestError("Email or password is incorrect.", 401);
      }
      if (body.role !== undefined) {
        if (body.role !== "client" && body.role !== "freelancer") {
          throw new RequestError(
            "Select Client or Freelancer / Developer to sign in.",
            400,
          );
        }
        const accountRole = account.role === "client" ? "client" : "freelancer";
        if (body.role !== accountRole) {
          const accountRoleLabel =
            accountRole === "client" ? "Client" : "Freelancer / Developer";
          throw new RequestError(
            `This account was registered as ${accountRoleLabel}. Select ${accountRoleLabel} to sign in.`,
            403,
          );
        }
      }
      const sessionId = randomBytes(32).toString("base64url");
      const session = {
        id: account.id,
        name: account.name,
        role: account.role,
      };
      if (persistentAuth) {
        await createAuthSession(
          sessionId,
          account.id,
          Date.now() + sessionLifetimeMs,
        );
      } else {
        authSessions.set(sessionId, {
          user: session,
          expiresAt: Date.now() + sessionLifetimeMs,
        });
      }
      setSessionCookie(response, sessionId);
      sendJson(response, 200, { user: session });
    } catch (error) {
      if (error instanceof RequestError) {
        sendJson(response, error.statusCode, { error: error.message });
        return;
      }
      console.error("Unexpected login server error.", error);
      sendJson(response, 500, { error: "Sign-in could not be completed." });
    }
    return;
  }

  if (request.url === "/api/auth/logout" && request.method === "POST") {
    const sessionId = parseCookies(request).scopeseed_session;
    if (persistentAuth) {
      await deleteAuthSession(sessionId).catch(() => {});
    } else if (sessionId) {
      authSessions.delete(sessionId);
    }
    response.setHeader(
      "set-cookie",
      `scopeseed_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${process.env.NODE_ENV === "production" ? "; Secure" : ""}`,
    );
    sendJson(response, 200, { loggedOut: true });
    return;
  }

  const requestPath = new URL(request.url ?? "/", "http://localhost").pathname;
  const isUpdatedAnalysis = requestPath === "/api/analyze/updated";
  if (requestPath === "/api/analyze" || isUpdatedAnalysis) {
    if (request.method !== "POST") {
      sendJson(response, 405, { error: "Method not allowed." });
      return;
    }

    const origin = request.headers.origin;
    if (origin && origin !== allowedOrigin) {
      sendJson(response, 403, { error: "Origin not allowed." });
      return;
    }

    if (!request.headers["content-type"]?.startsWith("application/json")) {
      sendJson(response, 415, {
        error: "Content-Type must be application/json.",
      });
      return;
    }

    try {
      const body = await readJsonBody(request);
      const text = isUpdatedAnalysis ? body?.originalInput : body?.text;
      if (typeof text !== "string") {
        throw new RequestError(
          isUpdatedAnalysis
            ? "Updated analysis must include originalInput."
            : "Request must include prompt text.",
          400,
        );
      }
      if (text.length > maxPromptLength) {
        throw new RequestError(
          `Prompt text must be ${maxPromptLength.toLocaleString()} characters or fewer.`,
          413,
        );
      }
      if (!text.trim()) {
        throw new RequestError("Enter prompt text to analyze.", 400);
      }
      if (
        isUpdatedAnalysis &&
        (!Array.isArray(body.clarificationAnswers) ||
          body.clarificationAnswers.length === 0)
      ) {
        throw new RequestError(
          "Updated analysis requires at least one answered clarification question.",
          400,
        );
      }

      const result = await analyzePromptWithProviders(text, {
        analysisProvider: "tokenrouter",
        clarificationAnswers: body.clarificationAnswers ?? [],
      });
      sendJson(response, 200, result);
    } catch (error) {
      if (error instanceof RequestError || error instanceof AnalysisError) {
        sendJson(response, error.statusCode, { error: error.message });
        return;
      }

      console.error("Unexpected prompt analysis server error.", error);
      sendJson(response, 500, {
        error: "An unexpected analysis server error occurred.",
      });
    }
    return;
  }

  if (
    process.env.SERVE_STATIC === "true" &&
    (await serveStatic(request, response))
  ) {
    return;
  }
  sendJson(response, 404, { error: "Not found." });
});

server.on("error", (error) => {
  console.error("Could not start the local server.", error);
  process.exitCode = 1;
});

let sourceApiChild = null;
if (process.env.SOURCE_API_AUTO_START === "true") {
  const pythonExecutable =
    process.env.PYTHON_EXECUTABLE ||
    (process.platform === "win32" ? "python" : "python3");
  sourceApiChild = spawn(
    pythonExecutable,
    [
      "-m",
      "uvicorn",
      "server.source_api:app",
      "--host",
      "127.0.0.1",
      "--port",
      "8000",
    ],
    {
      cwd: process.cwd(),
      stdio: "inherit",
      env: process.env,
    },
  );
  sourceApiChild.on("error", (error) => {
    console.error("Could not start the Python source extraction API.", error);
  });
}

initializeAuthStore()
  .then(async () => {
    const demoPasswordRecord = hashPassword(demoPassword);
    const demoUser = {
      id: "demo-scopeseed-user",
      name: "ScopeSeed Demo",
      email: demoEmail,
      role: "general",
      password: demoPasswordRecord,
    };
    if (persistentAuth) {
      await ensureDemoAccount(demoUser);
    } else {
      authUsers.set(demoEmail, demoUser);
    }
    server.listen(port, host, () => {
      console.info(
        `ScopeSeed server listening on ${host}:${server.address().port}`,
      );
    });
  })
  .catch((error) => {
    console.error("Could not initialize the authentication database.", error);
    process.exitCode = 1;
  });

process.on("SIGINT", async () => {
  server.close();
  await closeAuthStore();
  sourceApiChild?.kill();
});

import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { once } from "node:events";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));

async function availablePort() {
  const server = createServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string")
    throw new Error("Could not allocate a test port.");
  await new Promise((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  );
  return address.port;
}

async function waitForApi(child, url) {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    if (child.exitCode !== null)
      throw new Error("Prompt history API exited before becoming ready.");
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
  throw new Error("Prompt history API did not become ready.");
}

test("prompt history is authenticated, user-scoped, timestamped, and exportable", async () => {
  let pdfRequest;
  const pdfBytes = Buffer.from("%PDF-test");
  const pdfService = createServer(async (request, response) => {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    pdfRequest = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    response.writeHead(200, { "content-type": "application/pdf" });
    response.end(pdfBytes);
  });
  pdfService.listen(0, "127.0.0.1");
  await once(pdfService, "listening");
  const pdfAddress = pdfService.address();
  if (!pdfAddress || typeof pdfAddress === "string")
    throw new Error("Could not start the PDF service mock.");

  const port = await availablePort();
  const child = spawn(process.execPath, ["server/index.mjs"], {
    cwd: root,
    stdio: "ignore",
    env: {
      ...process.env,
      HOST: "127.0.0.1",
      PORT: String(port),
      DATABASE_URL: "",
      DATABASE_INTERNAL_URL: "",
      DATABASE_EXTERNAL_URL: "",
      PYTHON_SOURCE_API_URL: `http://127.0.0.1:${pdfAddress.port}`,
      SOURCE_API_AUTO_START: "false",
    },
  });

  try {
    const base = `http://127.0.0.1:${port}`;
    await waitForApi(child, `${base}/health`);

    const unauthenticated = await fetch(`${base}/api/prompt-history`);
    assert.equal(unauthenticated.status, 401);

    const login = await fetch(`${base}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: "demo@scopeseed.com",
        password: "DemoPass123!",
        role: "freelancer",
      }),
    });
    assert.equal(login.status, 200);
    const cookie = login.headers.get("set-cookie")?.split(";")[0];
    assert.match(cookie ?? "", /^scopeseed_session=/);

    const emptyPrompt = await fetch(`${base}/api/prompt-history`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie: cookie ?? "" },
      body: JSON.stringify({ prompt: "   " }),
    });
    assert.equal(emptyPrompt.status, 400);

    const mismatchedOutput = await fetch(`${base}/api/prompt-history`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie: cookie ?? "" },
      body: JSON.stringify({
        prompt: "Build a project dashboard.",
        output: { original_request: "A different prompt." },
      }),
    });
    assert.equal(mismatchedOutput.status, 400);

    const output = {
      original_request: "Build a project dashboard.",
      goal: "Create a clear project dashboard.",
      confirmed: [{ id: "f1", title: "Dashboard", detail: "Show project status." }],
    };
    const saved = await fetch(`${base}/api/prompt-history`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie: cookie ?? "" },
      body: JSON.stringify({
        prompt: "Build a project dashboard.",
        output,
      }),
    });
    assert.equal(saved.status, 201);
    const savedEntry = (await saved.json()).prompt;
    assert.equal(savedEntry.prompt, "Build a project dashboard.");
    assert.deepEqual(savedEntry.output, output);
    assert.ok(Number.isFinite(Date.parse(savedEntry.createdAt)));

    const spacedPrompt = "  Build a project dashboard.\n";
    const spacedOutput = { ...output, original_request: spacedPrompt };
    const spacedSave = await fetch(`${base}/api/prompt-history`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie: cookie ?? "" },
      body: JSON.stringify({ prompt: spacedPrompt, output: spacedOutput }),
    });
    assert.equal(spacedSave.status, 201);
    const spacedEntry = (await spacedSave.json()).prompt;
    assert.equal(spacedEntry.prompt, spacedPrompt);
    assert.deepEqual(spacedEntry.output, spacedOutput);

    const historyResponse = await fetch(`${base}/api/prompt-history`, {
      headers: { cookie: cookie ?? "" },
    });
    assert.equal(historyResponse.status, 200);
    assert.deepEqual((await historyResponse.json()).prompts, [
      spacedEntry,
      savedEntry,
    ]);

    const otherLogin = await fetch(`${base}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: "client@scopeseed.com",
        password: "DemoPass123!",
        role: "client",
      }),
    });
    const otherCookie = otherLogin.headers.get("set-cookie")?.split(";")[0];
    const otherHistory = await fetch(`${base}/api/prompt-history`, {
      headers: { cookie: otherCookie ?? "" },
    });
    assert.deepEqual((await otherHistory.json()).prompts, []);

    const pdf = await fetch(`${base}/api/prompt-history/pdf`, {
      headers: { cookie: cookie ?? "" },
    });
    assert.equal(pdf.status, 200);
    assert.equal(pdf.headers.get("content-type"), "application/pdf");
    assert.match(
      pdf.headers.get("content-disposition") ?? "",
      /prompt-history\.pdf/u,
    );
    assert.deepEqual(Buffer.from(await pdf.arrayBuffer()), pdfBytes);
    assert.deepEqual(pdfRequest.prompts, [
      {
        prompt: spacedEntry.prompt,
        output: spacedOutput,
        created_at: spacedEntry.createdAt,
      },
      {
        prompt: savedEntry.prompt,
        output,
        created_at: savedEntry.createdAt,
      },
    ]);
  } finally {
    if (child.exitCode === null && child.signalCode === null) {
      child.kill();
      await new Promise((resolve) => child.once("exit", resolve));
    }
    await new Promise((resolve, reject) =>
      pdfService.close((error) => (error ? reject(error) : resolve())),
    );
  }
});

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

test("analysis routes require Experiential Labs configuration", async () => {
  const port = await availablePort();
  const child = spawn(process.execPath, ["server/index.mjs"], {
    cwd: root,
    stdio: "ignore",
    env: {
      ...process.env,
      HOST: "127.0.0.1",
      PORT: String(port),
      DATABASE_URL: "",
      DEMO_LOGIN_ENABLED: "false",
      ANALYSIS_PROVIDER: "tokenrouter",
      EXPERIENTIAL_LABS_API_KEY: "",
      TOKENROUTER_API_KEY: "legacy-tokenrouter-key",
      TOKENROUTER_MODELS:
        "openai/gpt-6.3-astra,google/gemini-4-neon",
    },
  });

  try {
    const base = `http://127.0.0.1:${port}`;
    let ready = false;
    for (let attempt = 0; attempt < 50 && !ready; attempt += 1) {
      if (child.exitCode !== null)
        throw new Error("Test server exited before becoming ready.");
      try {
        ready = (await fetch(`${base}/health`)).ok;
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    }
    assert.equal(ready, true);

    const requests = [
      ["/api/analyze", { text: "Build a website." }],
      [
        "/api/analyze/updated",
        {
          originalInput: "Build a website.",
          clarificationAnswers: [
            {
              answer_id: "answer-1",
              question_id: "delivery-date",
              question: "When is it due?",
              text: "June 15.",
            },
          ],
        },
      ],
    ];

    for (const [endpoint, body] of requests) {
      const response = await fetch(`${base}${endpoint}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      assert.equal(response.status, 503, endpoint);
      assert.match(
        (await response.json()).error,
        /EXPERIENTIAL_LABS_API_KEY/u,
      );
    }
  } finally {
    if (child.exitCode === null && child.signalCode === null) {
      child.kill();
      await new Promise((resolve) => child.once("exit", resolve));
    }
  }
});

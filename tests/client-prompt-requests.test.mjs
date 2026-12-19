import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { startPhoneNumberApiMock } from "./helpers/phone-number-api-mock.mjs";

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

async function register(base, { email, name, role, mobileNumber }) {
  const response = await fetch(`${base}/api/auth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      email,
      password: "CorrectHorse1!",
      name,
      role,
      mobileNumber,
    }),
  });
  assert.equal(response.status, 200);
  return response.headers.get("set-cookie")?.split(";")[0] ?? "";
}

test("client prompts are assigned to a developer and replies return to the client", async () => {
  const port = await availablePort();
  const phoneApi = await startPhoneNumberApiMock();
  const child = spawn(process.execPath, ["server/index.mjs"], {
    cwd: root,
    stdio: "ignore",
    env: {
      ...process.env,
      DATABASE_URL: "",
      DATABASE_INTERNAL_URL: "",
      DATABASE_EXTERNAL_URL: "",
      HOST: "127.0.0.1",
      PORT: String(port),
      PYTHON_SOURCE_API_URL: phoneApi.url,
      SOURCE_API_AUTO_START: "false",
    },
  });

  try {
    const base = `http://127.0.0.1:${port}`;
    let ready = false;
    for (let attempt = 0; attempt < 50; attempt += 1) {
      if (child.exitCode !== null)
        throw new Error("Prompt request server exited before becoming ready.");
      try {
        const response = await fetch(`${base}/health`);
        if (response.ok) {
          ready = true;
          break;
        }
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    }
    assert.equal(ready, true, "Prompt request server did not become ready.");

    const clientCookie = await register(base, {
      email: "client@test.dev",
      name: "Client One",
      role: "client",
      mobileNumber: "9876543212",
    });
    const unconnectedClientCookie = await register(base, {
      email: "unconnected@test.dev",
      name: "Unconnected Client",
      role: "client",
      mobileNumber: "9876543213",
    });
    const developerCookie = await register(base, {
      email: "developer@test.dev",
      name: "Developer One",
      role: "developer",
      mobileNumber: "9876543210",
    });
    const otherDeveloperCookie = await register(base, {
      email: "otherdev@test.dev",
      name: "Developer Two",
      role: "developer",
      mobileNumber: "9876543211",
    });

    const connect = await fetch(`${base}/api/connections`, {
      method: "POST",
      headers: {
        cookie: clientCookie,
        "content-type": "application/json",
      },
      body: JSON.stringify({ mobileNumber: "9876543210" }),
    });
    assert.equal(connect.status, 200);

    const submission = await fetch(`${base}/api/client-requests`, {
      method: "POST",
      headers: {
        cookie: clientCookie,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        title: "Portfolio website",
        prompt: "Build a portfolio website with a project gallery.",
        deadline: "Next month",
        budget: "$2,000",
        references: ["https://example.com"],
      }),
    });
    assert.equal(submission.status, 201);
    const submittedRequest = (await submission.json()).request;
    assert.equal(submittedRequest.status, "pending");
    assert.equal(submittedRequest.developerReply, null);

    const developerInbox = await fetch(`${base}/api/client-requests`, {
      headers: { cookie: developerCookie },
    });
    assert.equal(developerInbox.status, 200);
    const developerRequests = (await developerInbox.json()).requests;
    assert.equal(developerRequests.length, 1);
    assert.equal(developerRequests[0].prompt, submittedRequest.prompt);
    assert.equal(developerRequests[0].clientName, "Client One");

    const otherDeveloperInbox = await fetch(`${base}/api/client-requests`, {
      headers: { cookie: otherDeveloperCookie },
    });
    assert.deepEqual((await otherDeveloperInbox.json()).requests, []);

    const unconnectedSubmission = await fetch(
      `${base}/api/client-requests`,
      {
        method: "POST",
        headers: {
          cookie: unconnectedClientCookie,
          "content-type": "application/json",
        },
        body: JSON.stringify({ prompt: "A request without a developer." }),
      },
    );
    assert.equal(unconnectedSubmission.status, 409);

    const unauthorizedReply = await fetch(
      `${base}/api/client-requests/${submittedRequest.id}/reply`,
      {
        method: "PATCH",
        headers: {
          cookie: otherDeveloperCookie,
          "content-type": "application/json",
        },
        body: JSON.stringify({ reply: "This should not be allowed." }),
      },
    );
    assert.equal(unauthorizedReply.status, 404);

    const reply = await fetch(
      `${base}/api/client-requests/${submittedRequest.id}/reply`,
      {
        method: "PATCH",
        headers: {
          cookie: developerCookie,
          "content-type": "application/json",
        },
        body: JSON.stringify({ reply: "I can deliver this by next month." }),
      },
    );
    assert.equal(reply.status, 200);
    assert.equal((await reply.json()).request.status, "responded");

    const clientInbox = await fetch(`${base}/api/client-requests`, {
      headers: { cookie: clientCookie },
    });
    const clientRequests = (await clientInbox.json()).requests;
    assert.equal(clientRequests.length, 1);
    assert.equal(clientRequests[0].developerReply, "I can deliver this by next month.");
    assert.equal(clientRequests[0].status, "responded");
  } finally {
    if (child.exitCode === null && child.signalCode === null) {
      child.kill();
      await new Promise((resolve) => child.once("exit", resolve));
    }
    await phoneApi.close();
  }
});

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

async function waitForApi(child, url) {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    if (child.exitCode !== null)
      throw new Error(
        "Connection API test server exited before becoming ready.",
      );
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
  throw new Error("Connection API test server did not become ready.");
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

async function connect(base, cookie, mobileNumber) {
  return fetch(`${base}/api/connections`, {
    method: "POST",
    headers: {
      cookie,
      "content-type": "application/json",
    },
    body: JSON.stringify({ mobileNumber }),
  });
}

test("developer connections reject busy developers and release prior assignments", async () => {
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
    },
  });

  try {
    const base = `http://127.0.0.1:${port}`;
    await waitForApi(child, `${base}/health`);
    const clientOneCookie = await register(base, {
      email: "client.one@test.dev",
      name: "Client One",
      role: "client",
      mobileNumber: "9876543212",
    });
    const clientTwoCookie = await register(base, {
      email: "client.two@test.dev",
      name: "Client Two",
      role: "client",
      mobileNumber: "9876543213",
    });
    const developerCookie = await register(base, {
      email: "dev.one@test.dev",
      name: "Developer One",
      role: "developer",
      mobileNumber: "9876543210",
    });
    await register(base, {
      email: "dev.two@test.dev",
      name: "Developer Two",
      role: "developer",
      mobileNumber: "9876543211",
    });
    await register(base, {
      email: "dev.three@test.dev",
      name: "Developer Three",
      role: "developer",
      mobileNumber: "9876543214",
    });

    const crossOriginAttempt = await fetch(`${base}/api/connections`, {
      method: "POST",
      headers: {
        cookie: clientOneCookie,
        origin: "https://attacker.example",
        "content-type": "application/json",
      },
      body: JSON.stringify({ mobileNumber: "9876543210" }),
    });
    assert.equal(crossOriginAttempt.status, 403);

    const simultaneousConnections = await Promise.all([
      connect(base, clientOneCookie, "+91 9876543210"),
      connect(base, clientTwoCookie, "9876543210"),
    ]);
    assert.deepEqual(
      simultaneousConnections.map((response) => response.status).sort(),
      [200, 409],
    );
    const busyResponse = simultaneousConnections.find(
      (response) => response.status === 409,
    );
    assert.match(
      (await busyResponse.json()).error,
      /busy with another client/i,
    );

    const developerConnection = await fetch(`${base}/api/connections/current`, {
      headers: { cookie: developerCookie },
    });
    assert.equal(developerConnection.status, 200);
    const assignedClient = (await developerConnection.json()).connection.client;
    assert.ok(["Client One", "Client Two"].includes(assignedClient.name));

    const assignedCookie =
      assignedClient.name === "Client One" ? clientOneCookie : clientTwoCookie;
    const unassignedCookie =
      assignedClient.name === "Client One" ? clientTwoCookie : clientOneCookie;
    const changeResponse = await connect(base, assignedCookie, "9876543211");
    assert.equal(changeResponse.status, 200);

    const newlyAvailableResponse = await connect(
      base,
      unassignedCookie,
      "9876543210",
    );
    assert.equal(newlyAvailableResponse.status, 200);
    assert.equal(
      (await newlyAvailableResponse.json()).connection.developer.name,
      "Developer One",
    );

    const demoLogin = await fetch(`${base}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: "client@scopeseed.com",
        password: "DemoPass123!",
        role: "client",
      }),
    });
    assert.equal(demoLogin.status, 200);
    const demoCookie = demoLogin.headers.get("set-cookie")?.split(";")[0] ?? "";
    const demoConnection = await connect(base, demoCookie, "9876543214");
    assert.equal(demoConnection.status, 200);
    assert.equal((await demoConnection.json()).demoAccount, true);

    const regularClientCompletion = await fetch(
      `${base}/api/connections/demo-request-complete`,
      {
        method: "POST",
        headers: { cookie: clientOneCookie },
      },
    );
    assert.equal(regularClientCompletion.status, 403);

    const completedDemoRequest = await fetch(
      `${base}/api/connections/demo-request-complete`,
      {
        method: "POST",
        headers: { cookie: demoCookie },
      },
    );
    assert.equal(completedDemoRequest.status, 200);

    const connectionAfterCompletion = await fetch(
      `${base}/api/connections/current`,
      { headers: { cookie: demoCookie } },
    );
    const disconnectedDemo = await connectionAfterCompletion.json();
    assert.equal(disconnectedDemo.demoAccount, true);
    assert.equal(disconnectedDemo.connection.developer, null);

    const reconnectResponse = await connect(base, demoCookie, "9876543214");
    assert.equal(reconnectResponse.status, 200);
  } finally {
    if (child.exitCode === null && child.signalCode === null) {
      child.kill();
      await new Promise((resolve) => child.once("exit", resolve));
    }
    await phoneApi.close();
  }
});

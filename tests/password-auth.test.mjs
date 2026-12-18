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
      throw new Error("Password API test server exited before becoming ready.");
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
  throw new Error("Password API test server did not become ready.");
}

test("password registration and login create secure cookie sessions", async () => {
  const port = await availablePort();
  const child = spawn(process.execPath, ["server/index.mjs"], {
    cwd: root,
    stdio: "ignore",
    env: { ...process.env, HOST: "127.0.0.1", PORT: String(port) },
  });

  try {
    const base = `http://127.0.0.1:${port}`;
    await waitForApi(child, `${base}/health`);

    const registerResponse = await fetch(`${base}/api/auth/register`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: "Test@Example.com",
        password: "correct-horse-battery",
        name: "Test User",
        role: "client",
      }),
    });
    assert.equal(registerResponse.status, 200);
    const registeredUser = (await registerResponse.json()).user;
    assert.equal(registeredUser.role, "client");
    assert.equal(registeredUser.name, "Test User");
    assert.match(
      registeredUser.id,
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );

    const secondUserResponse = await fetch(`${base}/api/auth/register`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: "second@example.com",
        password: "another-correct-password",
        name: "Second User",
        role: "freelancer",
      }),
    });
    assert.equal(secondUserResponse.status, 200);
    const secondUser = (await secondUserResponse.json()).user;
    assert.notEqual(secondUser.id, registeredUser.id);
    const cookie = registerResponse.headers.get("set-cookie")?.split(";")[0];
    assert.match(cookie ?? "", /^scopeseed_session=/);

    const sessionResponse = await fetch(`${base}/api/auth/session`, {
      headers: { cookie },
    });
    assert.equal(sessionResponse.status, 200);
    assert.equal((await sessionResponse.json()).user.name, "Test User");

    const badLogin = await fetch(`${base}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: "test@example.com",
        password: "wrong-password",
      }),
    });
    assert.equal(badLogin.status, 401);

    const demoLogin = await fetch(`${base}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: "demo@scopeseed.com",
        password: "DemoPass123!",
      }),
    });
    assert.equal(demoLogin.status, 200);

    const loginResponse = await fetch(`${base}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: "test@example.com",
        password: "correct-horse-battery",
      }),
    });
    assert.equal(loginResponse.status, 200);
    const loggedInUser = (await loginResponse.json()).user;
    assert.equal(loggedInUser.id, registeredUser.id);
    assert.equal(loggedInUser.name, "Test User");

    const loginCookie = loginResponse.headers.get("set-cookie")?.split(";")[0];
    const logoutResponse = await fetch(`${base}/api/auth/logout`, {
      method: "POST",
      headers: { cookie: loginCookie ?? "" },
    });
    assert.equal(logoutResponse.status, 200);
    const loggedOutSession = await fetch(`${base}/api/auth/session`, {
      headers: { cookie: loginCookie ?? "" },
    });
    assert.equal(loggedOutSession.status, 401);
  } finally {
    if (child.exitCode === null && child.signalCode === null) {
      child.kill();
      await new Promise((resolve) => child.once("exit", resolve));
    }
  }
});

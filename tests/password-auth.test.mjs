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
  const phoneApi = await startPhoneNumberApiMock();
  const child = spawn(process.execPath, ["server/index.mjs"], {
    cwd: root,
    stdio: "ignore",
    env: {
      ...process.env,
      HOST: "127.0.0.1",
      PORT: String(port),
      PYTHON_SOURCE_API_URL: phoneApi.url,
    },
  });

  try {
    const base = `http://127.0.0.1:${port}`;
    await waitForApi(child, `${base}/health`);

    for (const email of [
      "missing-domain@",
      "missing-tld@example",
      "empty-label@example..com",
      "with-hyphen@example-domain.com",
      "with+plus@example.com",
      "user1234567890@example.com",
    ]) {
      const invalidEmailResponse = await fetch(`${base}/api/auth/register`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email,
          password: "CorrectHorse1!",
          name: "Test User",
          role: "client",
        }),
      });
      assert.equal(invalidEmailResponse.status, 400, `${email} should be rejected`);
    }

    for (const [email, password] of [
      ["one@x.dev", "a"],
      ["max@x.dev", "a".repeat(25)],
    ]) {
      const validPasswordResponse = await fetch(
        `${base}/api/auth/register`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            email,
            password,
            name: "Test User",
            role: "client",
            mobileNumber: "9876543214",
          }),
        },
      );
      assert.equal(validPasswordResponse.status, 200);
    }

    for (const password of ["", "bad-password", "a".repeat(26)]) {
      const invalidPasswordResponse = await fetch(
        `${base}/api/auth/register`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            email: "badpass@test.dev",
            password,
            name: "Test User",
            role: "client",
          }),
        },
      );
      assert.equal(
        invalidPasswordResponse.status,
        400,
        `${password} should be rejected`,
      );
    }

    const invalidMobileResponse = await fetch(`${base}/api/auth/register`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: "invalid-mobile@example.com",
        password: "CorrectHorse1!",
        name: "Test User",
        role: "freelancer",
        mobileNumber: "12345",
      }),
    });
    assert.equal(invalidMobileResponse.status, 400);

    const missingMobileResponse = await fetch(`${base}/api/auth/register`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: "nomobile@test.dev",
        password: "CorrectHorse1!",
        name: "Test User",
        role: "client",
      }),
    });
    assert.equal(missingMobileResponse.status, 400);

    const registerResponse = await fetch(`${base}/api/auth/register`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: "Test@Example.com",
        password: "CorrectHorse1!",
        name: "Test User",
        role: "client",
        mobileNumber: "9876543212",
      }),
    });
    assert.equal(registerResponse.status, 200);
    const registeredUser = (await registerResponse.json()).user;
    assert.equal(registeredUser.role, "client");
    assert.equal(registeredUser.name, "Test User");
    assert.equal(registeredUser.phoneNumber, "+919876543212");
    assert.match(
      registeredUser.id,
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );

    const secondUserResponse = await fetch(`${base}/api/auth/register`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: "second@example.com",
        password: "AnotherPass2@",
        name: "Second User",
        role: "freelancer",
        mobileNumber: "9876543210",
      }),
    });
    assert.equal(secondUserResponse.status, 200);
    const secondUser = (await secondUserResponse.json()).user;
    assert.notEqual(secondUser.id, registeredUser.id);
    const secondUserCookie = secondUserResponse.headers
      .get("set-cookie")
      ?.split(";")[0];
    assert.match(secondUserCookie ?? "", /^scopeseed_session=/);
    const developerSessionResponse = await fetch(`${base}/api/auth/session`, {
      headers: { cookie: secondUserCookie },
    });
    assert.equal(developerSessionResponse.status, 200);
    assert.equal(
      (await developerSessionResponse.json()).user.phoneNumber,
      "+919876543210",
    );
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

    const wrongRoleLogin = await fetch(`${base}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: "test@example.com",
        password: "CorrectHorse1!",
        role: "freelancer",
      }),
    });
    assert.equal(wrongRoleLogin.status, 403);
    assert.match(
      (await wrongRoleLogin.json()).error,
      /registered as Client\. Select Client/,
    );
    assert.equal(wrongRoleLogin.headers.get("set-cookie"), null);

    const demoLogin = await fetch(`${base}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: "demo@scopeseed.com",
        password: "DemoPass123!",
        role: "freelancer",
      }),
    });
    assert.equal(demoLogin.status, 200);
    assert.equal((await demoLogin.json()).user.role, "freelancer");

    const clientDemoLogin = await fetch(`${base}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: "client@scopeseed.com",
        password: "DemoPass123!",
        role: "client",
      }),
    });
    assert.equal(clientDemoLogin.status, 200);
    assert.equal((await clientDemoLogin.json()).user.role, "client");

    const loginResponse = await fetch(`${base}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: "test@example.com",
        password: "CorrectHorse1!",
        role: "client",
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
    await phoneApi.close();
  }
});

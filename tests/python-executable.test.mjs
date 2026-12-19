import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { resolvePythonExecutable } from "../server/python-executable.mjs";

test("the configured Python executable takes precedence", () => {
  assert.equal(
    resolvePythonExecutable("unused", {
      pythonExecutable: "custom-python",
    }),
    "custom-python",
  );
});

test("the local virtual environment is preferred over system Python", async () => {
  const root = await mkdtemp(join(tmpdir(), "scopeseed-python-"));
  const executablePath =
    process.platform === "win32"
      ? join(root, ".venv", "Scripts", "python.exe")
      : join(root, ".venv", "bin", "python");

  try {
    await mkdir(
      join(root, ".venv", process.platform === "win32" ? "Scripts" : "bin"),
      {
        recursive: true,
      },
    );
    await writeFile(executablePath, "");
    assert.equal(
      resolvePythonExecutable(root, { pythonExecutable: "" }),
      executablePath,
    );
    assert.equal(
      resolvePythonExecutable("missing-venv", {
        pythonExecutable: "",
        platform: process.platform,
      }),
      process.platform === "win32" ? "python" : "python3",
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("a missing absolute Python override falls back to the local virtual environment", async () => {
  const root = await mkdtemp(join(tmpdir(), "scopeseed-python-"));
  const executablePath =
    process.platform === "win32"
      ? join(root, ".venv", "Scripts", "python.exe")
      : join(root, ".venv", "bin", "python");

  try {
    await mkdir(
      join(root, ".venv", process.platform === "win32" ? "Scripts" : "bin"),
      {
        recursive: true,
      },
    );
    await writeFile(executablePath, "");
    assert.equal(
      resolvePythonExecutable(root, {
        pythonExecutable:
          process.platform === "win32"
            ? "C:\\Python313\\python.exe"
            : "/missing/python",
      }),
      executablePath,
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

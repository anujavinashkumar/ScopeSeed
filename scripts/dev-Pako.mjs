import { existsSync } from "node:fs";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const localPython = fileURLToPath(
  new URL(
    process.platform === "win32"
      ? "../.venv/Scripts/python.exe"
      : "../.venv/bin/python",
    import.meta.url,
  ),
);
const pythonExecutable =
  process.env.PYTHON_EXECUTABLE ||
  (existsSync(localPython) ? localPython : "python");
const children = [
  spawn(
    pythonExecutable,
    ["-m", "uvicorn", "server.source_api:app", "--host", "127.0.0.1", "--port", "8000"],
    { cwd: root, stdio: "inherit", env: { ...process.env } },
  ),
  spawn(process.execPath, ["--env-file-if-exists=.env", "server/index.mjs"], {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, PYTHON_SOURCE_API_URL: "http://127.0.0.1:8000" },
  }),
  spawn(
    process.execPath,
    [
      "node_modules/vite/bin/vite.js",
      "--host",
      "127.0.0.1",
      ...process.argv.slice(2),
    ],
    { cwd: root, stdio: "inherit" },
  ),
];

let stopping = false;

function stop(exitCode) {
  if (stopping) return;
  stopping = true;
  process.exitCode = exitCode;
  for (const child of children) {
    if (child.exitCode === null && child.signalCode === null) child.kill();
  }
}

for (const child of children) {
  child.on("error", (error) => {
    console.error("Could not start the development process.", error);
    stop(1);
  });
  child.on("exit", (code) => {
    if (!stopping) stop(code ?? 1);
  });
}

process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));

import { existsSync } from "node:fs";
import { join } from "node:path";

export function resolvePythonExecutable(
  root,
  {
    pythonExecutable = process.env.PYTHON_EXECUTABLE,
    platform = process.platform,
  } = {},
) {
  if (pythonExecutable) return pythonExecutable;

  const virtualEnvironmentPython = join(
    root,
    ".venv",
    platform === "win32" ? "Scripts" : "bin",
    platform === "win32" ? "python.exe" : "python",
  );
  if (existsSync(virtualEnvironmentPython)) return virtualEnvironmentPython;

  return platform === "win32" ? "python" : "python3";
}

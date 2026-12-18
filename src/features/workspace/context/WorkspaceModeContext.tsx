import { clearSampleWorkspace } from "../utils/clientWorkspace";
import { createContext, useContext, useState, type ReactNode } from "react";
import { onboardingRole } from "../../../shared/utils/auth";
import type { WorkingIdentity } from "../../../shared/types/preferences";

type Mode = { kind: "demo" | "preview"; role: WorkingIdentity } | null;
const key = "scopeseed-workspace-mode";
function readMode(): Mode {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) ?? "null");
    if (
      saved?.kind === "demo" ||
      (import.meta.env.DEV && saved?.kind === "preview")
    )
      return { kind: saved.kind, role: onboardingRole(saved.role) };
  } catch {
    /* Optional tab state. */
  }
  return null;
}
const ModeContext = createContext<{
  mode: Mode;
  setMode: (mode: Mode) => void;
} | null>(null);
export function WorkspaceModeProvider({ children }: { children: ReactNode }) {
  const [mode, update] = useState<Mode>(readMode);
  const setMode = (next: Mode) => {
    if (next?.kind === "preview" && !import.meta.env.DEV) return;
    if (!next) clearSampleWorkspace();
    update(next);
    try {
      if (next) sessionStorage.setItem(key, JSON.stringify(next));
      else sessionStorage.removeItem(key);
    } catch {
      /* Memory-only fallback. */
    }
  };
  return (
    <ModeContext.Provider value={{ mode, setMode }}>
      {children}
    </ModeContext.Provider>
  );
}
// eslint-disable-next-line react-refresh/only-export-components
export function useWorkspaceMode() {
  const context = useContext(ModeContext);
  if (!context) throw new Error("WorkspaceModeProvider is required");
  return context;
}

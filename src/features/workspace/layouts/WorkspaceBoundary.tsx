import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ProjectProvider } from "../../../shared/context/ProjectContext";
import { PreferencesProvider } from "../../../shared/context/PreferencesContext";
import { onboardingRole } from "../../../shared/utils/auth";
import { projectExamples } from "../../../shared/data/projectExamples";
import { useWorkspaceMode } from "../context/WorkspaceModeContext";
import { clearSampleWorkspace, sampleKeyFor } from "../utils/clientWorkspace";
import { WorkspaceLayout } from "./WorkspaceLayout";
import { DemoClientSeed } from "../components/DemoClientSeed";
import { demoClientExample } from "../data/demoClient";

export function WorkspaceBoundary() {
  const { mode, setMode } = useWorkspaceMode();
  const [revision, setRevision] = useState(0);
  const navigate = useNavigate();
  if (!mode) return <WorkspaceLayout />;
  const clientDemo = mode.role !== "general";
  const sampleStorageKey = `${sampleKeyFor(mode.kind, mode.role)}${clientDemo ? "-ananya-v1" : ""}`;
  return (
    <PreferencesProvider
      key={`${mode.kind}-${mode.role}-${revision}`}
      isolated
      initialRole={mode.role}
      onSampleRoleChange={(role) => {
        setMode({ ...mode, role: onboardingRole(role) });
        navigate("/workspace");
      }}
    >
      <ProjectProvider
        initialExample={clientDemo ? demoClientExample : projectExamples[0]}
        sampleStorageKey={sampleStorageKey}
      >
        {clientDemo && <DemoClientSeed storageKey={sampleStorageKey} />}
        <WorkspaceLayout
          banner={
            <div
              className="workspace-mode-banner"
              role="region"
              aria-label="Sample workspace controls"
            >
              <strong>
                {mode.kind === "demo"
                  ? "Demo Mode · sample data only"
                  : "Development preview: sample data only"}
              </strong>
              <span>
                Edits are separate from your real project. No analysis API
                calls.
              </span>
              <button
                type="button"
                onClick={() => {
                  if (
                    window.confirm(
                      "Reset this sample project? Your real project and other demo group will not change.",
                    )
                  ) {
                    clearSampleWorkspace(sampleStorageKey);
                    setRevision((value) => value + 1);
                    navigate("/workspace");
                  }
                }}
              >
                Reset {mode.kind === "demo" ? "Demo" : "Preview"}
              </button>
              <Link
                to={
                  mode.kind === "demo"
                    ? `/login?role=${mode.role}#demo-access`
                    : "/preview"
                }
                onClick={() => {
                  clearSampleWorkspace(sampleStorageKey);
                  setMode(null);
                }}
              >
                Exit {mode.kind === "demo" ? "Demo" : "Preview"}
              </Link>
              {mode.kind === "demo" && (
                <Link
                  to={`/register?role=${mode.role}`}
                  onClick={() => {
                    clearSampleWorkspace(sampleStorageKey);
                    setMode(null);
                  }}
                >
                  Create Account
                </Link>
              )}
            </div>
          }
        />
      </ProjectProvider>
    </PreferencesProvider>
  );
}

import { useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { useWorkspaceMode } from "../../workspace/context/WorkspaceModeContext";
import { RoleSelection } from "./RoleSelection";
import { presentationRole, type PresentationRole } from "../../workspace/config/presentationRoles";
import "../styles/demo-access.css";

export function DemoAccess() {
  const [params] = useSearchParams();
  const [role, setRole] = useState<PresentationRole>(() => {
    if (params.has("role")) return presentationRole(params.get("role"));
    try { return presentationRole(sessionStorage.getItem("scopeseed-presentation-role")); }
    catch { return "freelancer"; }
  });
  function selectRole(next: PresentationRole) {
    setRole(next);
    try { sessionStorage.setItem("scopeseed-presentation-role", next); } catch { /* Selection remains usable without storage. */ }
  }
  const { setMode } = useWorkspaceMode();
  const navigate = useNavigate();
  return (
    <section
      id="demo-access"
      className="demo-access"
      aria-labelledby="demo-access-title"
      tabIndex={-1}
    >
      <h2 id="demo-access-title">Explore ScopeSeed first.</h2>
      <p>Try the workspace with sample projects. No registration required.</p>
      <RoleSelection value={role} onChange={selectRole} legend="Choose a demo workspace" />
      <button
        type="button"
        onClick={() => {
          setMode({ kind: "demo", role });
          navigate("/workspace");
        }}
      >
        Continue with Demo Account
        <ArrowRight size={17} aria-hidden="true" />
      </button>
      <small>
        Sample results only. Demo activity does not use your guest analysis
        allowance.
      </small>
    </section>
  );
}

export function DemoEntryRedirect() {
  const [params] = useSearchParams();
  const role = params.get("role");
  return (
    <Navigate
      replace
      to={`/login${role ? `?role=${encodeURIComponent(role)}` : ""}#demo-access`}
    />
  );
}

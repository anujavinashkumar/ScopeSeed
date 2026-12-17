import { useEffect, useRef, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { Auth } from "../pages/Auth";
import { DemoAccess } from "./DemoAccess";
import { presentationRole, type PresentationRole } from "../../workspace/config/presentationRoles";

// Frontend-owned composition: Auth and its password handlers remain untouched.
export function AuthDemoPage({ mode }: { mode: "login" | "register" }) {
  const location = useLocation();
  const [params] = useSearchParams();
  const [selectedRole, setSelectedRole] = useState<PresentationRole>(() => {
    if (params.has("role")) return presentationRole(params.get("role"));
    try { return presentationRole(sessionStorage.getItem("scopeseed-presentation-role")); }
    catch { return "freelancer"; }
  });
  function selectRole(role: PresentationRole) {
    setSelectedRole(role);
    try { sessionStorage.setItem("scopeseed-presentation-role", role); }
    catch { /* Keep the selection usable when browser storage is unavailable. */ }
  }
  useEffect(() => {
    try { sessionStorage.setItem("scopeseed-presentation-role", selectedRole); }
    catch { /* Persistence is optional; this choice never grants permissions. */ }
  }, [selectedRole]);
  const wrapper = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (location.hash === "#demo-access") {
      const section =
        wrapper.current?.querySelector<HTMLElement>("#demo-access");
      section?.scrollIntoView({ block: "center" });
      section?.focus({ preventScroll: true });
    }
  }, [location.hash]);
  return (
    <div className="auth-demo-page" ref={wrapper}>
      <Auth mode={mode} />
      <div className="auth-demo-extension">
        <DemoAccess role={selectedRole} onRoleChange={selectRole} />
      </div>
    </div>
  );
}

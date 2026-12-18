import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { Auth } from "./Auth";
import { DemoAccess } from "../components/DemoAccess";
import {
  presentationRole,
  type PresentationRole,
} from "../../workspace/config/presentationRoles";

// Frontend-owned composition: Auth and its password handlers remain untouched.
export function AuthDemoPage({ mode }: { mode: "login" | "register" }) {
  const location = useLocation();
  const wrapper = useRef<HTMLDivElement>(null);
  const requestedRole = new URLSearchParams(location.search).get("role");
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
      <DemoAccessPanel key={location.search} requestedRole={requestedRole} />
    </div>
  );
}

function DemoAccessPanel({ requestedRole }: { requestedRole: string | null }) {
  const [role, setRole] = useState<PresentationRole>(() =>
    presentationRole(requestedRole),
  );
  return (
    <div className="auth-demo-extension">
      <DemoAccess role={role} onRoleChange={setRole} />
    </div>
  );
}

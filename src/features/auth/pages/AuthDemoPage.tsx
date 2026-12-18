import "../styles/demo-access.css";
import { Auth } from "./Auth";

export function AuthDemoPage({ mode }: { mode: "login" | "register" }) {
  return (
    <div className="auth-demo-page">
      <Auth mode={mode} />
    </div>
  );
}

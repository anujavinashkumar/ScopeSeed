import { Navigate, useSearchParams } from "react-router-dom";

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

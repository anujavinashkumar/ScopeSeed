import { useSyncExternalStore } from "react";
import "../../../shared/styles/analysis-loading.css";

function subscribeToMotionPreference(onChange: () => void) {
  const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
  preference.addEventListener("change", onChange);
  return () => preference.removeEventListener("change", onChange);
}

export function WorkspaceAnalysisLoading() {
  const animationAllowed = useSyncExternalStore(
    subscribeToMotionPreference,
    () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );

  return (
    <div className="analysis-loading-view workspace-analysis-loading">
      {animationAllowed && (
        <video
          src={`${import.meta.env.BASE_URL}images/ScopeSeed.mp4`}
          width={2172}
          height={724}
          autoPlay
          muted
          loop
          playsInline
          aria-hidden="true"
          tabIndex={-1}
        />
      )}
      <p role="status">Analyzing your requirements…</p>
    </div>
  );
}

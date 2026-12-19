import "../styles/analysis-loading.css";

export function AnalysisLoadingAnimation({
  message = "Analyzing your request. Please wait…",
}: {
  message?: string;
}) {
  return (
    <div className="analysis-loading-view">
      <video autoPlay loop muted playsInline aria-hidden="true">
        <source src="/images/ScopeSeed.mp4" type="video/mp4" />
      </video>
      <p role="status">{message}</p>
    </div>
  );
}

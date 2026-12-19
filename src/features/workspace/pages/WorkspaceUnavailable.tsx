import ArrowLeft from "lucide-react/icons/arrow-left";
import Construction from "lucide-react/icons/construction";
import { Link } from "react-router-dom";

export function WorkspaceUnavailable({
  title,
  feature,
}: {
  title: string;
  feature: string;
}) {
  return (
    <section
      className="workspace-unavailable"
      aria-labelledby="unavailable-title"
    >
      <div className="unavailable-icon" aria-hidden="true">
        <Construction size={22} />
      </div>
      <span className="workspace-section-label">Integration boundary</span>
      <h1 id="unavailable-title">{title}</h1>
      <p>
        {feature} is not implemented in this step. No analysis, project data or
        fabricated results are available here.
      </p>
      <div className="workspace-inline-actions">
        <Link className="workspace-secondary-action" to="/workspace">
          <ArrowLeft size={16} aria-hidden="true" />
          Back to Overview
        </Link>
        <Link className="workspace-text-action" to="/examples">
          Explore Examples
        </Link>
      </div>
    </section>
  );
}

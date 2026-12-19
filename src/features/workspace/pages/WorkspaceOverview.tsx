import { Link } from "react-router-dom";
import type { CSSProperties } from "react";
import ArrowRight from "lucide-react/icons/arrow-right";
import Check from "lucide-react/icons/check";
import CircleDashed from "lucide-react/icons/circle-dashed";
import FileText from "lucide-react/icons/file-text";
import FolderPlus from "lucide-react/icons/folder-plus";
import Sparkles from "lucide-react/icons/sparkles";
import { useWorkspacePreferences } from "../../../shared/context/PreferencesContext";
import { useProject } from "../../../shared/context/ProjectContext";
import { useWorkingIdentity } from "../hooks/useWorkingIdentity";
import { FreelancerOverview } from "../components/FreelancerWorkspace";

export function WorkspaceOverview() {
  const { preferences } = useWorkspacePreferences();
  const { config } = useWorkingIdentity();
  const { project } = useProject();
  const welcomeName = preferences.displayName.trim();
  const stageIndex = {
    request: 0,
    requirements: 1,
    brief: 2,
    review: 3,
  };
  const accentStyle = {
    "--workspace-accent": config.accent,
  } as CSSProperties;

  const shortcuts = config.shortcuts;

  if (preferences.role === "freelancer") return <FreelancerOverview />;

  return (
    <div className="workspace-overview" style={accentStyle}>
      <section className="workspace-welcome" aria-labelledby="workspace-title">
        <div>
          <span className="workspace-eyebrow">
            {welcomeName ? `Welcome, ${welcomeName}` : "Welcome to ScopeSeed"}
          </span>
          <h1 id="workspace-title">{config.heading}</h1>
          <p>{config.description}</p>
        </div>
        <Link className="workspace-new-button" to="/workspace/new">
          <FolderPlus size={19} aria-hidden="true" />
          {config.primaryAction}
          <ArrowRight size={17} aria-hidden="true" />
        </Link>
      </section>

      <div className="workspace-guidance">
        <Sparkles size={17} aria-hidden="true" />
        <p>{config.guidance}</p>
      </div>

      <section className="workspace-grid" aria-label="Workspace overview">
        <article className="workspace-panel current-project">
          <div className="workspace-panel-heading">
            <div>
              <span className="workspace-section-label">Current project</span>
              <h2>{project ? project.title : "No active project."}</h2>
            </div>
            {project ? (
              <span className="project-review-status">
                {project.reviewStatus}
              </span>
            ) : null}
          </div>
          {project ? (
            <>
              <p className="project-state">
                Workflow stage: <strong>{project.workflowStage}</strong>
              </p>
              <dl className="project-counts">
                <div>
                  <dt>Confirmed</dt>
                  <dd>{project.confirmedCount}</dd>
                </div>
                <div>
                  <dt>Unclear</dt>
                  <dd>{project.unclearCount}</dd>
                </div>
                <div>
                  <dt>Missing</dt>
                  <dd>{project.missingCount}</dd>
                </div>
              </dl>
              <Link className="workspace-text-action" to="/workspace/analyze">
                Continue Project
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </>
          ) : (
            <>
              <p>{config.emptyState}</p>
              <div className="workspace-inline-actions">
                <Link
                  className="workspace-secondary-action"
                  to="/workspace/new"
                >
                  Start a project
                </Link>
                <Link className="workspace-text-action" to="/examples">
                  Try an Example
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </div>
            </>
          )}
        </article>

        <article className="workspace-panel workflow-panel">
          <span className="workspace-section-label">Project workflow</span>
          <h2>From message to shared direction</h2>
          <ol className="project-workflow">
            {[
              ["Request", "Paste", "/workspace/analyze"],
              ["Requirements", "Review", "/workspace/requirements"],
              ["Brief", "Create", "/workspace/brief"],
              ["Review", "Copy", "/workspace/review"],
            ].map(([label, action, href], index) => (
              <li
                key={label}
                className={
                  project && index === stageIndex[project.workflowStage]
                    ? "workflow-active"
                    : "workflow-available"
                }
              >
                <Link to={href}>
                  <span className="workflow-icon" aria-hidden="true">
                    {project ? <Check size={15} /> : <CircleDashed size={15} />}
                  </span>
                  <span>
                    <strong>{label}</strong>
                    <small>{action}</small>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </article>

        <article className="workspace-panel recommended-panel">
          <span className="workspace-section-label">Recommended actions</span>
          <h2>Next useful step</h2>
          <div className="workspace-shortcuts">
            {shortcuts.map((shortcut) => (
              <Link key={shortcut.label} to={shortcut.href}>
                <span>{shortcut.label}</span>
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            ))}
          </div>
        </article>

        <article className="workspace-panel example-panel">
          <div className="example-icon" aria-hidden="true">
            <FileText size={21} />
          </div>
          <div>
            <span className="workspace-section-label">Example request</span>
            <h2>See how a brief starts to take shape.</h2>
            <p>Explore predefined requests and sample outputs.</p>
          </div>
          <Link className="workspace-text-action" to="/examples">
            Try an Example
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </article>
      </section>
    </div>
  );
}

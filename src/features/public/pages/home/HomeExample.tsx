import { useState } from "react";
import { projectExamples } from "../../../../shared/data/projectExamples";
import { StatusLabel } from "../../../../shared/components/shared";
import { SourceQuote } from "../../components/ExampleExplorer";
import { HomeReveal } from "./HomeReveal";

export function HomeExample() {
  const project = projectExamples[0];
  const [selected, setSelected] = useState(project.findings[0]);
  return (
    <div className="home-example">
      <HomeReveal direction="left">
        <article className="home-source">
          <span className="eyebrow">Original request</span>
          <blockquote>
            <SourceQuote request={project.request} finding={selected} />
          </blockquote>
          <p className="home-evidence" aria-live="polite">
            {selected.quote ? (
              <>
                Exact evidence: <strong>“{selected.quote}”</strong>
              </>
            ) : (
              "Not specified in the original request."
            )}
          </p>
          <p className="small-note">
            Predefined example. Selecting a finding does not run AI analysis.
          </p>
        </article>
      </HomeReveal>
      <HomeReveal direction="right" delay={80}>
        <div
          className="home-findings"
          role="group"
          aria-label="Select a sample requirement"
        >
          {(["confirmed", "unclear", "missing"] as const).map((status) => (
            <div key={status}>
              <h3>
                <StatusLabel status={status} />
              </h3>
              <div className="home-finding-options">
                {project.findings
                  .filter((item) => item.status === status)
                  .map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={selected.id === item.id}
                      aria-controls="home-finding-detail"
                      onClick={() => setSelected(item)}
                    >
                      {item.title}
                    </button>
                  ))}
              </div>
            </div>
          ))}
        </div>
        <div
          className="home-finding-detail"
          id="home-finding-detail"
          aria-live="polite"
          aria-atomic="true"
        >
          <h3>{selected.title}</h3>
          <p>{selected.explanation}</p>
          <p>
            <strong>
              {selected.exclusion ? "Keep out of scope: " : "Next step: "}
            </strong>
            {selected.question}
          </p>
        </div>
      </HomeReveal>
    </div>
  );
}

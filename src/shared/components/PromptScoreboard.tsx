import type { PromptScore } from "../utils/promptReport";
import "./promptScoreboard.css";

export function PromptScoreboard({ score }: { score: PromptScore }) {
  const average = Math.round(
    (score.clarity + score.completeness + score.specificity) / 3,
  );

  return (
    <section className="prompt-scoreboard" aria-label="Prompt quality scoreboard">
      <div className="prompt-scoreboard-heading">
        <div>
          <h3>Prompt quality score</h3>
          <span className="prompt-scoreboard-caption">Overall score</span>
        </div>
        <strong aria-label={`Overall prompt quality score: ${average} out of 100`}>
          {average}
          <span>/100</span>
        </strong>
      </div>
      <progress
        aria-label="Overall prompt quality score"
        max={100}
        value={average}
      />
      <p>{score.feedback}</p>
    </section>
  );
}

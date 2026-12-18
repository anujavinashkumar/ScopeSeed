import { FileText, ScanSearch, MessagesSquare, ListChecks } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Actions, Heading, Tabs } from "../../../../shared/components/shared";
import { RequestTransformation } from "../../components/HomeDemos";
import { audiences as originalAudiences } from "../../../../shared/data/homepageExamples";
import { routes } from "../../../../app/routes";
import { HomeExample } from "./HomeExample";
import { HomeReveal } from "./HomeReveal";
import "./home.css";

const audiences = originalAudiences
  .filter((item) => item.name !== "Agency" && item.name !== "Developer")
  .map((item) =>
    item.name === "Freelancer"
      ? { ...item, name: "Freelancer / Developer" }
      : item,
  )
  .concat([
    {
      name: "Individual",
      title: "Make your own idea clearer.",
      description:
        "Review requirements, answer open questions and create your personal brief and checklist.",
      concerns: ["What do I need?", "What is unclear?", "What comes next?"],
      short: "A focused brief for your own project.",
      accent: "client",
    },
  ]);

const steps = [
  {
    icon: FileText,
    title: "Describe",
    text: "Start with an idea, a client message or a document. Incomplete is welcome.",
  },
  {
    icon: ScanSearch,
    title: "Analyze",
    text: "Inspect confirmed, unclear and missing requirements against the source.",
  },
  {
    icon: MessagesSquare,
    title: "Clarify",
    text: "Answer the open questions and agree on the decisions that matter.",
  },
  {
    icon: ListChecks,
    title: "Review",
    text: "Refine your brief and checklist. Review with a person before using them.",
  },
];

export function Home() {
  const [role, setRole] = useState(0);
  const audience = audiences[role];
  return (
    <div className="home-page">
      <section
        className="home-hero"
        id="home"
        tabIndex={-1}
        aria-labelledby="hero-title"
      >
        <div className="container home-hero-grid">
          <div className="home-hero-copy">
            <span className="eyebrow">AI-powered requirement analysis</span>
            <h1 id="hero-title">
              Clarity before <em>creation.</em>
            </h1>
            <p className="home-description">
              Turn incomplete ideas into clear project briefs, evidence-backed
              requirements and actionable checklists.
            </p>
            <a className="text-link" href="#examples-preview">
              See how a request becomes clearer{" "}
              <span aria-hidden="true">↓</span>
            </a>
            <p className="home-hero-note">
              Your words first. Every assumption open to review.
            </p>
          </div>
          <RequestTransformation
            id="analyze-request"
            title="Analyze your request"
            description="Start with what you know."
            variant="quality"
            sampleNote=""
          />
        </div>
      </section>

      <section
        className="container home-section"
        id="examples-preview"
        tabIndex={-1}
        aria-label="Interactive requirement example"
      >
        <HomeReveal direction="top">
          <Heading
            eyebrow="Try a predefined example"
            title="See what your request is missing."
          >
            Select a finding to see the exact evidence. Missing details stay
            open; conditional features and exclusions stay explicit.
          </Heading>
        </HomeReveal>
        <HomeExample />
      </section>

      <section className="home-workflow" id="how-it-works" tabIndex={-1}>
        <div className="container home-section">
          <HomeReveal>
            <Heading
              eyebrow="How it works"
              title="A clear path from idea to agreement."
            />
          </HomeReveal>
          <ol className="home-steps">
            {steps.map(({ icon: Icon, title, text }, index) => (
              <li key={title}>
                <HomeReveal delay={index * 80}>
                  <span className="home-step-icon">
                    <Icon size={24} aria-hidden="true" />
                  </span>
                  <h3>
                    <span className="home-step-number">0{index + 1}</span>{" "}
                    {title}
                  </h3>
                  <p>{text}</p>
                </HomeReveal>
              </li>
            ))}
          </ol>
          <Link className="text-link" to={routes.how.href}>
            Explore the full workflow
          </Link>
        </div>
      </section>

      <section
        className="container home-section home-roles"
        id="outputs"
        tabIndex={-1}
      >
        <HomeReveal direction="left">
          <Heading
            eyebrow="Three ways to work"
            title="A brief you can make your own."
          >
            Shared clarity for client projects. A focused starting point for
            your own ideas.
          </Heading>
        </HomeReveal>
        <HomeReveal direction="right" delay={80}>
          <Tabs
            id="home-role-experiences"
            labels={audiences.map((item) => item.name)}
            selected={role}
            onSelect={setRole}
          >
            <div className="home-role-story">
              <h3>{audience.title}</h3>
              <p>{audience.description}</p>
              <ul>
                {audience.concerns.map((concern) => (
                  <li key={concern}>{concern}</li>
                ))}
              </ul>
            </div>
          </Tabs>
          <div className="actions home-role-actions">
            <Link className="button primary" to={routes.login.href}>
              Start a real project
            </Link>
            <Actions />
          </div>
        </HomeReveal>
      </section>

      <section
        className="container home-section home-faq"
        id="help"
        tabIndex={-1}
      >
        <HomeReveal direction="top">
          <Heading eyebrow="A few useful answers" title="Before you begin." />
        </HomeReveal>
        <HomeReveal delay={80}>
          <div className="faq-list">
            <details>
              <summary>Can I start with an incomplete idea?</summary>
              <p>
                Yes. Describe what you know or upload a supported PDF or DOCX.
                Review what is unclear or missing before committing to scope.
              </p>
            </details>
            <details>
              <summary>Does the example analyze my request?</summary>
              <p>
                No. It uses predefined content. The Analyze Request button
                submits your own text for analysis; the existing guest allowance
                applies.
              </p>
            </details>
            <details id="privacy">
              <summary>How is my request used?</summary>
              <p>
                Submitting a request sends its text and clarification answers to
                Gemini for analysis. Review results before using them.{" "}
                <Link to={routes.privacy.href}>Read the privacy guidance.</Link>
              </p>
            </details>
            <details id="download">
              <summary>Can I use ScopeSeed on my phone?</summary>
              <p>
                Use ScopeSeed in your browser. Installation availability depends
                on your browser and hosting environment.{" "}
                <Link to={routes.download.href}>
                  View installation guidance.
                </Link>
              </p>
            </details>
          </div>
          <Link className="text-link" to={routes.help.href}>
            More help and answers
          </Link>
        </HomeReveal>
      </section>
    </div>
  );
}

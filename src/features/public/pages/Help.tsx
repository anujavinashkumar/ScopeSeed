import { useState } from "react";
import { Link } from "react-router-dom";
import { Search, ShieldCheck, CircleHelp } from "lucide-react";
import { helpTopics, searchHelp, type HelpTopic } from "../data/helpContent";
import { routes } from "../../../app/routes";
import "../styles/help.css";

export function Help() {
  const [query, setQuery] = useState("");
  const [topic, setTopic] = useState<HelpTopic | "All topics">("All topics");
  const [openArticles, setOpenArticles] = useState<string[]>([]);
  const results = searchHelp(query, topic);
  function clearSearch() {
    setQuery("");
    setTopic("All topics");
  }
  return (
    <div className="help-page">
      <section className="container page-intro help-intro">
        <span className="eyebrow">A little guidance goes a long way</span>
        <h1>
          How can we <br />
          <em>help you?</em>
        </h1>
        <p>
          Clear answers about requirements, examples and what ScopeSeed can do
          today.
        </p>
        <div className="help-search">
          <Search size={22} aria-hidden="true" />
          <label className="sr-only" htmlFor="faq-search">
            Search help articles
          </label>
          <input
            id="faq-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Try ‘payment’, ‘privacy’ or ‘appearance’"
            aria-describedby="search-guidance"
          />
          {query && <button onClick={() => setQuery("")}>Clear search</button>}
        </div>
        <p id="search-guidance" className="small-note">
          Search questions and answers locally. Enter topic keywords, not client
          information.
        </p>
      </section>
      <div className="container help-browser">
        <aside className="help-topics">
          <h2>Browse topics</h2>
          <div className="topic-buttons" aria-label="Filter help topics">
            {(["All topics", ...helpTopics] as const).map((item) => (
              <button
                key={item}
                aria-pressed={topic === item}
                onClick={() => setTopic(item)}
              >
                {item}
              </button>
            ))}
          </div>
        </aside>
        <section className="help-results" aria-label="Help search results">
          <div className="results-heading">
            <h2>{topic === "All topics" ? "Find your answer." : topic}</h2>
            <p role="status">
              {results.length} {results.length === 1 ? "answer" : "answers"}
              {query.trim() ? " matching your search" : " available"}
            </p>
          </div>
          {results.length > 0 ? (
            helpTopics.map((group) => {
              const articles = results.filter(
                (article) => article.topic === group,
              );
              return (
                articles.length > 0 && (
                  <section className="faq-group" key={group}>
                    <h3>{group}</h3>
                    {articles.map((article) => (
                      <details
                        key={article.id}
                        open={openArticles.includes(article.id)}
                        onToggle={(event) => {
                          const isOpen = event.currentTarget.open;
                          setOpenArticles((previous) =>
                            isOpen
                              ? previous.includes(article.id)
                                ? previous
                                : [...previous, article.id]
                              : previous.filter((id) => id !== article.id),
                          );
                        }}
                      >
                        <summary>{article.question}</summary>
                        <p>{article.answer}</p>
                      </details>
                    ))}
                  </section>
                )
              );
            })
          ) : (
            <div className="help-empty">
              <CircleHelp size={36} aria-hidden="true" />
              <h3>No answers found.</h3>
              <p>
                Try a shorter keyword such as “brief” or “install”, or clear the
                topic filter.
              </p>
              <button className="button secondary" onClick={clearSearch}>
                Show all answers
              </button>
            </div>
          )}
        </section>
      </div>
      <section
        className="container workspace-status"
        id="workspace-status"
        tabIndex={-1}
      >
        <span className="eyebrow">Sign In · availability</span>
        <h2>
          Your project workspace <br />
          <em>is available.</em>
        </h2>
        <p>
          Choose your role, analyze a request, and continue from the report to
          editable briefs, deliverables and clarification questions.
        </p>
        <ol className="planned-journey">
          <li>
            <strong>Personalize your workspace</strong>
            <span>Available</span>
          </li>
          <li>
            <strong>Open your workspace overview</strong>
            <span>Available</span>
          </li>
          <li>
            <strong>Analyze a client request</strong>
            <span>Available when the analysis service is configured</span>
          </li>
        </ol>
        <div className="actions">
          <Link className="button primary" to={routes.examples.href}>
            Explore Examples
          </Link>
          <Link className="button secondary" to={routes.how.href}>
            See How It Works
          </Link>
        </div>
      </section>
      <section className="privacy-summary" id="privacy" tabIndex={-1}>
        <div className="container privacy-inner">
          <div>
            <ShieldCheck size={36} strokeWidth={1.3} aria-hidden="true" />
            <span className="eyebrow">Privacy, in plain language</span>
            <h2>
              Your information. <br />A clear explanation.
            </h2>
          </div>
          <div>
            <p>
              Interactive examples use predefined data. Submitting your own
              request sends its text and clarification answers to Gemini through
              the analysis service.
            </p>
            <dl className="privacy-facts">
              <div>
                <dt>Appearance</dt>
                <dd>Stored in sessionStorage for this browser session.</dd>
              </div>
              <div>
                <dt>Search & selections</dt>
                <dd>
                  Held in page memory. They are not submitted to an API or saved
                  as projects.
                </dd>
              </div>
              <div>
                <dt>Copying</dt>
                <dd>
                  Writes the selected sample request to your clipboard when you
                  choose Copy Sample Request.
                </dd>
              </div>
              <div>
                <dt>Project workspace</dt>
                <dd>
                  Working project edits stay in memory for this tab. Copy your
                  outputs before reloading or closing it.
                </dd>
              </div>
            </dl>
            <p className="small-note">
              This describes application behavior. It is not a claim about
              hosting logs, encryption certifications or external security
              audits.
            </p>
          </div>
        </div>
      </section>
      <section
        className="container page-endnote"
        id="installation"
        tabIndex={-1}
      >
        <span className="eyebrow">Installation help</span>
        <h2>No download needed to explore.</h2>
        <p>
          The public website works in a browser. PWA installation and offline
          functionality are not implemented.
        </p>
        <Link className="text-link" to={routes.download.href}>
          View device and browser guidance
        </Link>
      </section>
    </div>
  );
}

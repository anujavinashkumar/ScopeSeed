export const helpTopics = [
  "Getting started",
  "Understanding requirements",
  "Project outputs",
  "Appearance and accessibility",
  "Installation",
  "Privacy",
  "Product limitations",
] as const;
export type HelpTopic = (typeof helpTopics)[number];
export type HelpArticle = {
  id: string;
  topic: HelpTopic;
  question: string;
  answer: string;
};
export const helpContent: HelpArticle[] = [
  {
    id: "what-is-briefready",
    topic: "Getting started",
    question: "What is ScopeSeed?",
    answer:
      "ScopeSeed helps turn client requests into evidence-based requirements, editable project briefs, deliverables and clarification questions. Review every output before agreeing on scope.",
  },
  {
    id: "analyze-request",
    topic: "Getting started",
    question: "How do I analyze a client request?",
    answer:
      "Use Analyze your request on the homepage or the workspace Request Analyzer. Submit your text, review the report, then choose Continue to Workspace to edit the results. Analysis requires the configured service to be available.",
  },
  {
    id: "account",
    topic: "Getting started",
    question: "Is an account required?",
    answer:
      "You can explore examples, try guest analysis, or open an isolated demo without an account. Choose Sign In for the authentication form and demo access. Your real workspace uses the role verified by your account.",
  },
  {
    id: "confirmed",
    topic: "Understanding requirements",
    question: "What does Confirmed mean?",
    answer:
      "Confirmed means the client explicitly stated the information. A confirmed requirement can still have unresolved details: online payment may be confirmed while the payment provider is missing. Explicit exclusions are also confirmed information, but are not deliverables.",
  },
  {
    id: "unclear",
    topic: "Understanding requirements",
    question: "What does Unclear mean?",
    answer:
      "Unclear means wording is vague, conditional or conflicting. For example, premium does not define a visual standard, and add login if needed leaves the requirement conditional. Ask a specific clarification question.",
  },
  {
    id: "missing",
    topic: "Understanding requirements",
    question: "What does Missing mean?",
    answer:
      "Missing identifies an important decision that was not specified in the request. It has no supporting source quote. The examples show Not specified in the original request instead of inventing evidence.",
  },
  {
    id: "edit-brief",
    topic: "Project outputs",
    question: "Can I edit my project brief?",
    answer:
      "Public previews remain read-only examples. The independent workspace provides editable briefs, deliverables and client questions using the current session state.",
  },
  {
    id: "review",
    topic: "Project outputs",
    question: "Why should I review the generated information?",
    answer:
      "Interpretations can miss context, and unclear requirements need agreement with the client. Check source evidence, confirm decisions and edit the final scope before using any project output. The current previews are predefined; they are not generated from your input.",
  },
  {
    id: "copy",
    topic: "Project outputs",
    question: "What can I copy from the Examples page?",
    answer:
      "Copy Sample Request copies the selected category’s original request. Your browser may block clipboard access; if it does, a selectable text field appears so you can copy manually. It does not start an analysis or save a project.",
  },
  {
    id: "mobile",
    topic: "Appearance and accessibility",
    question: "Can I use ScopeSeed on mobile?",
    answer:
      "Yes, the public pages adapt to mobile screens. Use Menu to navigate, select one finding at a time and use the output tabs. A separate mobile app is not required.",
  },
  {
    id: "appearance",
    topic: "Appearance and accessibility",
    question: "How do I switch appearance?",
    answer:
      "Use the appearance selector in the header to choose Light, Dark or System. System follows your operating system’s preference. The choice stays consistent across pages for this browser session. Switching appearance does not reset your current selections or FAQ search.",
  },
  {
    id: "keyboard",
    topic: "Appearance and accessibility",
    question: "Can I explore the pages with a keyboard?",
    answer:
      "Use Tab to move through controls and Enter or Space to activate buttons. Use Left and Right arrows, Home and End within tab groups. Escape closes the mobile menu and returns focus to its button. Reduced-motion preferences are respected.",
  },
  {
    id: "install",
    topic: "Installation",
    question: "Can I install ScopeSeed?",
    answer:
      "ScopeSeed includes a web manifest and production service worker. Install availability depends on the browser and secure hosting environment. No APK, EXE or app-store download is provided.",
  },
  {
    id: "offline",
    topic: "Installation",
    question: "Does ScopeSeed work offline or sync across devices?",
    answer:
      "The production application shell may be available offline after a successful service worker install. Project documents remain session-memory-only, and cross-device synchronization is not implemented.",
  },
  {
    id: "project-information",
    topic: "Privacy",
    question: "How is my project information handled?",
    answer:
      "Interactive examples use bundled data. Submitting your own request sends its text and clarification answers to Gemini through the analysis service. FAQ searches and example selections are not submitted for analysis.",
  },
  {
    id: "stored-information",
    topic: "Privacy",
    question: "What information is stored by these pages?",
    answer:
      "Project edits are held in memory for the current tab and are lost on reload or close. Appearance uses sessionStorage; workspace preferences use browser storage. Copy your outputs before leaving. Hosting and analysis-provider handling are separate from workspace state.",
  },
  {
    id: "processing",
    topic: "Privacy",
    question: "Where does request analysis happen?",
    answer:
      "Submitted request text and clarification answers are sent through the analysis service to Gemini. This requires a network connection and a configured service. The interactive examples do not call the analysis API.",
  },
  {
    id: "limitations",
    topic: "Product limitations",
    question: "What is available today, and what is still planned?",
    answer:
      "Available: request analysis, source evidence, editable briefs, deliverables, clarification questions, copying and browser-supported installation. Project storage across reloads and cross-device synchronization are not implemented.",
  },
  {
    id: "accuracy",
    topic: "Product limitations",
    question: "Does a structured brief guarantee a correct interpretation?",
    answer:
      "No. A structured brief is a starting point for human review and client discussion. These examples do not demonstrate measured accuracy, and ScopeSeed does not promise error-free interpretations.",
  },
];

export function searchHelp(query: string, topic: HelpTopic | "All topics") {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return helpContent.filter((article) => {
    const text =
      `${article.question} ${article.answer} ${article.topic}`.toLowerCase();
    return (
      (topic === "All topics" || article.topic === topic) &&
      terms.every((term) => text.includes(term))
    );
  });
}

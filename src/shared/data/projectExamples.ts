import type { Status } from "./homepageExamples.ts";

export type Finding = {
  id: string;
  title: string;
  status: Status;
  quote: string | null;
  explanation: string;
  question: string;
  exclusion?: boolean;
  evidenceSource?: string;
  evidence?: import("../utils/promptReport").Evidence[];
};
import type { PromptScore } from "../utils/promptReport";

export type ProjectExample = {
  id: string;
  category: string;
  title: string;
  summary: string;
  request: string;
  findings: Finding[];
  qualityScore?: PromptScore;
};
const finding = (
  id: string,
  title: string,
  status: Status,
  quote: string,
  explanation: string,
  question: string,
): Finding => ({ id, title, status, quote, explanation, question });
const missing = (id: string, title: string, question: string): Finding => ({
  id,
  title,
  status: "missing",
  quote: null,
  explanation: "Not specified in the original request.",
  question,
});

// Editorial examples only. These fixtures do not run or import an analysis engine.
export const projectExamples: ProjectExample[] = [
  {
    id: "website",
    category: "Website development",
    title: "A clothing store, clearly scoped.",
    summary:
      "A clothing website with online payment. Agree on design, delivery and the remaining decisions before building.",
    request:
      "I need a modern clothing website with online payment. Add customer login if necessary. Make it premium and deliver it ASAP. I don't need a blog.",
    findings: [
      finding(
        "clothing",
        "Clothing website",
        "confirmed",
        "clothing website",
        "The client explicitly requests a clothing website.",
        "Include clothing website development in the agreed scope.",
      ),
      finding(
        "payment",
        "Online payment",
        "confirmed",
        "online payment",
        "Online payment is explicitly requested; the provider is a separate decision.",
        "Include online payment functionality in the agreed scope.",
      ),
      {
        ...finding(
          "blog",
          "Blog exclusion",
          "confirmed",
          "I don't need a blog",
          "The client explicitly excludes a blog. An exclusion is not a deliverable.",
          "Keep blog functionality outside the deliverables checklist.",
        ),
        exclusion: true,
      },
      finding(
        "modern",
        "Modern appearance",
        "unclear",
        "modern",
        "Modern describes a preference without defining the visual direction.",
        "Which reference websites show the modern appearance you want?",
      ),
      finding(
        "premium",
        "Premium appearance",
        "unclear",
        "premium",
        "Premium is subjective and does not establish an acceptance criterion.",
        "What specifically should make the design feel premium?",
      ),
      finding(
        "login",
        "Conditional customer login",
        "unclear",
        "Add customer login if necessary",
        "The request makes login conditional without saying when it is necessary.",
        "Are customer accounts required for launch, and what should they allow?",
      ),
      finding(
        "asap",
        "ASAP delivery",
        "unclear",
        "ASAP",
        "Urgency is clear, but an agreed delivery date is not.",
        "Which launch priorities should we agree on alongside the deadline?",
      ),
      missing(
        "deadline",
        "Exact deadline",
        "What is the exact delivery deadline?",
      ),
      missing(
        "provider",
        "Payment provider",
        "Which payment provider and payment methods should the website support?",
      ),
      missing(
        "pages",
        "Required pages",
        "Which pages are required for launch?",
      ),
      missing(
        "content",
        "Content responsibilities",
        "Who will provide product descriptions, images and other content?",
      ),
      missing(
        "acceptance",
        "Acceptance criteria",
        "What must be demonstrated before the completed website is approved?",
      ),
    ],
  },
  {
    id: "mobile",
    category: "Mobile application",
    title: "A delivery app with a defined direction.",
    summary:
      "An Android food delivery app with order tracking. The ordering workflow, payment requirements and launch date need agreement.",
    request:
      "Build a food delivery app for Android with order tracking. Add login if needed and make it fast.",
    findings: [
      finding(
        "android",
        "Android application",
        "confirmed",
        "app for Android",
        "The client explicitly identifies Android as the target platform.",
        "Include an Android application in the agreed scope.",
      ),
      finding(
        "tracking",
        "Order tracking",
        "confirmed",
        "order tracking",
        "Order tracking is explicitly requested. Its detailed behavior still needs discussion.",
        "Include order tracking in the agreed scope.",
      ),
      finding(
        "login",
        "Conditional login",
        "unclear",
        "Add login if needed",
        "Login is conditional, with no rule for deciding whether it is needed.",
        "Is login required, and which actions should require an account?",
      ),
      finding(
        "speed",
        "Performance expectations",
        "unclear",
        "make it fast",
        "Fast does not specify a measurable performance target.",
        "What response times and target devices should define acceptable performance?",
      ),
      missing(
        "ordering",
        "Ordering workflow",
        "What steps should a customer follow to place and manage an order?",
      ),
      missing(
        "payments",
        "Payment requirements",
        "Should customers pay in the app, and which payment methods are required?",
      ),
      missing("deadline", "Exact deadline", "What is the agreed launch date?"),
    ],
  },
  {
    id: "branding",
    category: "Branding and design",
    title: "A cafe identity with shared expectations.",
    summary:
      "A logo and brand guidelines for a cafe. Agree on visual references, file formats and approval expectations before design begins.",
    request:
      "Create a logo and brand guidelines for my cafe. I want something luxurious and unique.",
    findings: [
      finding(
        "logo",
        "Logo",
        "confirmed",
        "a logo",
        "A logo is explicitly requested.",
        "Include a logo in the agreed deliverables.",
      ),
      finding(
        "guidelines",
        "Brand guidelines",
        "confirmed",
        "brand guidelines",
        "The client explicitly requests brand guidelines.",
        "Include brand guidelines in the agreed deliverables.",
      ),
      finding(
        "luxury",
        "Luxurious appearance",
        "unclear",
        "luxurious",
        "Luxurious can mean different visual styles to different people.",
        "Which visual references communicate luxury for your cafe?",
      ),
      finding(
        "unique",
        "Unique appearance",
        "unclear",
        "unique",
        "Unique does not identify a specific design direction or an approval standard.",
        "Which qualities should distinguish the cafe from other brands?",
      ),
      missing(
        "formats",
        "Required file formats",
        "Which file formats and logo variants do you need?",
      ),
      missing(
        "revisions",
        "Revision expectations",
        "How many revision rounds should be included?",
      ),
      missing(
        "approval",
        "Approval criteria",
        "Who approves the work, and what criteria will they use?",
      ),
    ],
  },
  {
    id: "software",
    category: "Business software",
    title: "Inventory software everyone understands.",
    summary:
      "An inventory management system with stock alerts and multiple employee support. Permissions, thresholds and reporting need agreement.",
    request:
      "Build an inventory management system with stock alerts. It should be easy to use and support multiple employees.",
    findings: [
      finding(
        "inventory",
        "Inventory management system",
        "confirmed",
        "inventory management system",
        "The client explicitly asks for an inventory management system.",
        "Include inventory management in the agreed scope.",
      ),
      finding(
        "alerts",
        "Stock alerts",
        "confirmed",
        "stock alerts",
        "Stock alerts are explicitly requested. Trigger thresholds are not specified.",
        "Include stock alerts in the agreed scope.",
      ),
      finding(
        "employees",
        "Multiple employee support",
        "confirmed",
        "support multiple employees",
        "Support for multiple employees is explicitly requested. Their permissions remain undecided.",
        "Include multiple employee support in the agreed scope.",
      ),
      finding(
        "usability",
        "Ease-of-use expectations",
        "unclear",
        "easy to use",
        "Ease of use needs concrete user tasks and acceptance criteria.",
        "Which employee tasks must be simple, and how will usability be reviewed?",
      ),
      missing(
        "permissions",
        "Employee permissions",
        "Which actions can each employee role perform?",
      ),
      missing(
        "thresholds",
        "Stock alert thresholds",
        "Which stock levels should trigger alerts, and who should receive them?",
      ),
      missing(
        "reporting",
        "Reporting requirements",
        "Which inventory reports, if any, are required?",
      ),
    ],
  },
];

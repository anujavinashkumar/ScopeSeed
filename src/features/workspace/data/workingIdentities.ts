import BriefcaseBusiness from "lucide-react/icons/briefcase-business";
import Building2 from "lucide-react/icons/building-2";
import Code2 from "lucide-react/icons/code-xml";
import MessageCircle from "lucide-react/icons/message-circle";
import Compass from "lucide-react/icons/compass";
import type { LucideIcon } from "lucide-react";
import type { WorkingIdentity } from "../../../shared/types/preferences";

export interface WorkingIdentityConfig {
  displayName: string;
  description: string;
  icon: LucideIcon;
  accent: string;
  accentStrong: string;
  greeting: string;
  guidance: string;
  recommendedShortcuts: string[];
  priorities: string[];
}

export const workingIdentityOptions: WorkingIdentityConfig[] = [
  {
    displayName: "Freelancer",
    description: "Define project scope and clarify client expectations.",
    icon: BriefcaseBusiness,
    accent: "#008D91",
    accentStrong: "#073B43",
    greeting: "A clearer client relationship",
    guidance:
      "Your workspace will prioritize project scope, revision expectations and client clarification questions.",
    recommendedShortcuts: ["Scope a project", "Ask about revisions"],
    priorities: [
      "Scope clarity",
      "Revision expectations",
      "Client clarification questions",
      "Project planning",
    ],
  },
  {
    displayName: "Developer",
    description:
      "Understand functional and technical requirements before coding.",
    icon: Code2,
    accent: "#347FA1",
    accentStrong: "#102E43",
    greeting: "A stronger technical starting point",
    guidance:
      "Your workspace will prioritize technical requirements, source evidence and unresolved implementation decisions.",
    recommendedShortcuts: ["Review decisions", "Inspect source evidence"],
    priorities: [
      "Functional requirements",
      "Technical decisions",
      "Source evidence",
      "Implementation constraints",
    ],
  },
  {
    displayName: "Agency",
    description: "Organize deliverables, responsibilities and approvals.",
    icon: Building2,
    accent: "#BF794B",
    accentStrong: "#47352E",
    greeting: "A shared plan for coordinated work",
    guidance:
      "Your workspace will prioritize deliverables, responsibilities and approval criteria.",
    recommendedShortcuts: ["Organize deliverables", "Review approvals"],
    priorities: [
      "Deliverables",
      "Responsibilities",
      "Approval criteria",
      "Project coordination",
    ],
  },
  {
    displayName: "Client",
    description: "Communicate your ideas and expectations clearly.",
    icon: MessageCircle,
    accent: "#548B68",
    accentStrong: "#19382F",
    greeting: "A simpler way to explain your project",
    guidance:
      "Your workspace will prioritize project expectations, simple explanations and guided clarification questions.",
    recommendedShortcuts: ["Explain my project", "Answer key questions"],
    priorities: [
      "Project expectations",
      "Simple explanations",
      "Guided clarification questions",
      "Understandable project briefs",
    ],
  },
];

export const workingIdentityByRole = new Map<
  WorkingIdentity,
  WorkingIdentityConfig
>([
  ["freelancer", workingIdentityOptions[0]],
  ["developer", workingIdentityOptions[1]],
  ["agency", workingIdentityOptions[2]],
  ["client", workingIdentityOptions[3]],
]);

export const generalIdentity: WorkingIdentityConfig = {
  displayName: "General",
  description: "A flexible workspace for any kind of project.",
  icon: Compass,
  accent: "#32B8AE",
  accentStrong: "#124B5C",
  greeting: "Ready for any project",
  guidance:
    "Your workspace will stay neutral until you choose a working identity.",
  recommendedShortcuts: ["Start a project", "Explore examples"],
  priorities: [
    "Original client request",
    "Confirmed requirements",
    "Unclear requirements",
    "Missing decisions",
  ],
};

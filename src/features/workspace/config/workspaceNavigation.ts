import BriefcaseBusiness from "lucide-react/icons/briefcase-business";
import ClipboardCheck from "lucide-react/icons/clipboard-check";
import Code2 from "lucide-react/icons/code-xml";
import FileCheck2 from "lucide-react/icons/file-check-2";
import FileText from "lucide-react/icons/file-text";
import HelpCircle from "lucide-react/icons/circle-help";
import Home from "lucide-react/icons/house";
import LayoutDashboard from "lucide-react/icons/layout-dashboard";
import ListChecks from "lucide-react/icons/list-checks";
import MessageCircleQuestion from "lucide-react/icons/message-circle-question";
import RefreshCcw from "lucide-react/icons/refresh-ccw";
import Settings from "lucide-react/icons/settings";
import ArrowLeft from "lucide-react/icons/arrow-left";
import Plus from "lucide-react/icons/plus";
import type { LucideIcon } from "lucide-react";
import type { WorkingIdentity } from "../../../shared/types/preferences";

export interface WorkspaceNavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  sections?: Array<{ label: string; href: string }>;
}

export interface WorkspaceNavGroup {
  label: string;
  items: WorkspaceNavItem[];
}

export const workspaceNavigation: WorkspaceNavGroup[] = [
  {
    label: "Workspace",
    items: [
      { label: "Overview", href: "/workspace", icon: LayoutDashboard },
      { label: "New Project", href: "/workspace/new", icon: Plus },
      {
        label: "Change Requests",
        href: "/workspace/changes",
        icon: RefreshCcw,
      },
    ],
  },
  {
    label: "Understand",
    items: [
      { label: "Analyze Request", href: "/workspace/analyze", icon: Code2 },
      {
        label: "Review Requirements",
        href: "/workspace/requirements",
        icon: ClipboardCheck,
      },
    ],
  },
  {
    label: "Create and Resolve",
    items: [
      { label: "Project Brief", href: "/workspace/brief", icon: FileText },
      {
        label: "Deliverables",
        href: "/workspace/deliverables",
        icon: ListChecks,
      },
      {
        label: "Client Questions",
        href: "/workspace/questions",
        icon: MessageCircleQuestion,
      },
      {
        label: "Review and Copy",
        href: "/workspace/review",
        icon: FileCheck2,
      },
    ],
  },
  {
    label: "Preferences and Support",
    items: [
      { label: "Settings", href: "/workspace/settings", icon: Settings },
      { label: "Help and Privacy", href: "/help", icon: HelpCircle },
      { label: "Return to Website", href: "/", icon: ArrowLeft },
    ],
  },
];

export const mobileDestinations = [
  { label: "Home", href: "/workspace", icon: Home },
  { label: "Analyze", href: "/workspace/analyze", icon: Code2 },
  { label: "Brief", href: "/workspace/brief", icon: BriefcaseBusiness },
  { label: "Tasks", href: "/workspace/deliverables", icon: ListChecks },
];

// These are navigation groups only; existing server permissions remain authoritative.
const section = (label: string, page: string) => ({
  label,
  href: `/workspace/${page}`,
});
const freelancer: WorkspaceNavItem[] = [
  { label: "Dashboard", href: "/workspace", icon: LayoutDashboard },
  { label: "Clients", href: "/workspace/projects", icon: BriefcaseBusiness,
    sections: [section("Requirements", "projects"), section("Questions", "questions"), section("Responses", "responses"), section("Changes", "changes")] },
  { label: "Analyze", href: "/workspace/analyze", icon: Code2,
    sections: [section("Request", "analyze"), section("Requirements", "requirements")] },
  { label: "History", href: "/workspace/history", icon: FileText,
    sections: [section("History", "history"), section("Project Brief", "brief"), section("Deliverables", "deliverables"), section("Open Decisions", "decisions"), section("Review & Copy", "review")] },
];
const primaryNavigation: Record<WorkingIdentity, WorkspaceNavItem[]> = {
  freelancer,
  agency: freelancer,
  developer: freelancer.map(item => item.href === "/workspace/analyze" ? {...item, sections: [...(item.sections ?? []), section("Dependencies", "dependencies")]} : item),
  client: [
    { label: "Home", href: "/workspace", icon: Home },
    { label: "Requirements", href: "/workspace/analyze", icon: FileText,
      sections: [section("Your request", "analyze"), section("Project", "projects"), section("Scope", "requirements"), section("Review", "review")] },
    { label: "Interaction", href: "/workspace/questions", icon: MessageCircleQuestion,
      sections: [section("Request Changes", "changes")] },
  ],
  general: [
    { label: "Home", href: "/workspace", icon: Home },
    {
      label: "Analyze",
      href: "/workspace/analyze",
      icon: Code2,
      sections: [
        section("Request", "analyze"),
        section("Requirements", "requirements"),
        section("Clarifications", "questions"),
      ],
    },
    {
      label: "My Brief",
      href: "/workspace/brief",
      icon: FileText,
      sections: [
        section("My Brief", "brief"),
        section("Review & Copy", "review"),
      ],
    },
    { label: "Checklist", href: "/workspace/deliverables", icon: ListChecks },
  ],
};
export function navigationForRole(role: WorkingIdentity): WorkspaceNavGroup[] {
  return [{ label: "Workspace", items: primaryNavigation[role] }];
}
export function navigationItemActive(item: WorkspaceNavItem, pathname: string) {
  return (
    item.href === pathname ||
    Boolean(item.sections?.some((section) => section.href === pathname)) ||
    (item.href === "/workspace/analyze" && pathname === "/workspace/new")
  );
}

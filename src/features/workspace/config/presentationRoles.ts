import BriefcaseBusiness from "lucide-react/icons/briefcase-business";
import UserRound from "lucide-react/icons/user-round";
import Sparkles from "lucide-react/icons/sparkles";
import type { WorkingIdentity } from "../../../shared/types/preferences";

// Presentation only. Never use this projection to authorize an operation.
export const presentationRoles = [
  { value: "freelancer", label: "Freelancer / Developer", description: "Manage projects and deliverables.", icon: BriefcaseBusiness },
  { value: "client", label: "Client", description: "Share requirements and review progress.", icon: UserRound },
  { value: "general", label: "Individual", description: "Turn your ideas into structured briefs.", icon: Sparkles },
] as const;
export type PresentationRole = (typeof presentationRoles)[number]["value"];
export function presentationRole(role: WorkingIdentity | string | null): PresentationRole {
  return role === "client" || role === "general" ? role : "freelancer";
}
export function presentationRoleName(role: WorkingIdentity) {
  return presentationRoles.find(item => item.value === presentationRole(role))!.label;
}

import { BriefcaseBusiness, UserRound, Sparkles } from "lucide-react";
import type { WorkingIdentity } from "../../../shared/types/preferences";

// Presentation only. Never use this projection to authorize an operation.
export const presentationRoles = [
  { value: "freelancer", label: "Freelancer / Developer", description: "Clarify requirements and prepare implementation documents.", icon: BriefcaseBusiness },
  { value: "client", label: "Client", description: "Share an idea, answer questions and propose changes.", icon: UserRound },
  { value: "general", label: "Individual", description: "Turn your own idea into a clear brief and checklist.", icon: Sparkles },
] as const;
export type PresentationRole = (typeof presentationRoles)[number]["value"];
export function presentationRole(role: WorkingIdentity | string | null): PresentationRole {
  return role === "client" || role === "general" ? role : "freelancer";
}
export function presentationRoleName(role: WorkingIdentity) {
  return presentationRoles.find(item => item.value === presentationRole(role))!.label;
}

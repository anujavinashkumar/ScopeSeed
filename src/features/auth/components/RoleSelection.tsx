import { useId } from "react";
import { presentationRoles, type PresentationRole } from "../../workspace/config/presentationRoles";
import "../styles/role-selection.css";

export function RoleSelection({ value, onChange, legend = "Choose your workspace", disabled = false, unavailableRoles = {} }: {
  value: PresentationRole;
  onChange: (role: PresentationRole) => void;
  legend?: string;
  disabled?: boolean;
  unavailableRoles?: Partial<Record<PresentationRole, string>>;
}) {
  const id = useId();
  return <fieldset className="workspace-role-cards" disabled={disabled}>
    <legend>{legend}</legend>
    {presentationRoles
      .filter(({ value: role }) => role !== "general")
      .map(({ value: role, label, description, icon: Icon }) => <label key={role}>
      <input type="radio" name={id} value={role} checked={value === role} disabled={Boolean(unavailableRoles[role])} aria-describedby={unavailableRoles[role] ? `${id}-${role}-availability` : undefined} onChange={() => onChange(role)} />
      <span><Icon size={19} aria-hidden="true" /><strong>{label}</strong><small>{description}</small>{unavailableRoles[role] && <small id={`${id}-${role}-availability`}>{unavailableRoles[role]}</small>}</span>
    </label>)}
  </fieldset>;
}

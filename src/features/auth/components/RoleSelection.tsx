import { useId } from "react";
import { presentationRoles, type PresentationRole } from "../../workspace/config/presentationRoles";
import "../styles/role-selection.css";

export function RoleSelection({ value, onChange, legend = "Choose your workspace" }: {
  value: PresentationRole;
  onChange: (role: PresentationRole) => void;
  legend?: string;
}) {
  const id = useId();
  return <fieldset className="workspace-role-cards">
    <legend>{legend}</legend>
    {presentationRoles.map(({ value: role, label, description, icon: Icon }) => <label key={role}>
      <input type="radio" name={id} value={role} checked={value === role} onChange={() => onChange(role)} />
      <span><Icon size={19} aria-hidden="true" /><strong>{label}</strong><small>{description}</small></span>
    </label>)}
  </fieldset>;
}

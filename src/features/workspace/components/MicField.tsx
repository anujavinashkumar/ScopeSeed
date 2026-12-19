import type { ComponentPropsWithoutRef } from "react";
import Mic from "lucide-react/icons/mic";
import "../styles/mic-field.css";

function MicDecoration() {
  return (
    <span className="workspace-mic-decoration" aria-hidden="true">
      <Mic size={17} focusable="false" />
    </span>
  );
}

export function MicInput(props: ComponentPropsWithoutRef<"input">) {
  return (
    <span className="workspace-mic-field">
      <input {...props} />
      <MicDecoration />
    </span>
  );
}

export function MicTextarea(props: ComponentPropsWithoutRef<"textarea">) {
  return (
    <span className="workspace-mic-field workspace-mic-field-multiline">
      <textarea {...props} />
      <MicDecoration />
    </span>
  );
}

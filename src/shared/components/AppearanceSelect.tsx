import type { ComponentPropsWithoutRef } from "react";
import "../styles/appearance-select.css";

export function AppearanceSelect(props: ComponentPropsWithoutRef<"select">) {
  return (
    <select
      {...props}
      onPointerDown={(event) => {
        event.currentTarget.dataset.pointerFocus = "true";
      }}
      onKeyDown={(event) => {
        delete event.currentTarget.dataset.pointerFocus;
      }}
      onBlur={(event) => {
        delete event.currentTarget.dataset.pointerFocus;
      }}
    />
  );
}

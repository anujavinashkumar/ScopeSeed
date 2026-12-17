# Protected authentication integration

`src/features/auth/pages/Auth.tsx` has not been modified. Its current internal role choices and account-role mapping remain authoritative. The new three-role cards are usable in the independent demo section; they cannot replace the protected form's choices safely without an integration slot.

The authentication owner should add a presentation slot above the existing form (replacing the old presentation fieldset only after implementing the supported role mapping):

```tsx
import type { ReactNode } from "react";
// Add to Auth's existing props; retain all existing authentication handlers.
roleSelection?: ReactNode;
// In Auth's JSX, immediately before <form className="auth-form">:
{roleSelection}
```

The frontend wrapper can then compose the prepared component:

```tsx
import { RoleSelection } from "./RoleSelection";
import type { PresentationRole } from "../../workspace/config/presentationRoles";
// selectedRole: PresentationRole; preserve in wrapper state/sessionStorage.
<Auth mode={mode} roleSelection={
  <RoleSelection value={selectedRole} onChange={setSelectedRole} />
} />
```

Hoist the existing DemoAccess selection state into AuthDemoPage and pass that same selected role to DemoAccess. Persist under `scopeseed-presentation-role`. Do not write this presentation choice into authenticated permissions or change an existing backend developer identity to freelancer. The auth owner must confirm server-supported registration semantics for Individual (`general`); the current form maps only client/freelancer. Do not hide the old choices with CSS while leaving their internal role state active.

## External data still needed

- Authorized client directory, contact visibility, developer code/lookup/connection, shared request submission and project identifiers.
- Question delivery and recipient association, clarification round IDs/timestamps, unread response state and shared answer submission.
- Analysis history/lifetime totals and accepted-change linkage for reanalysis. The frontend displays current-project data only; no lifetime, unread or round counts are invented.

Demo question sharing uses the existing automatically shared sample project. Confirmation previews its single associated recipient; it is not a delivery API. Production sending controls remain hidden. Client production requirements remain a local draft pending the shared-request integration.

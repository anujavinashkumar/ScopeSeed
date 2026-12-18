# Protected authentication integration

## Current status — authorized selector-only integration

This supersedes the historical blocked-selector notes below. With explicit permission for role-selector JSX/imports only, Auth.tsx now renders the existing RoleSelection with legend `Continue as` on both `/login` and `/register`. Both legacy labels have been removed. Client uses the existing `client` UI state; Freelancer / Developer uses the existing `user` UI state and unchanged `freelancer` submit mapping. Demo selection/behavior is unchanged.

Individual's existing presentation identifier is `general`. Its card is visible but disabled with an explanation. Enabling it requires the auth owner to extend Auth's `AccountRole = "client" | "user"` state and replace the submit mapping `role === "client" ? "client" : "freelancer"` through a confirmed server-supported contract. Neither change was authorized or applied. No claim is made that real Individual authentication works.

The edit script verified that Auth's state, effects, validation, submit handler, and payload section were byte-for-byte unchanged. Browser inspection was attempted but the browser host is unavailable; actual mouse/keyboard, theme and responsive journeys remain unverified.

## Targeted role-card change for teammate approval

The prepared RoleSelection now has the requested descriptions, explicit single-column equal-width layout, and 150ms selection transitions. No identifiers or mappings changed.

After adding the `roleSelection` prop described below, replace Auth.tsx's entire legacy `.auth-role` fieldset (lines 171–206) with `{roleSelection}`. In AuthDemoPage, replace `<Auth mode={mode} />` with:

```tsx
// Add: import { RoleSelection } from "./RoleSelection";
<Auth
  mode={mode}
  roleSelection={
    <RoleSelection
      legend="Continue as"
      value={selectedRole}
      onChange={selectRole}
    />
  }
/>
```

Approval/integration gate: Auth currently stores `client | user` privately and sends `client | freelancer`. This JSX alone cannot enable Individual registration or synchronize submission. The authentication owner must connect the shared selection through a supported registration interface before enabling it, and explicitly handle unsupported roles. Do not apply the slot while leaving hidden legacy state authoritative. Protected Auth.tsx remains untouched; the actual forms still render the two legacy cards.

## Latest alignment correction

The frontend-owned `demo-access.css` now composes the existing demo extension below the promotional section in the left desktop column using CSS subgrid. The right column contains the unchanged authentication card. The container is capped at 1200px, with equal grid tracks and a 40–64px gap; the form retains its 520px cap. Tablet/mobile keep authentication first and demo below. No DOM relocation, duplicate component, fixed height, or authentication-state change is used. Browsers without subgrid retain the stacked demo fallback. This supersedes earlier joined-card and below-form demo placement notes.

The actual three-role authentication replacement is still blocked by the hardcoded protected selector. Use the minimal role-selection slot and supported shared registration contract documented below; keep demo access in the frontend-owned left-column extension rather than adding an afterForm demo slot for this layout. Remove its duplicate selector only once the real form supports the same controlled selection. Browser verification was attempted but the browser host is unavailable.

## Actual route inspection

`/login` and `/register` in `src/app/App.tsx` render `AuthDemoPage`, which renders `<Auth mode={mode} />`. `src/features/auth/pages/Auth.tsx` accepts only `{ mode: AuthMode }`. It hardcodes both legacy buttons in `.auth-role` and the email/password placeholders. There is no existing children/render-prop/slot contract to replace these from a wrapper. The actual authentication selector therefore remains unchanged and blocked; the prepared three-role demo UI is not an authentication integration.

Minimal presentation-slot JSX for the authentication owner (not applied):

```tsx
import type { ReactNode } from "react";

export function Auth({ mode, roleSelection, afterForm }: {
  mode: AuthMode;
  roleSelection: ReactNode;
  afterForm?: ReactNode;
}) {
  // Keep existing handlers and form fields.
  // Replace the complete .auth-role fieldset with:
  // {roleSelection}
  // Immediately after </form>, insert:
  // {afterForm}
}
```

This slot alone is **not sufficient**: the current submit handler reads Auth's private two-value role state. The authentication owner must first supply a supported shared selection contract, connect it to registration, and explicitly handle unavailable Individual registration. Do not ship an enabled three-role selector alongside stale hidden internal role state. Do not assert that `general` registration is supported based on a demo identifier.

The protected input JSX also needs these exact replacements by its owner:

```tsx
// Email
placeholder="you@example.com"
// Password
placeholder={isRegister ? "Create a password (at least 8 characters)" : "Enter your password"}
// Confirm password
placeholder="Re-enter your password"
```

The existing 520px responsive layout, teal indicators and reduced-motion styling are retained without another disconnected selector or demo-only redesign. Rendered verification was attempted at `/login`, but the browser access host is unavailable; neither route's visual/keyboard/theme behavior has been verified in this follow-up.

## Phase 10A UI-only correction

This follow-up changes only `RoleSelection.tsx`, `role-selection.css`, and `demo-access.css` (plus this handoff). The protected form, role mappings, session state and demo handlers are unchanged. The role fieldset now accepts an optional `disabled` presentation prop; native radios retain arrow-key behavior. Scoped styles align the form and demo extension at 520px, visually join them with a divider, reduce promotional typography, stack at tablet widths, and respect system/app reduced-motion settings. The legacy selector remains visible because concealing it would conceal active account-role state.

Required authentication-owner integration:

1. Add `roleSelection?: ReactNode` and `afterForm?: ReactNode` presentation slots to Auth's props. Replace the entire existing `<fieldset className="auth-role">` with `{roleSelection}`; render `{afterForm}` immediately after `</form>`, before `.auth-switch`.
2. Wire the wrapper's existing `selectedRole` / `selectRole` into `<RoleSelection value={selectedRole} onChange={selectRole} />`. Connect registration only through confirmed server-supported mappings; Individual (`general`) is not supported by the current form's client/freelancer mapping. Existing-account server identity remains authoritative. The UI must not supply permissions.
3. Move the existing demo section into `afterForm`, remove its RoleSelection rendering, and remove the wrapper's now-unused external extension. Retain the existing demo button handler and `type="button"`. No second form or role state is needed. After slot integration, remove the extension-specific joined-border overrides and use the existing divider within the card.
4. Replace `placeholder={DEMO_EMAIL}` with `placeholder="you@example.com"`; replace password/confirmation demo placeholders with descriptive text. These attributes are in protected Auth.tsx and were not changed here. Password visibility and submission/loading changes must be implemented by the authentication owner, preserving autocomplete, validation and OTP behavior.

The three-role authentication requirement and directly-in-form demo composition remain blocked until those slots and supported registration mapping are provided. No CSS hides legacy controls, substitutes placeholder credentials, or changes authentication behavior.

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
  <RoleSelection value={selectedRole} onChange={selectRole} />
} />
```

AuthDemoPage now owns `selectedRole` and `selectRole`, persists selection under `scopeseed-presentation-role`, and passes both to the controlled DemoAccess component. Use this same state for the slot above; do not add a second state variable. Once the slot is wired, remove RoleSelection from DemoAccess so there is exactly one role group above the form and the demo button remains below. Do not write this presentation choice into authenticated permissions or change an existing backend developer identity to freelancer. The auth owner must confirm server-supported registration semantics for Individual (`general`); the current form maps only client/freelancer. Do not hide the old choices with CSS while leaving their internal role state active.

## External data still needed

- Authorized client directory, contact visibility, developer code/lookup/connection, shared request submission and project identifiers.
- Question delivery and recipient association, clarification round IDs/timestamps, unread response state and shared answer submission.
- Analysis history/lifetime totals and accepted-change linkage for reanalysis. The frontend displays current-project data only; no lifetime, unread or round counts are invented.

Demo question sharing uses the existing automatically shared sample project. Confirmation previews its single associated recipient; it is not a delivery API. Production sending controls remain hidden. Client production requirements remain a local draft pending the shared-request integration.


## Round 3 frontend follow-up

The protected form still renders its own Client/User choices. Exactly three visible roles **inside authentication** remains blocked on its owner adding the slot and supported registration mapping; frontend presentation must not silently override the form's account role. In the example above, use the wrapper's existing selectRole callback, not a new setter.

Reanalysis now displays before/after classification totals from actual results. Both analyzer entry and recorded-answer reanalysis reject replacement while change requests exist, because the current shared importer clears them. The data owner must preserve change IDs, statuses and accepted-change source linkage before this restriction can be removed. Do not encode changes as fabricated clarification answers or silently change the original request.

Question add/edit dialogs now use native modal focus containment. Client connection entry uses one dialog, preserving the existing connection anchor. Professional/Individual questions link directly to the brief. Empty decision/review deep links cannot substitute bundled sample findings. The public audience list uses the three presentation roles.

Remaining integration/verification limits: live authorized directory and mobile lookup, question delivery, round history/unread state, lifetime/session history, change-aware reanalysis, and authentication slot. Browser host unavailable in this session: mobile/tablet/desktop visuals, 200% zoom, themes, keyboard and end-to-end demo interaction need browser QA. No authentication handlers, API contracts, backend, dependency files or service worker were changed.

## Verification — 18 December 2026

- `npm run typecheck`: passed.
- `npm run lint`: passed, no warnings.
- `npm run build`: passed; Vite reports a chunk over 500 kB.
- `npm test`: 38 passed, 5 failed. Unchanged failures: `developer-workspace.test.mjs` expects acceptance criteria omitted by the existing importer; `postgres-auth.test.mjs` and three `textbee-otp.test.mjs` cases receive 404 from the existing server routes. These modules were not modified.
- `git diff --check`: passed. Protected Auth.tsx, shared ProjectContext/importer, server, dependencies and service worker have no unstaged diff.
- Frontend-only preview: http://localhost:5174. Login demo entry: `/login?role=freelancer#demo-access`, `/login?role=client#demo-access`, `/login?role=general#demo-access`. Registration: `/register`. Workspace destinations remain `/workspace`, `/workspace/projects`, `/workspace/analyze`, `/workspace/questions`, `/workspace/responses`, `/workspace/changes`, `/workspace/brief`, `/workspace/deliverables`, `/workspace/decisions`, `/workspace/review`.

Phase status: public presentation and prepared role composition are implemented; in-form role replacement is awaiting the authentication owner. Existing role workspaces, documents and demo isolation were retained, with the follow-up fixes above. Live collaboration and change-aware reanalysis remain integration-blocked. Accessibility/dialog refinements compile and lint, but responsive/theme/keyboard/PWA journey verification is outstanding. Do not mark all four phases fully verified.

Modified files in this follow-up (relative to the existing staged work):

- `src/features/auth/pages/AuthDemoPage.tsx`, `src/features/auth/components/DemoAccess.tsx`
- `src/features/public/pages/Home.tsx`, `Help.tsx`; `src/features/public/data/helpContent.ts`
- `src/features/workspace/components/ClientWorkspace.tsx`, `DeveloperWorkspace.tsx`, `FreelancerWorkspace.tsx`
- `src/features/workspace/layouts/WorkspaceLayout.tsx`
- `src/features/workspace/pages/ClientQuestions.tsx`, `RequestAnalyzer.tsx`, `RequirementReview.tsx`
- `src/features/workspace/styles/requirements.css`
- `docs/frontend-role-integration.md`

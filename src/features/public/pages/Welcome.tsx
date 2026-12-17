import { presentationRole, presentationRoleName } from "../../workspace/config/presentationRoles";
import { useWorkspaceMode } from "../../workspace/context/WorkspaceModeContext";
import { getAuthSession, onboardingRole } from "../../../shared/utils/auth";
import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Check, Monitor, Moon, Sun } from "lucide-react";
import { Logo } from "../../../shared/components/shared";
import { useTheme } from "../../../shared/context/ThemeContext";
import { useWorkspacePreferences } from "../../../shared/context/PreferencesContext";
import {
  generalIdentity,
  workingIdentityByRole,
  workingIdentityOptions,
} from "../../workspace/data/workingIdentities";
import type { WorkingIdentity } from "../../../shared/types/preferences";
import { routes } from "../../../app/routes";
import { BRAND } from "../../../shared/config/brand";
import "../../workspace/styles/onboarding.css";

const appearanceOptions = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
] as const;

export function Welcome({
  mode = "onboarding",
}: {
  mode?: "onboarding" | "demo" | "preview";
}) {
  const { setMode } = useWorkspaceMode();
  const [params] = useSearchParams();
  const [sampleRole, setSampleRole] = useState<WorkingIdentity>(() =>
    onboardingRole(params.get("role")),
  );
  const headingRef = useRef<HTMLHeadingElement>(null);
  const handoffPending = useRef(false);
  const [continuing, setContinuing] = useState(false);
  const navigate = useNavigate();
  const [handoffMessage, setHandoffMessage] = useState("");
  const { appearance, setAppearance } = useTheme();
  const { preferences, setRole, setDisplayName, completeOnboarding } =
    useWorkspacePreferences();

  useLayoutEffect(() => {
    document.title = `Personalize your workspace | ${BRAND.name}`;
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  const selectedRole = mode === "onboarding" ? preferences.role : sampleRole;
  const roleConfig =
    selectedRole === "general"
      ? generalIdentity
      : (workingIdentityByRole.get(selectedRole) ?? generalIdentity);
  const RoleIcon = roleConfig.icon;

  const greetingName =
    mode === "onboarding" ? preferences.displayName.trim() : "";
  const previewStyle = {
    "--role-accent": roleConfig.accent,
    "--role-accent-strong": roleConfig.accentStrong,
  } as CSSProperties;

  function chooseRole(role: WorkingIdentity) {
    if (mode === "onboarding") setRole(role);
    else setSampleRole(role);
    setHandoffMessage("");
  }

  async function enterWorkspace(roleOverride?: WorkingIdentity) {
    if (handoffPending.current) return;
    if (mode !== "onboarding") {
      setMode({ kind: mode, role: sampleRole });
      navigate("/workspace");
      return;
    }
    handoffPending.current = true;
    setContinuing(true);
    setHandoffMessage("");
    try {
      const session = await getAuthSession();
      setMode(null);
      completeOnboarding();
      navigate(
        session
          ? "/workspace"
          : `/register?role=${onboardingRole(roleOverride ?? preferences.role)}`,
      );
    } catch (cause) {
      setHandoffMessage(
        cause instanceof Error
          ? cause.message
          : "Account services are unavailable. Please retry.",
      );
    } finally {
      handoffPending.current = false;
      setContinuing(false);
    }
  }

  function skipPersonalization() {
    if (mode !== "onboarding") {
      setMode({ kind: mode, role: "general" });
      navigate("/workspace");
      return;
    }
    setRole("general");
    void enterWorkspace("general");
  }

  return (
    <div className="onboarding-page">
      <a className="skip-link" href="#welcome-main">
        Skip to content
      </a>
      <header className="onboarding-header">
        <div className="onboarding-header-inner">
          <Logo />
          <div className="onboarding-header-actions">
            <Link
              className="back-link"
              to={routes.home.href}
              aria-label="Back to Website"
            >
              <ArrowLeft size={18} aria-hidden="true" />
              <span>Back to Website</span>
            </Link>
            <label className="onboarding-appearance">
              <span className="sr-only">Appearance</span>
              <select
                aria-label="Appearance"
                value={appearance}
                onChange={(event) =>
                  setAppearance(
                    event.target.value as "light" | "dark" | "system",
                  )
                }
              >
                {appearanceOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </header>

      <main id="welcome-main" className="onboarding-main">
        <section className="onboarding-shell" aria-labelledby="welcome-title">
          <div className="personalization-panel">
            <span className="welcome-eyebrow">
              {mode === "onboarding"
                ? "Personal workspace"
                : mode === "demo"
                  ? "Public demo: sample data"
                  : "Development-only workspace preview"}
            </span>
            <h1 id="welcome-title" ref={headingRef} tabIndex={-1}>
              Made for the way <em>you work.</em>
            </h1>
            <p className="welcome-description">
              {mode === "onboarding"
                ? "Choose a role or continue as an individual. You can change it later."
                : "Explore the existing workspace with sample data. Your real project stays separate."}
            </p>

            <form
              className="personalization-form"
              onSubmit={(event) => {
                event.preventDefault();
                void enterWorkspace();
              }}
            >
              <fieldset className="role-fieldset">
                <legend>
                  <span>How do you work?</span>
                  <small>Choose one working identity</small>
                </legend>
                <div className="role-grid">
                  {[
                    ...workingIdentityOptions.filter((option) =>
                      ["Freelancer", "Client"].includes(
                        option.displayName,
                      ),
                    ),
                    generalIdentity,
                  ].map((option) => {
                    const role =
                      option === generalIdentity
                        ? "general"
                        : (option.displayName.toLowerCase() as WorkingIdentity);
                    const Icon = option.icon;
                    const selected = presentationRole(selectedRole) === role;
                    return (
                      <label
                        className={`role-option${selected ? " selected" : ""}`}
                        key={role}
                        style={
                          {
                            "--role-accent": option.accent,
                            "--role-accent-strong": option.accentStrong,
                          } as CSSProperties
                        }
                      >
                        <input
                          type="radio"
                          name="working-identity"
                          value={role}
                          checked={selected}
                          onChange={() => chooseRole(role)}
                        />
                        <span className="role-icon" aria-hidden="true">
                          <Icon size={21} strokeWidth={1.8} />
                        </span>
                        <span className="role-copy">
                          <strong>
                            {presentationRoleName(role)}
                          </strong>
                          <span>{option.description}</span>
                        </span>
                        <span className="role-check" aria-hidden="true">
                          {selected ? <Check size={15} /> : null}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              {mode === "onboarding" && (
                <div className="display-name-field">
                  <label htmlFor="display-name">
                    What should we call you?
                    <span>Optional</span>
                  </label>
                  <p id="display-name-help">
                    Used to personalize your workspace greeting.
                  </p>
                  <input
                    id="display-name"
                    name="displayName"
                    type="text"
                    value={preferences.displayName}
                    maxLength={40}
                    autoComplete="nickname"
                    aria-describedby="display-name-help"
                    placeholder="Your preferred name"
                    onChange={(event) => {
                      setDisplayName(event.target.value);
                      setHandoffMessage("");
                    }}
                  />
                </div>
              )}

              <fieldset className="appearance-fieldset">
                <legend>Appearance</legend>
                <div className="appearance-options">
                  {appearanceOptions.map((option) => {
                    const Icon = option.icon;
                    return (
                      <label
                        className={
                          appearance === option.value
                            ? "appearance-option selected"
                            : "appearance-option"
                        }
                        key={option.value}
                      >
                        <input
                          type="radio"
                          name="appearance"
                          value={option.value}
                          checked={appearance === option.value}
                          onChange={() => setAppearance(option.value)}
                        />
                        <Icon size={17} aria-hidden="true" />
                        <span>{option.label}</span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              <div className="onboarding-actions">
                <button
                  className="button onboarding-primary"
                  type="submit"
                  disabled={continuing}
                >
                  {continuing
                    ? "Please wait..."
                    : mode === "onboarding"
                      ? "Continue"
                      : mode === "demo"
                        ? "Open Demo"
                        : "Open Preview"}
                  <ArrowRight size={18} aria-hidden="true" />
                </button>
                <button
                  className="button onboarding-secondary"
                  type="button"
                  disabled={continuing}
                  onClick={skipPersonalization}
                >
                  Skip for now
                </button>
              </div>

              <p className="small-note">
                Already have an account?{" "}
                <Link to={`/login?role=${selectedRole}`}>Sign In</Link>
              </p>
              {mode === "onboarding" && (
                <p className="small-note">
                  <Link to="/demo">Explore the sample workspace</Link>
                  {import.meta.env.DEV && (
                    <>
                      {" "}
                      ? <Link to="/preview">Development preview</Link>
                    </>
                  )}
                </p>
              )}
              {handoffMessage ? (
                <p className="handoff-message" role="status">
                  {handoffMessage}
                </p>
              ) : null}
            </form>
          </div>

          <aside
            className="workspace-preview"
            style={previewStyle}
            aria-label="Workspace preview"
          >
            <div className="preview-topline">
              <span>Workspace preview</span>
              <span
                className="appearance-dot"
                aria-label={`${appearance} appearance`}
              >
                {appearance}
              </span>
            </div>
            <div className="preview-greeting">
              <span className="preview-role-icon" aria-hidden="true">
                <RoleIcon size={21} strokeWidth={1.8} />
              </span>
              <div>
                <span>{presentationRoleName(selectedRole)} workspace</span>
                <h2>
                  {greetingName
                    ? `Welcome, ${greetingName}`
                    : roleConfig.greeting}
                </h2>
              </div>
            </div>
            <p className="preview-guidance">{roleConfig.guidance}</p>
            <div className="preview-priorities">
              <h3>Workspace priorities</h3>
              <ul>
                {roleConfig.priorities.map((priority) => (
                  <li key={priority}>
                    <Check size={15} aria-hidden="true" />
                    <span>{priority}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="preview-shortcuts">
              <h3>Recommended shortcuts</h3>
              {roleConfig.recommendedShortcuts.map((shortcut) => (
                <button type="button" key={shortcut} disabled>
                  <span>{shortcut}</span>
                  <ArrowRight size={16} aria-hidden="true" />
                </button>
              ))}
            </div>
          </aside>
        </section>
      </main>
    </div>
  );
}

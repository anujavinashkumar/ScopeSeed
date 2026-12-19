import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import Accessibility from "lucide-react/icons/accessibility";
import Download from "lucide-react/icons/download";
import Monitor from "lucide-react/icons/monitor";
import Moon from "lucide-react/icons/moon";
import RotateCcw from "lucide-react/icons/rotate-ccw";
import ShieldCheck from "lucide-react/icons/shield-check";
import Sun from "lucide-react/icons/sun";
import Trash2 from "lucide-react/icons/trash-2";
import Wifi from "lucide-react/icons/wifi";
import WifiOff from "lucide-react/icons/wifi-off";
import { useTheme } from "../../../shared/context/ThemeContext";
import { useWorkspacePreferences } from "../../../shared/context/PreferencesContext";
import { useProject } from "../../../shared/context/ProjectContext";
import { usePWA } from "../../../shared/context/PWAContext";
import { presentationRoles, presentationRole } from "../config/presentationRoles";
import "../styles/settings.css";

export function Settings() {
  const { appearance, setAppearance } = useTheme();
  const {
    preferences,
    canSwitchRole,
    setRole,
    setDisplayName,
    resetPreferences,
    setAccessibilityPreference,
  } = useWorkspacePreferences();
  const { clearProject } = useProject();
  const {
    installAvailable,
    isInstalled,
    isOnline,
    updateAvailable,
    install,
    applyUpdate,
  } = usePWA();
  const [activeSection, setActiveSection] = useState("appearance");
  const [resetProjectOpen, setResetProjectOpen] = useState(false);
  const [installStatus, setInstallStatus] = useState("");
  const resetDialog = useRef<HTMLDialogElement>(null);

  function openResetProject() {
    setResetProjectOpen(true);
    resetDialog.current?.showModal();
  }

  function closeResetProject() {
    resetDialog.current?.close();
    setResetProjectOpen(false);
  }

  async function installApplication() {
    const result = await install();
    setInstallStatus(
      result === "accepted"
        ? "The browser accepted the installation request."
        : result === "dismissed"
          ? "Installation was dismissed."
          : "Installation is not available through this browser.",
    );
  }

  return (
    <div className="settings-page">
      <header className="settings-heading">
        <div>
          <span className="workspace-eyebrow">ScopeSeed Anywhere</span>
          <h1>Your workspace. Your way.</h1>
          <p>
            Personalize your experience and take ScopeSeed wherever you work.
          </p>
        </div>
        <span
          className={isOnline ? "connectivity online" : "connectivity offline"}
        >
          {isOnline ? <Wifi size={16} /> : <WifiOff size={16} />}
          {isOnline ? "Online" : "Offline"}
        </span>
      </header>

      {updateAvailable ? (
        <div className="settings-update" role="status">
          <div>
            <strong>A new version of ScopeSeed is available.</strong>
            <p>Reload only after any active project edits have been copied.</p>
          </div>
          <button type="button" onClick={applyUpdate}>
            Update and reload
          </button>
        </div>
      ) : null}

      <div className="settings-layout">
        <nav className="settings-nav" aria-label="Settings sections">
          {[
            ["appearance", "Appearance"],
            ["personalization", "Workspace personalization"],
            ["accessibility", "Accessibility"],
            ["installation", "Application installation"],
            ["privacy", "Privacy and project data"],
            ["about", "Application information"],
          ].map(([id, label]) => (
            <button
              type="button"
              key={id}
              className={activeSection === id ? "active" : ""}
              aria-pressed={activeSection === id}
              onClick={() => setActiveSection(id)}
            >
              {label}
            </button>
          ))}
        </nav>

        <div className="settings-content">
          {activeSection === "appearance" ? (
            <section aria-labelledby="appearance-settings-title">
              <h2 id="appearance-settings-title">Appearance</h2>
              <p>Choose the interface appearance used across the workspace.</p>
              <div className="appearance-setting-grid">
                {[
                  { value: "light", label: "Light", Icon: Sun },
                  { value: "dark", label: "Dark", Icon: Moon },
                  { value: "system", label: "System", Icon: Monitor },
                ].map((option) => {
                  const Icon = option.Icon;
                  return (
                    <label
                      key={option.value}
                      className={
                        appearance === option.value
                          ? "appearance-setting selected"
                          : "appearance-setting"
                      }
                    >
                      <input
                        type="radio"
                        name="settings-appearance"
                        checked={appearance === option.value}
                        onChange={() =>
                          setAppearance(
                            option.value as "light" | "dark" | "system",
                          )
                        }
                      />
                      <Icon size={20} aria-hidden="true" />
                      <strong>{option.label}</strong>
                    </label>
                  );
                })}
              </div>
            </section>
          ) : null}

          {activeSection === "personalization" ? (
            <section aria-labelledby="personalization-settings-title">
              <h2 id="personalization-settings-title">
                Workspace personalization
              </h2>
              <p>
                Working identity changes guidance and visual emphasis, not
                extracted requirements or analysis results.
              </p>
              <label className="settings-display-name">
                <span>Display name</span>
                <input
                  value={preferences.displayName}
                  maxLength={40}
                  onChange={(event) => setDisplayName(event.target.value)}
                  placeholder="Your preferred name"
                />
              </label>
              {!canSwitchRole && (
                <p>
                  Working identity is read-only here. Role previews are
                  available in sample workspaces.
                </p>
              )}
              <fieldset
                className="identity-setting-grid"
                disabled={!canSwitchRole}
              >
                <legend>Working identity</legend>
                {presentationRoles
                  .map((option) => (
                    <label
                      key={option.value}
                      className={
                        presentationRole(preferences.role) === option.value
                          ? "identity-setting selected"
                          : "identity-setting"
                      }
                    >
                      <input
                        type="radio"
                        name="working-identity-setting"
                        checked={presentationRole(preferences.role) === option.value}
                        onChange={() => setRole(option.value)}
                      />
                      <strong>{option.label}</strong>
                    </label>
                  ))}
              </fieldset>
            </section>
          ) : null}

          {activeSection === "accessibility" ? (
            <section aria-labelledby="accessibility-settings-title">
              <h2 id="accessibility-settings-title">
                <Accessibility size={20} aria-hidden="true" />
                Accessibility
              </h2>
              <p>
                Operating-system motion preferences remain respected. These
                controls add only available interface adjustments.
              </p>
              <label className="toggle-setting">
                <input
                  type="checkbox"
                  checked={preferences.reducedMotion}
                  onChange={(event) =>
                    setAccessibilityPreference(
                      "reducedMotion",
                      event.target.checked,
                    )
                  }
                />
                <span>
                  <strong>Reduce interface motion</strong>
                  <small>Minimize transitions and decorative movement.</small>
                </span>
              </label>
              <label className="toggle-setting">
                <input
                  type="checkbox"
                  checked={preferences.clearFocus}
                  onChange={(event) =>
                    setAccessibilityPreference(
                      "clearFocus",
                      event.target.checked,
                    )
                  }
                />
                <span>
                  <strong>Clear focus indicators</strong>
                  <small>Increase the visibility of keyboard focus.</small>
                </span>
              </label>
              <label className="toggle-setting">
                <input
                  type="checkbox"
                  checked={preferences.comfortableTouch}
                  onChange={(event) =>
                    setAccessibilityPreference(
                      "comfortableTouch",
                      event.target.checked,
                    )
                  }
                />
                <span>
                  <strong>Comfortable touch targets</strong>
                  <small>
                    Increase interface control heights where supported.
                  </small>
                </span>
              </label>
              <label className="reading-size-setting">
                <span>Reading size</span>
                <select
                  value={preferences.readingSize}
                  onChange={(event) =>
                    setAccessibilityPreference(
                      "readingSize",
                      event.target.value as "comfortable" | "large" | "larger",
                    )
                  }
                >
                  <option value="comfortable">Comfortable</option>
                  <option value="large">Large</option>
                  <option value="larger">Larger</option>
                </select>
              </label>
            </section>
          ) : null}

          {activeSection === "installation" ? (
            <section aria-labelledby="installation-settings-title">
              <h2 id="installation-settings-title">
                <Download size={20} aria-hidden="true" />
                Application installation
              </h2>
              <p>
                Install availability depends on this browser, connection and
                hosting environment.
              </p>
              {isInstalled ? (
                <div className="install-status">
                  <strong>Running in standalone display mode</strong>
                  <p>No additional installation action is required.</p>
                </div>
              ) : installAvailable ? (
                <button
                  type="button"
                  className="install-button"
                  onClick={installApplication}
                >
                  <Download size={17} aria-hidden="true" />
                  Install ScopeSeed
                </button>
              ) : (
                <div className="install-status">
                  <strong>Manual installation may be available</strong>
                  <p>
                    Use your browser menu. On iPhone or iPad, open Safari's
                    Share menu and choose Add to Home Screen.
                  </p>
                  <Link to="/download">View device installation guidance</Link>
                </div>
              )}
              {installStatus ? (
                <p className="settings-status" role="status">
                  {installStatus}
                </p>
              ) : null}
              <div className="offline-note">
                <strong>Offline status</strong>
                <p>
                  {isOnline
                    ? "The application shell may be available offline after a verified production install."
                    : "You are offline. Existing in-memory workspace information remains available where supported. Reloading may discard unsaved session data."}
                </p>
              </div>
            </section>
          ) : null}

          {activeSection === "privacy" ? (
            <section aria-labelledby="privacy-settings-title">
              <h2 id="privacy-settings-title">
                <ShieldCheck size={20} aria-hidden="true" />
                Privacy and project data
              </h2>
              <ul className="privacy-list">
                <li>
                  Project requests and drafts remain in React session memory.
                </li>
                <li>
                  No live analysis backend or external transmission is
                  implemented.
                </li>
                <li>
                  Application appearance and preferences use session storage.
                </li>
                <li>
                  Reloading or closing the browser may discard current project
                  work.
                </li>
                <li>
                  Service workers cache only approved application-shell
                  resources.
                </li>
              </ul>
              <div className="reset-settings">
                <button type="button" onClick={openResetProject}>
                  <Trash2 size={16} aria-hidden="true" />
                  Clear Current Project
                </button>
                <button type="button" onClick={resetPreferences}>
                  <RotateCcw size={16} aria-hidden="true" />
                  Reset Workspace Preferences
                </button>
                <Link to="/workspace/review">Copy Project Package First</Link>
              </div>
            </section>
          ) : null}

          {activeSection === "about" ? (
            <section aria-labelledby="about-settings-title">
              <h2 id="about-settings-title">Application information</h2>
              <dl className="about-list">
                <div>
                  <dt>Application</dt>
                  <dd>ScopeSeed</dd>
                </div>
                <div>
                  <dt>Purpose</dt>
                  <dd>
                    Turn unclear client requests into clear project
                    documentation.
                  </dd>
                </div>
                <div>
                  <dt>Installation</dt>
                  <dd>Browser-supported PWA installation only.</dd>
                </div>
              </dl>
              <div className="settings-links">
                <Link to="/help">Help and Privacy</Link>
                <Link to="/download">Device installation guidance</Link>
              </div>
            </section>
          ) : null}
        </div>
      </div>

      <dialog
        ref={resetDialog}
        className="settings-reset-dialog"
        aria-labelledby="reset-project-title"
        onCancel={(event) => {
          event.preventDefault();
          closeResetProject();
        }}
      >
        {resetProjectOpen ? (
          <div>
            <h2 id="reset-project-title">Clear the current project?</h2>
            <p>
              This removes the active project draft, brief, deliverables,
              questions and review acknowledgments from session memory. It does
              not delete anything from a backend because no backend is
              connected.
            </p>
            <div>
              <button type="button" onClick={closeResetProject}>
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  clearProject();
                  closeResetProject();
                }}
              >
                Clear Project
              </button>
            </div>
          </div>
        ) : null}
      </dialog>
    </div>
  );
}

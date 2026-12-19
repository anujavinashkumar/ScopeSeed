import { AppearanceSelect } from "../../../shared/components/AppearanceSelect";
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { ChevronLeft, ChevronRight, ArrowLeft, UserRound, Monitor, Moon, Sun, X } from "lucide-react";







import { RoutePending } from "../../../shared/components/RoutePending";
import { Logo } from "../../../shared/components/shared";
const IndividualWorkspace = lazy(() => import("../components/IndividualWorkspace").then(m => ({ default: m.IndividualWorkspace })));
const DeveloperWorkspace = lazy(() => import("../components/DeveloperWorkspace").then(m => ({ default: m.DeveloperWorkspace })));
const PromptHistoryPanel = lazy(() => import("../components/PromptHistoryPanel").then(m => ({ default: m.PromptHistoryPanel })));
import { ProfessionalWorkspace, ProfessionalRequestContext } from "../components/ProfessionalWorkspace";
import { presentationRole, presentationRoleName, presentationRoles } from "../config/presentationRoles";
const ClientWorkspace = lazy(() => import("../components/ClientWorkspace").then(m => ({ default: m.ClientWorkspace })));
import { useTheme } from "../../../shared/context/ThemeContext";
import { useWorkspaceMode } from "../context/WorkspaceModeContext";
import { useProject } from "../../../shared/context/ProjectContext";
import {
  navigationForRole,
  navigationItemActive,
} from "../config/workspaceNavigation";
import { demoFreelancer } from "../utils/clientWorkspace";
import { useWorkspacePreferences } from "../../../shared/context/PreferencesContext";
import { useWorkingIdentity } from "../hooks/useWorkingIdentity";
import type { CSSProperties, ReactNode } from "react";
import { BRAND } from "../../../shared/config/brand";
import { getAuthSession, logout, type AuthUser } from "../../../shared/utils/auth";
import "../styles/workspace.css";
import "../styles/freelancer.css";
import "../styles/workspace-simple.css";

const titles: Record<string, string> = {
  "/workspace": "Workspace Overview",
  "/workspace/new": "New Project",
  "/workspace/analyze": "Analyze Request",
  "/workspace/requirements": "Analysis",
  "/workspace/brief": "Project Brief",
  "/workspace/deliverables": "Deliverables",
  "/workspace/questions": "Questions",
  "/workspace/review": "Review and Copy",
  "/workspace/settings": "Settings",
  "/workspace/changes": "Change Requests",
};

export function WorkspaceLayout({ banner }: { banner?: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const moreDialog = useRef<HTMLDialogElement>(null);
  const moreButton = useRef<HTMLButtonElement>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const { mode, setMode } = useWorkspaceMode();
  const { appearance, setAppearance } = useTheme();
  const { project, analysisResult, isSample } = useProject();
  const { role, config, setRole } = useWorkingIdentity();
  const { preferences, canSwitchRole, identityStatus, refreshIdentity } =
    useWorkspacePreferences();
  const professional = ["freelancer", "developer", "agency"].includes(role);
  const groups = navigationForRole(role);
  const pageTitle =
    groups
      .flatMap((group) => group.items)
      .find((item) => item.href === location.pathname)?.label ??
    titles[location.pathname] ??
    "Workspace";
  const roleName =
    presentationRoleName(role);
  const activeItem = groups[0].items.find((item) =>
    navigationItemActive(item, location.pathname),
  );
  const sections = activeItem?.sections ?? [];
  const needsAnalysis =
    ["freelancer", "agency"].includes(role) &&
    !analysisResult &&
    [
      "requirements",
      "questions",
      "brief",
      "deliverables",
      "review",
      "changes",
      "decisions",
    ].some((path) => location.pathname === `/workspace/${path}`);
  useEffect(() => {
    void refreshIdentity();
  }, [refreshIdentity]);
  useEffect(() => {
    void getAuthSession().then((session) => {
      setAuthUser(session);
      setLoggedIn(Boolean(session));
    });
  }, []);
  async function handleLogout() {
    await logout().catch(() => {});
    setAuthUser(null);
    setLoggedIn(false);
    setMode(null);
    navigate("/", { replace: true });
  }
  const roleStyle = {
    "--role-accent": config.accent,
    "--role-accent-soft": config.accentSoft,
    "--role-surface": config.accentSurface,
    "--role-highlight": config.accentHighlight,
  } as CSSProperties;

  useEffect(() => {
    document.title = `${pageTitle} | ${BRAND.name}`;
  }, [pageTitle]);

  useEffect(() => {
    if (moreOpen) moreDialog.current?.showModal();
    else if (moreDialog.current?.open) moreDialog.current.close();
    if (!moreOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [moreOpen]);

  useEffect(() => {
    const media = matchMedia("(min-width: 1024px)");
    const closeOnDesktop = () => {
      if (media.matches) setMoreOpen(false);
    };
    media.addEventListener("change", closeOnDesktop);
    return () => media.removeEventListener("change", closeOnDesktop);
  }, []);

  useEffect(() => {
    const bar = document.querySelector<HTMLElement>(".workspace-bottom-nav");
    const app = bar?.closest<HTMLElement>(".workspace-app");
    if (!bar || !app || !window.ResizeObserver) return;
    const observer = new ResizeObserver(() => {
      if (bar.offsetHeight)
        app.style.setProperty(
          "--workspace-bottom-height",
          `${bar.offsetHeight}px`,
        );
    });
    observer.observe(bar);
    return () => observer.disconnect();
  }, []);

  function closeMore(navigating = false) {
    setMoreOpen(false);
    requestAnimationFrame(() =>
      navigating
        ? document
            .getElementById("workspace-main")
            ?.focus({ preventScroll: true })
        : moreButton.current?.focus(),
    );
  }

  function navigation(mobile = false) {
    return (
      <nav
        className={mobile ? "workspace-bottom-nav" : "workspace-nav"}
        aria-label={mobile ? "Mobile workspace" : "Workspace"}
      >
        {groups.map((group) => (
          <div className="workspace-nav-group" key={group.label}>
            <span className="workspace-nav-label">{group.label}</span>
            {group.items.map((item) => (
              <Link
                key={item.href}
                to={item.href}
                aria-label={item.label}
                title={item.label}
                aria-current={
                  navigationItemActive(item, location.pathname)
                    ? "page"
                    : undefined
                }
                className={`workspace-nav-link${navigationItemActive(item, location.pathname) ? " active" : ""}`}
              >
                <item.icon size={18} strokeWidth={1.8} aria-hidden="true" />
                <span>
                  {mobile && !professional && item.label === "Dashboard"
                    ? "Home"
                    : mobile && item.label === "Documents"
                      ? "Docs"
                      : item.label}
                </span>
              </Link>
            ))}
          </div>
        ))}
      </nav>
    );
  }

  function identity() {
    if (mode?.kind === "demo") {
      return (
        <div className="workspace-identity">
          <UserRound size={19} aria-hidden="true" />
          <div>
            <strong>Demo Account</strong>
            <span>{roleName} · Demo</span>
            {["freelancer", "developer"].includes(role) && (
              <span>Developer Code : {authUser?.phoneNumber || demoFreelancer.mobileNumber}</span>
            )}
          </div>
        </div>
      );
    }
    if (authUser) {
      return (
        <div className="workspace-identity">
          <UserRound size={19} aria-hidden="true" />
          <div>
            <strong>{authUser.name}</strong>
            <span>{role === "client" || professional ? roleName : `${roleName} · ID: ${authUser.id}`}</span>
            {["freelancer", "developer"].includes(role) && (
              <span>Developer Code : {authUser.phoneNumber || "Not provided"}</span>
            )}
          </div>
        </div>
      );
    }
    return (
      <div className="workspace-identity">
        <UserRound size={19} aria-hidden="true" />
        <div>
          <strong>{preferences.displayName || `${roleName} workspace`}</strong>
          <span>
            {canSwitchRole
              ? "Sample workspace"
              : `${roleName} · Working identity`}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`workspace-app workspace-role-${role}${collapsed ? " sidebar-collapsed" : ""}`}
      style={roleStyle}
    >
      <a className="skip-link" href="#workspace-main">
        Skip to workspace content
      </a>
      <aside className="workspace-sidebar" aria-label="Application navigation">
        <div className="workspace-brand">
          <Logo compact={collapsed} />
          <button
            className="sidebar-collapse"
            type="button"
            aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}
            aria-expanded={!collapsed}
            onClick={() => setCollapsed(!collapsed)}
          >
            {collapsed ? (
              <ChevronRight size={18} aria-hidden="true" />
            ) : (
              <ChevronLeft size={18} aria-hidden="true" />
            )}
          </button>
        </div>
        {identity()}
        {navigation()}
      </aside>

      <div className="workspace-content">
        <header className="workspace-topbar">
          {activeItem && activeItem.href !== location.pathname && (
            <Link
              className="workspace-back"
              to={activeItem.href}
              aria-label={`Back to ${activeItem.label}`}
            >
              <ChevronLeft size={20} aria-hidden="true" />
            </Link>
          )}
          <div className="workspace-page-context">
            <div className="workspace-mobile-brand"><Logo /></div>
            <span>{pageTitle}</span>
            <strong title={project?.title}>
              {project?.title ?? "No active project"}
            </strong>
          </div>
          <div className="workspace-topbar-actions">
            <label className="workspace-appearance">
              <span className="sr-only">Appearance</span>
              {appearance === "light" ? (
                <Sun size={16} aria-hidden="true" />
              ) : appearance === "dark" ? (
                <Moon size={16} aria-hidden="true" />
              ) : (
                <Monitor size={16} aria-hidden="true" />
              )}
              <AppearanceSelect
                aria-label="Appearance"
                value={appearance}
                onChange={(event) =>
                  setAppearance(
                    event.target.value as "light" | "dark" | "system",
                  )
                }
              >
                <option value="light">Light</option>
                <option value="dark">Dark</option>
                <option value="system">System</option>
              </AppearanceSelect>
            </label>
            {authUser && location.pathname === "/workspace" && (
              <Link className="workspace-website-link" to="/">
                <ArrowLeft size={16} aria-hidden="true" />
                Back to website
              </Link>
            )}
            {mode && (
              <span className="workspace-sample-label">
                {mode.kind === "demo" ? "Demo" : "Preview"}
              </span>
            )}
            <button
              ref={moreButton}
              className="workspace-profile"
              data-mode-label={
                mode?.kind === "demo" ? "Demo" : mode ? "Preview" : undefined
              }
              type="button"
              aria-label="Profile and workspace controls"
              aria-haspopup="dialog"
              aria-expanded={moreOpen}
              aria-controls="workspace-profile-menu"
              onClick={() => setMoreOpen(true)}
            >
              <UserRound size={19} aria-hidden="true" />
            </button>
          </div>
        </header>
        {identityStatus === "loading" && (
          <p className="workspace-feedback" role="status">
            Checking workspace identity…
          </p>
        )}
        {identityStatus === "error" && (
          <p className="workspace-feedback" role="alert">
            Your account identity could not be verified. Role controls are
            unavailable. Reload to retry.
          </p>
        )}
        <main id="workspace-main" className="workspace-main" tabIndex={-1}>
          {identityStatus === "ready" && (
            <>
              {professional && <ProfessionalRequestContext />}
              {!professional && !["/workspace/requirements", "/workspace/questions", "/workspace/brief", "/workspace/deliverables", "/workspace/review"].includes(location.pathname) && sections.length > 1 && location.pathname !== "/workspace" && !(professional && (activeItem?.label === "Clients" || location.pathname === "/workspace/history")) && (
                <nav
                  className="workspace-sections"
                  aria-label={`${activeItem?.label} sections`}
                >
                  {sections.map((item) => (
                    <NavLink key={item.href} to={item.href} end>
                      {item.label}
                    </NavLink>
                  ))}
                </nav>
              )}
              <Suspense fallback={<RoutePending />}>
                {role !== "general" && role !== "client" && ["/workspace", "/workspace/projects", "/workspace/history"].includes(location.pathname) ? (
                  <ProfessionalWorkspace />
                ) : role === "general" ? (
                  <IndividualWorkspace>
                    <Outlet />
                  </IndividualWorkspace>
                ) : role === "developer" ? (
                  <DeveloperWorkspace>
                    <Outlet />
                  </DeveloperWorkspace>
                ) : role === "client" &&
                  location.pathname !== "/workspace/settings" ? (
                  <ClientWorkspace />

                ) : needsAnalysis ? (
                  <section className="freelancer-empty">
                    <h1>
                      {isSample
                        ? "This request is waiting for review"
                        : "Start with your own request"}
                    </h1>
                    <p>
                      {isSample
                        ? "Custom demo requests do not receive bundled sample findings. Reset the demo to explore the prepared scope."
                        : "Analyze a client message to create this project's findings and editable documents. No sample results have been loaded."}
                    </p>
                    <Link
                      className="workspace-secondary-action"
                      to={isSample ? "/workspace" : "/workspace/analyze"}
                    >
                      {isSample ? "View incoming request" : "Analyze a request"}
                    </Link>
                  </section>
                ) : (
                  <Outlet />
                )}
                <WorkspacePageEffects role={role} />
              </Suspense>
              {authUser && !mode && location.pathname === "/workspace" && (
                <Suspense fallback={<RoutePending />}><PromptHistoryPanel /></Suspense>
              )}
            </>
          )}
        </main>
      </div>

      {navigation(true)}
      <dialog
        ref={moreDialog}
        id="workspace-profile-menu"
        className="workspace-account-dialog"
        aria-label="Profile and workspace controls"
        onClick={(event) => {
          if (event.target === event.currentTarget) closeMore();
        }}
        onCancel={(event) => {
          event.preventDefault();
          closeMore();
        }}
        onClose={() => setMoreOpen(false)}
      >
        <div className="workspace-drawer-sheet">
          <div className="workspace-drawer-heading">
            <Logo />
            <button
              type="button"
              aria-label="Close profile menu"
              onClick={() => closeMore()}
            >
              <X size={20} aria-hidden="true" />
            </button>
          </div>
          {identity()}
          <nav
            className="workspace-account-links"
            aria-label="Account and support"
          >
            <Link to="/workspace/settings" onClick={() => closeMore(true)}>
              Profile & Settings
            </Link>
            <Link to="/help" onClick={() => closeMore(true)}>
              Help
            </Link>
            <Link to="/" onClick={() => closeMore(true)}>
              Return to website
            </Link>
          </nav>
          {canSwitchRole && role !== "freelancer" && role !== "developer" && (
            <label className="workspace-role-switcher">
              <span>
                {mode?.kind === "demo" ? "Switch Role" : "Preview role"}
              </span>
              <select
                aria-label="Change working identity"
                value={presentationRole(role)}
                onChange={(event) => {
                  const next = event.target.value as
                    "freelancer" | "developer" | "client" | "general";
                  if (mode) {
                    setMode({ ...mode, role: next });
                    if ((role === "general") !== (next === "general"))
                      navigate("/workspace");
                  } else setRole(next);
                }}
              >
                {presentationRoles.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </label>
          )}
          {loggedIn && (
            <button
              type="button"
              className="workspace-logout"
              onClick={() => void handleLogout()}
            >
              Log Out
            </button>
          )}
          {banner}
        </div>
      </dialog>
    </div>
  );
}

function WorkspacePageEffects({ role }: { role: string }) {
  const location = useLocation();

  useLayoutEffect(() => {
    if (
      location.pathname !== "/workspace" ||
      !window.IntersectionObserver ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("workspace-revealed");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1 },
    );
    document
      .querySelectorAll("#workspace-main section")
      .forEach((section) => {
        if (!section.querySelector("form, input, textarea, select"))
          observer.observe(section);
      });
    return () => observer.disconnect();
  }, [location.pathname, role]);

  useLayoutEffect(() => {
    if (!location.hash) return;
    const frame = requestAnimationFrame(() => {
      let id = location.hash.slice(1);
      try {
        id = decodeURIComponent(id);
      } catch {
        /* Preserve literal IDs. */
      }
      document
        .getElementById(id)
        ?.scrollIntoView({ behavior: "auto", block: "start" });
    });
    return () => cancelAnimationFrame(frame);
  }, [location.hash, location.pathname, role]);
  return null;
}

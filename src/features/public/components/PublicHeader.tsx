import ArrowRight from "lucide-react/icons/arrow-right";
import SunMoon from "lucide-react/icons/sun-moon";
import ChevronDown from "lucide-react/icons/chevron-down";
import { AppearanceSelect } from "../../../shared/components/AppearanceSelect";
import { NavLink, useLocation } from "react-router-dom";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Logo } from "../../../shared/components/shared";
import { useTheme } from "../../../shared/context/ThemeContext";
import { routes } from "../../../app/routes";
import { getAuthSession, logout } from "../../../shared/utils/auth";
import { useNavigate } from "react-router-dom";
const overviewLinks = [
  ["Overview", routes.how.href],
  ["Examples", routes.examples.href],
  ["Download App", routes.download.href],
];
export function PublicHeader() {
  const { appearance, setAppearance } = useTheme();
  const navigate = useNavigate();
  const [loggedIn, setLoggedIn] = useState(false);
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const nav = useRef<HTMLElement>(null);
  const header = useRef<HTMLElement>(null);
  const disclosure = useRef<HTMLDivElement>(null);
  const disclosureButton = useRef<HTMLButtonElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 12);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  const location = useLocation();
  const overviewActive = overviewLinks.some(
    ([, href]) => href === location.pathname,
  );
  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (open) {
          setOpen(false);
          setExpanded(false);
          menuButton.current?.focus({ preventScroll: true });
        } else if (expanded) {
          setExpanded(false);
          disclosureButton.current?.focus();
        }
      }
      if (event.key === "Tab" && open) {
        const controls = [
          ...(header.current?.querySelectorAll<HTMLElement>(
            "a, button, select",
          ) ?? []),
        ].filter(
          (element) =>
            element.getClientRects().length &&
            !element.hasAttribute("disabled"),
        );
        const first = controls[0],
          last = controls.at(-1);
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }
    };
    const outside = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !disclosure.current?.contains(event.target)
      )
        setExpanded(false);
    };
    const resize = () => {
      if (window.innerWidth > 1180) setOpen(false);
    };
    document.addEventListener("keydown", close);
    document.addEventListener("pointerdown", outside);
    window.addEventListener("resize", resize);
    return () => {
      document.removeEventListener("keydown", close);
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("resize", resize);
    };
  }, [open, expanded]);
  useLayoutEffect(() => {
    if (!open) return;
    const y = window.scrollY;
    const body = document.body;
    const previous = {
      position: body.style.position,
      top: body.style.top,
      width: body.style.width,
    };
    Object.assign(body.style, {
      position: "fixed",
      top: `-${y}px`,
      width: "100%",
    });
    const background = [
      ...document.querySelectorAll<HTMLElement>(
        "#main, .site-footer, .skip-link",
      ),
    ];
    const inert = background.map((element) => element.inert);
    background.forEach((element) => {
      element.inert = true;
    });
    nav.current?.querySelector("a")?.focus({ preventScroll: true });
    return () => {
      Object.assign(body.style, previous);
      background.forEach((element, index) => {
        element.inert = inert[index];
      });
      window.scrollTo({ top: y, behavior: "instant" });
    };
  }, [open]);
  useEffect(() => {
    void getAuthSession().then((session) => setLoggedIn(Boolean(session)));
  }, []);
  async function handleLogout() {
    await logout().catch(() => {});
    setLoggedIn(false);
    setOpen(false);
    navigate("/", { replace: true });
  }
  return (
    <>
      {open && (
        <div
          className="public-menu-backdrop"
          onClick={() => {
            setOpen(false);
            menuButton.current?.focus({ preventScroll: true });
          }}
          aria-hidden="true"
        />
      )}
      <header
        ref={header}
        className={`site-header public-header${open ? " menu-open" : ""}${scrolled ? " is-scrolled" : ""}`}
      >
        <div className="header-inner">
          <Logo />
          <nav
            ref={nav}
            className={open ? "public-nav open" : "public-nav"}
            id="public-navigation"
            aria-label="Main navigation"
          >
            <NavLink to={routes.home.href} end onClick={() => setOpen(false)}>
              Home
            </NavLink>
            <div
              className="public-disclosure"
              ref={disclosure}
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget))
                  setExpanded(false);
              }}
            >
              <button
                ref={disclosureButton}
                type="button"
                className={
                  overviewActive
                    ? "public-disclosure-toggle active"
                    : "public-disclosure-toggle"
                }
                aria-expanded={expanded}
                aria-controls="public-overview-links"
                onClick={() => setExpanded(!expanded)}
              >
                How It Works <ChevronDown size={16} aria-hidden="true" />
              </button>
              <div
                id="public-overview-links"
                className="public-submenu"
                hidden={!expanded}
              >
                {overviewLinks.map(([label, href]) => (
                  <NavLink
                    to={href}
                    key={href}
                    end
                    onClick={() => {
                      setExpanded(false);
                      setOpen(false);
                    }}
                  >
                    {label}
                  </NavLink>
                ))}
              </div>
            </div>
            <NavLink to={routes.help.href} onClick={() => setOpen(false)}>
              Help
            </NavLink>
            <div className="nav-account-actions">
              {loggedIn ? (
                <>
                  <NavLink
                    className="button primary"
                    to={routes.workspace.href}
                    onClick={() => setOpen(false)}
                  >
                    Dashboard
                  </NavLink>
                  <button
                    type="button"
                    className="button secondary"
                    onClick={() => void handleLogout()}
                  >
                    Log Out
                  </button>
                </>
              ) : (
                <>
                  <NavLink
                    className="button secondary"
                    to={routes.login.href}
                    onClick={() => setOpen(false)}
                  >
                    Sign In <ArrowRight className="sign-in-arrow" size={16} aria-hidden="true" />
                  </NavLink>
                </>
              )}
            </div>
          </nav>
          <div className="header-controls">
            <label className="appearance">
              <span className="appearance-icon" aria-hidden="true">
                <SunMoon size={19} />
              </span>
              <span className="sr-only">Appearance</span>
              <AppearanceSelect
                aria-label="Appearance"
                value={appearance}
                onChange={(event) =>
                  setAppearance(
                    event.target.value as "light" | "dark" | "system",
                  )
                }
              >
                <option value="system">System</option>
                <option value="light">Light</option>
                <option value="dark">Dark</option>
              </AppearanceSelect>
            </label>
            <button
              type="button"
              className="menu-toggle"
              ref={menuButton}
              aria-expanded={open}
              aria-controls="public-navigation"
              onClick={() => setOpen(!open)}
            >
              <span className="public-hamburger" aria-hidden="true"><span /><span /><span /></span>
              <span className="sr-only">
                {open ? "Close menu" : "Open menu"}
              </span>
            </button>
          </div>
        </div>
      </header>
      {open && <div className="public-header-spacer" aria-hidden="true" />}
    </>
  );
}

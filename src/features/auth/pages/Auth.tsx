import { useEffect, useLayoutEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  LockKeyhole,
  Mail,
  UserRound,
} from "lucide-react";
import { Logo } from "../../../shared/components/shared";
import { useTheme } from "../../../shared/context/ThemeContext";
import { BRAND } from "../../../shared/config/brand";
import { routes } from "../../../app/routes";
import { authenticate, getAuthSession } from "../../../shared/utils/auth";
import { useWorkspaceMode } from "../../workspace/context/WorkspaceModeContext";
import { RoleSelection } from "../components/RoleSelection";
import "../styles/auth.css";

type AuthMode = "login" | "register";
type AccountRole = "client" | "user";
const DEMO_EMAIL = "demo@scopeseed.com";
const DEMO_PASSWORD = "DemoPass123!";
const REGISTRATION_PASSWORD_PATTERN = /^[A-Za-z0-9@#!]{8,16}$/;
const sanitizeRegistrationPassword = (value: string) =>
  value.replace(/[^A-Za-z0-9@#!]/g, "").slice(0, 16);
const EMAIL_PATTERN =
  /^[^\s@]+@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i;
const REGISTRATION_EMAIL_PATTERN =
  /^[A-Za-z0-9]+(?:\.[A-Za-z0-9]+)*@[A-Za-z0-9]+(?:\.[A-Za-z0-9]+)+$/;
const sanitizeRegistrationEmail = (value: string) =>
  value.replace(/[^A-Za-z0-9@.]/g, "").slice(0, 25);
const INTEREST_OPTIONS = [
  "Web Development",
  "Mobile Development",
  "AI / Machine Learning",
  "UI / UX Design",
  "Data Science",
  "Cloud / DevOps",
] as const;

export function Auth({ mode }: { mode: AuthMode }) {
  const navigate = useNavigate();
  const { setMode } = useWorkspaceMode();
  const { appearance, setAppearance } = useTheme();
  const [role, setRole] = useState<AccountRole>("client");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [interest, setInterest] = useState("");
  const [otherInterest, setOtherInterest] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const isRegister = mode === "register";

  useLayoutEffect(() => {
    document.title = `${isRegister ? "Create account" : "Sign in"} | ${BRAND.name}`;
  }, [isRegister]);

  useEffect(() => {
    void getAuthSession().then((session) => setLoggedIn(Boolean(session)));
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setError("");
    setMessage("");
    const normalizedEmail = email.trim().toLowerCase();
    if (
      isRegister &&
      (normalizedEmail.length > 25 ||
        !REGISTRATION_EMAIL_PATTERN.test(normalizedEmail))
    ) {
      setError(
        "Use up to 25 characters with letters, numbers, @, and dots, and include a valid domain.",
      );
      return;
    }
    if (!EMAIL_PATTERN.test(normalizedEmail)) {
      setError("Enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (isRegister && !REGISTRATION_PASSWORD_PATTERN.test(password)) {
      setError(
        "Use 8–16 characters with letters, numbers, and only @, #, or !.",
      );
      return;
    }
    if (isRegister && password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (isRegister && !name.trim()) {
      setError("Enter your name.");
      return;
    }
    if (isRegister && role === "user" && !interest) {
      setError("Select your area of interest.");
      return;
    }
    if (isRegister && role === "user" && interest === "Other" && !otherInterest.trim()) {
      setError("Enter your area of interest.");
      return;
    }

    setSubmitting(true);
    try {
      await authenticate(mode, {
        email: normalizedEmail,
        password,
        name: isRegister ? name.trim() : undefined,
        role: role === "client" ? "client" : "freelancer",
        interests:
          isRegister && role === "user"
            ? [interest === "Other" ? otherInterest.trim() : interest]
            : undefined,
      });
      setMessage(
        isRegister
          ? "Account created successfully."
          : "Signed in successfully.",
      );
      setMode(null);
      window.setTimeout(() => navigate("/workspace", { replace: true }), 500);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "The request could not be completed.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <header className="auth-header">
        <div className="auth-header-inner">
          <Logo />
          <div className="auth-header-actions">
            {loggedIn && (
              <Link className="auth-back" to={routes.workspace.href}>
                Dashboard
              </Link>
            )}
            <Link className="auth-back" to={routes.home.href}>
              <ArrowLeft size={18} aria-hidden="true" />
              Back to website
            </Link>
            <label className="auth-appearance">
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
                <option value="system">System</option>
                <option value="light">Light</option>
                <option value="dark">Dark</option>
              </select>
            </label>
          </div>
        </div>
      </header>

      <main className="auth-main">
        <section className="auth-shell" aria-labelledby="auth-title">
          <aside className="auth-story">
            <span className="auth-eyebrow">Clarity before creation</span>
            <h1>
              A clearer start.
              <br />
              <em>Your way of working.</em>
            </h1>
            <p>Keep requirements, evidence and open decisions together.</p>
            <div className="auth-benefits">
              {[
                "Editable briefs",
                "Source evidence",
                "Clear deliverables",
                "Focused questions",
              ].map((text) => (
                <span key={text}>
                  <Check size={16} aria-hidden="true" />
                  {text}
                </span>
              ))}
            </div>
          </aside>

          <div className="auth-card">
            <div className="auth-card-heading">
              <span className="auth-mode-label">
                {isRegister ? "Get started" : "Welcome back"}
              </span>
              <h2 id="auth-title">
                {isRegister ? "Create your account" : "Sign in to ScopeSeed"}
              </h2>
              <p>
                {isRegister
                  ? "Choose your account type and set up your workspace."
                  : "Enter your details to continue."}
              </p>
            </div>

            <RoleSelection
              legend="Continue as"
              value={role === "client" ? "client" : "freelancer"}
              onChange={(next) => {
                if (next === "client") setRole("client");
                else if (next === "freelancer") setRole("user");
              }}
            />

            <form className="auth-form" onSubmit={submit}>
              {isRegister && (
                <label>
                  <span>Full name</span>
                  <div className="auth-input">
                    <UserRound size={18} aria-hidden="true" />
                    <input
                      name="name"
                      type="text"
                      autoComplete="name"
                      placeholder="Your name"
                      maxLength={20}
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      required
                    />
                  </div>
                </label>
              )}
              {isRegister && role === "user" && (
                <fieldset className="auth-interests">
                  <legend>Areas of interest</legend>
                  <select
                    className="auth-interest-select"
                    name="interest"
                    value={interest}
                    onChange={(event) => {
                      setInterest(event.target.value);
                      if (event.target.value !== "Other") setOtherInterest("");
                    }}
                    required
                  >
                    <option value="" disabled>
                      Select an area
                    </option>
                    {INTEREST_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                    <option value="Other">Other</option>
                  </select>
                  {interest === "Other" && (
                    <div className="auth-input auth-other-interest">
                      <input
                        name="otherInterest"
                        type="text"
                        placeholder="Enter your area of interest"
                        value={otherInterest}
                        onChange={(event) => setOtherInterest(event.target.value)}
                        required
                        autoFocus
                      />
                    </div>
                  )}
                </fieldset>
              )}
              <label>
                <span>Email address</span>
                <div className="auth-input">
                  <Mail size={18} aria-hidden="true" />
                  <input
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder={DEMO_EMAIL}
                    maxLength={isRegister ? 25 : undefined}
                    value={email}
                    onChange={(event) =>
                      setEmail(
                        isRegister
                          ? sanitizeRegistrationEmail(event.target.value)
                          : event.target.value,
                      )
                    }
                    required
                  />
                </div>
              </label>
              <label>
                <span>Password</span>
                <div className="auth-input">
                  <LockKeyhole size={18} aria-hidden="true" />
                  <input
                    name="password"
                    type="password"
                    autoComplete={
                      isRegister ? "new-password" : "current-password"
                    }
                    placeholder={DEMO_PASSWORD}
                    minLength={8}
                    maxLength={isRegister ? 16 : undefined}
                    value={password}
                    onChange={(event) =>
                      setPassword(
                        isRegister
                          ? sanitizeRegistrationPassword(event.target.value)
                          : event.target.value,
                      )
                    }
                    required
                  />
                </div>
              </label>
              {isRegister && (
                <label>
                  <span>Confirm password</span>
                  <div className="auth-input">
                    <LockKeyhole size={18} aria-hidden="true" />
                    <input
                      name="confirmPassword"
                      type="password"
                      autoComplete="new-password"
                      placeholder={DEMO_PASSWORD}
                      minLength={8}
                      maxLength={16}
                      value={confirmPassword}
                      onChange={(event) =>
                        setConfirmPassword(
                          sanitizeRegistrationPassword(event.target.value),
                        )
                      }
                      required
                    />
                  </div>
                </label>
              )}
              {error && (
                <p className="auth-message error" role="alert">
                  {error}
                </p>
              )}
              {message && (
                <p className="auth-message success" role="status">
                  {message}
                </p>
              )}
              <button className="auth-submit" type="submit">
                {submitting
                  ? "Please wait..."
                  : isRegister
                    ? "Create account"
                    : "Sign in"}
              </button>
            </form>

            <p className="auth-switch">
              {isRegister ? "Already have an account?" : "New to ScopeSeed?"}{" "}
              <Link to={isRegister ? routes.login.href : routes.register.href}>
                {isRegister ? "Sign in" : "Create an account"}
              </Link>
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}

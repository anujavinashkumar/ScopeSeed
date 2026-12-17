import { Link } from "react-router-dom";
import { Logo } from "../../../shared/components/shared";
import { routes } from "../../../app/routes";
import { BRAND } from "../../../shared/config/brand";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getAuthSession, logout } from "../../../shared/utils/auth";
export function PublicFooter() {
  const navigate = useNavigate();
  const [loggedIn, setLoggedIn] = useState(false);
  useEffect(() => {
    void getAuthSession().then((session) => setLoggedIn(Boolean(session)));
  }, []);
  async function handleLogout() {
    await logout().catch(() => {});
    setLoggedIn(false);
    navigate("/", { replace: true });
  }
  return (
    <footer className="site-footer">
      <div className="container footer-top">
        <div>
          <Logo />
          <p>{BRAND.tagline}</p>
        </div>
        <nav aria-label="Footer product navigation">
          <strong>Explore</strong>
          <Link to={routes.home.href}>Home</Link>
          <Link to={routes.how.href}>How It Works</Link>
          <Link to={routes.examples.href}>Interactive Examples</Link>
        </nav>
        <nav aria-label="Footer support navigation">
          <strong>Good to know</strong>
          <Link to={routes.download.href}>Download App</Link>
          <Link to={routes.help.href}>Help</Link>
          {loggedIn ? (
            <>
              <Link to={routes.workspace.href}>Dashboard</Link>
              <button
                type="button"
                className="footer-auth-button"
                onClick={() => void handleLogout()}
              >
                Log Out
              </button>
            </>
          ) : (
            <Link to={routes.login.href}>Sign In</Link>
          )}
          <Link to={routes.privacy.href}>Privacy</Link>
        </nav>
        <div className="footer-signoff">
          Less ambiguity.
          <br />
          <em>More possibility.</em>
        </div>
      </div>
      <div className="container footer-bottom">
        <span>
          © {new Date().getFullYear()} {BRAND.name}
        </span>
        <span>Built for clearer conversations.</span>
      </div>
    </footer>
  );
}

import { Link } from "react-router-dom";
import { useTheme } from "../context/ThemeContext";
import { BRAND } from "../config/brand";
import { routes } from "../../app/routes";
import "../styles/brand-logo.css";

export function BrandLogo({ compact = false }: { compact?: boolean }) {
  const { appearance } = useTheme();
  return (
    <Link className={`brand brand-logo${compact ? " brand-logo-compact" : ""}`} to={routes.home.href} aria-label={`${BRAND.name} home`} data-appearance={appearance}>
      <span className="brand-logo-art" aria-hidden="true">
        {compact ? <img className="brand-logo-symbol" src="/brand/symbol.png" alt="" width="36" height="36" /> : <>
          <img className="brand-logo-light" src="/brand/logo-light.png" alt="" width="170" height="44" />
          <img className="brand-logo-dark" src="/brand/logo-dark.png" alt="" width="170" height="44" />
        </>}
      </span>
    </Link>
  );
}

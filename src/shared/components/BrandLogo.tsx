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
        <img className={compact ? "brand-logo-symbol" : "brand-logo-full"} src={`${import.meta.env.BASE_URL}brand/${compact ? "symbol-v3.png" : "official-logo-v3.png"}`} alt="" width={compact ? 144 : 320} height={compact ? 144 : 194} />
        {!compact && <span className="brand-logo-wordmark">ScopeSeed</span>}
      </span>
    </Link>
  );
}

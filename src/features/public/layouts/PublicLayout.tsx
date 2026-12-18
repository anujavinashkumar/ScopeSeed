import { Suspense, useLayoutEffect } from "react";
import { Outlet, useLocation, useNavigationType } from "react-router-dom";
import { PublicHeader } from "../components/PublicHeader";
import { PublicFooter } from "../components/PublicFooter";
import { routes } from "../../../app/routes";
import { BRAND } from "../../../shared/config/brand";
import { RoutePending } from "../../../shared/components/RoutePending";

const scrollPositions = new Map<string, number>();

export function PublicLayout() {
  const location = useLocation();
  useLayoutEffect(() => {
    const previous = history.scrollRestoration;
    history.scrollRestoration = "manual";
    return () => {
      history.scrollRestoration = previous;
    };
  }, []);
  useLayoutEffect(() => {
    const record = () => {
      if (document.body.style.position !== "fixed")
        scrollPositions.set(location.key, window.scrollY);
    };
    window.addEventListener("scroll", record, { passive: true });
    document.addEventListener("click", record, true);
    return () => {
      window.removeEventListener("scroll", record);
      document.removeEventListener("click", record, true);
    };
  }, [location.key]);

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <PublicHeader key={location.pathname} />
      <main id="main" tabIndex={-1}>
        <Suspense fallback={<RoutePending />}>
          <Outlet />
          <PublicPageNavigation />
        </Suspense>
      </main>
      <PublicFooter />
    </>
  );
}

function PublicPageNavigation() {
  const location = useLocation();
  const navigationType = useNavigationType();
  useLayoutEffect(() => {
    const page = [
      routes.home,
      routes.how,
      routes.examples,
      routes.download,
      routes.help,
      routes.report,
    ].find((route) => route.href === location.pathname);
    document.title = `${page?.title ?? "Page not found"} | ${BRAND.name}`;
    const savedPosition = scrollPositions.get(location.key);
    const frame = requestAnimationFrame(() => {
      if (navigationType === "POP" && savedPosition !== undefined) {
        window.scrollTo({ top: savedPosition, behavior: "instant" });
        return;
      }
      if (navigationType === "POP" && !location.hash) return;
      let anchor = location.hash.slice(1);
      try {
        anchor = decodeURIComponent(anchor);
      } catch {
        /* Treat malformed fragments as literal IDs. */
      }
      const target = location.hash
        ? document.getElementById(anchor)
        : document.querySelector<HTMLElement>("main h1");
      if (target) {
        target.setAttribute("tabindex", "-1");
        target.focus({ preventScroll: true });
      }
      if (location.hash && target)
        target.scrollIntoView({ behavior: "auto", block: "start" });
      else window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    });
    return () => cancelAnimationFrame(frame);
  }, [location.pathname, location.hash, location.key, navigationType]);
  return null;
}

import { useEffect } from "react";
import { useLocation } from "react-router-dom";

const siteName = "ScopeSeed";
const defaultDescription =
  "Turn unclear client requests into structured requirements, editable project briefs, actionable deliverables, and focused clarification questions.";

const pageMetadata: Record<
  string,
  { title: string; description: string; indexable: boolean }
> = {
  "/": {
    title: "ScopeSeed — Clarity Before Creation",
    description: defaultDescription,
    indexable: true,
  },
  "/how-it-works": {
    title: "How ScopeSeed Works",
    description:
      "See how ScopeSeed separates confirmed requirements, unclear details, and missing decisions to help turn a client request into a clear project plan.",
    indexable: true,
  },
  "/examples": {
    title: "Project Brief Examples",
    description:
      "Explore sample client requests and see how they become structured project requirements, evidence, and useful clarification questions.",
    indexable: true,
  },
  "/download": {
    title: "Use ScopeSeed on Your Devices",
    description:
      "Explore ScopeSeed in a browser on desktop, tablet, or mobile. No installation or account is needed to view the examples.",
    indexable: true,
  },
  "/help": {
    title: "ScopeSeed Help and Privacy",
    description:
      "Find answers about ScopeSeed's project examples, requirements workflow, privacy, and available features.",
    indexable: true,
  },
  "/login": {
    title: "Sign In",
    description: "Sign in to access your ScopeSeed project workspace.",
    indexable: false,
  },
  "/register": {
    title: "Create an Account",
    description: "Create a ScopeSeed account to access your project workspace.",
    indexable: false,
  },
  "/reset-password": {
    title: "Reset Password",
    description: "Choose a new password for your ScopeSeed account.",
    indexable: false,
  },
  "/preview": {
    title: "Personalize Your Workspace",
    description: "Preview the ScopeSeed workspace experience.",
    indexable: false,
  },
  "/report": {
    title: "Prompt Report",
    description: "Review a generated ScopeSeed project report.",
    indexable: false,
  },
};

function setMeta(
  key: string,
  value: string,
  attribute: "name" | "property" = "name",
) {
  let element = document.head.querySelector<HTMLMetaElement>(
    `meta[${attribute}="${key}"]`,
  );
  if (!element) {
    element = document.createElement("meta");
    element.setAttribute(attribute, key);
    document.head.append(element);
  }
  element.content = value;
}

export function RouteSeo() {
  const { pathname } = useLocation();

  useEffect(() => {
    const canonicalPath = pathname === "/" ? "/" : pathname.replace(/\/+$/, "");
    const isWorkspace =
      canonicalPath === "/workspace" || canonicalPath.startsWith("/workspace/");
    const metadata = pageMetadata[canonicalPath] ?? {
      title: isWorkspace ? "Project Workspace" : "Page Not Found",
      description: defaultDescription,
      indexable: false,
    };
    const title =
      canonicalPath === "/"
        ? metadata.title
        : `${metadata.title} | ${siteName}`;
    const configuredSiteUrl = import.meta.env.VITE_SITE_URL;
    const siteOrigin = configuredSiteUrl
      ? new URL(configuredSiteUrl).origin
      : window.location.origin;
    const canonicalUrl = new URL(canonicalPath, `${siteOrigin}/`).href;
    const imageUrl = new URL("/brand/icon-512.png", `${siteOrigin}/`).href;
    const robots =
      !import.meta.env.DEV && metadata.indexable
        ? "index,follow,max-image-preview:large"
        : "noindex,nofollow";

    document.title = title;
    setMeta("description", metadata.description);
    setMeta("robots", robots);
    setMeta("og:type", "website", "property");
    setMeta("og:site_name", siteName, "property");
    setMeta("og:title", title, "property");
    setMeta("og:description", metadata.description, "property");
    setMeta("og:url", canonicalUrl, "property");
    setMeta("og:image", imageUrl, "property");
    setMeta("og:image:alt", "ScopeSeed", "property");
    setMeta("twitter:card", "summary");
    setMeta("twitter:title", title);
    setMeta("twitter:description", metadata.description);
    setMeta("twitter:image", imageUrl);

    let canonical = document.head.querySelector<HTMLLinkElement>(
      'link[rel="canonical"]',
    );
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.rel = "canonical";
      document.head.append(canonical);
    }
    canonical.href = canonicalUrl;

    const schemaId = "scopeseed-route-schema";
    let schema = document.getElementById(schemaId);
    if (canonicalPath === "/" && metadata.indexable) {
      if (!schema) {
        schema = document.createElement("script");
        schema.id = schemaId;
        schema.setAttribute("type", "application/ld+json");
        document.head.append(schema);
      }
      schema.textContent = JSON.stringify({
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "WebSite",
            name: siteName,
            url: new URL("/", `${siteOrigin}/`).href,
            description: defaultDescription,
          },
          {
            "@type": "WebApplication",
            name: siteName,
            url: new URL("/", `${siteOrigin}/`).href,
            applicationCategory: "BusinessApplication",
            operatingSystem: "Web",
            description: defaultDescription,
          },
        ],
      });
    } else {
      schema?.remove();
    }
  }, [pathname]);

  return null;
}

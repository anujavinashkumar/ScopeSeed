import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const publicPaths = ["/", "/how-it-works", "/examples", "/download", "/help"];
const configuredSiteUrl =
  process.env.VITE_SITE_URL || process.env.RENDER_EXTERNAL_URL;
let siteOrigin;

if (configuredSiteUrl) {
  let siteUrl;
  try {
    siteUrl = new URL(configuredSiteUrl);
  } catch {
    throw new Error("VITE_SITE_URL must be a valid absolute URL.");
  }
  if (!["http:", "https:"].includes(siteUrl.protocol)) {
    throw new Error("VITE_SITE_URL must use HTTP or HTTPS.");
  }
  siteOrigin = siteUrl.origin;
}

const sitemapLine = siteOrigin ? `Sitemap: ${siteOrigin}/sitemap.xml\n` : "";
await writeFile(
  resolve("dist", "robots.txt"),
  `User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /health\n${sitemapLine}`,
);

if (siteOrigin) {
  const urls = publicPaths
    .map((path) => `  <url>\n    <loc>${siteOrigin}${path}</loc>\n  </url>`)
    .join("\n");
  await writeFile(
    resolve("dist", "sitemap.xml"),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
  );
}

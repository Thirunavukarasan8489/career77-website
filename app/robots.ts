import type { MetadataRoute } from "next";
import { PORTAL_PREFIXES, SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", ...PORTAL_PREFIXES.map((p) => `/${p}`), "/login", "/verify"] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}

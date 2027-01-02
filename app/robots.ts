import type { MetadataRoute } from "next";
import { candidatePath, SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", candidatePath(), "/login", "/verify"] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}

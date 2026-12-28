import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

const pages = ["", "/how-it-works", "/features", "/pricing", "/about", "/contact", "/faq", "/privacy-policy", "/terms"];

export default function sitemap(): MetadataRoute.Sitemap {
  return pages.map((p) => ({ url: `${SITE_URL}${p}`, changeFrequency: "monthly", priority: p === "" ? 1 : 0.7 }));
}

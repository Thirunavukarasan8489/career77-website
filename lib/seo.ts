import type { Metadata } from "next";
import { SITE_NAME } from "./site";

/** Unique title, description, canonical and Open Graph tags for one public page. */
export function pageMeta(path: string, title: string, description: string): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { type: "website", siteName: SITE_NAME, locale: "en_IN", url: path, title: `${title} | ${SITE_NAME}`, description },
    twitter: { card: "summary_large_image", title: `${title} | ${SITE_NAME}`, description },
  };
}

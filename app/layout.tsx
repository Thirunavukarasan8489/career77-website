import type { Metadata, Viewport } from "next";
import { Source_Sans_3 } from "next/font/google";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { THEME_SCRIPT } from "@/lib/theme-script";
import "./globals.css";

const heading = Source_Sans_3({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-source-sans",
  display: "swap",
});

const TITLE = "Career77 — AI interview coach and resume guide";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: TITLE, template: `%s | ${SITE_NAME}` },
  description:
    "Practise real interviews with an AI coach in voice or text, improve your resume without invented facts, and close skill gaps with a personal roadmap.",
  applicationName: SITE_NAME,
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "en_IN",
    title: TITLE,
    description: "AI mock interviews, resume guidance and skill roadmaps for job seekers in India.",
  },
  twitter: { card: "summary_large_image" },
  robots: { index: true, follow: true },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F5F9F8" },
    { media: "(prefers-color-scheme: dark)", color: "#0E1718" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" className={heading.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="bg-surface font-sans text-text antialiased">{children}</body>
    </html>
  );
}

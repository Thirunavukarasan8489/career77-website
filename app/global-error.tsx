"use client";

import "./globals.css";

/** Replaces the whole page when the root layout itself fails, so it uses nothing else from the app. */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en-IN">
      <body className="grid min-h-dvh place-items-center bg-surface px-5 text-center font-sans text-text">
        <main>
          <title>Something went wrong | Career77</title>
          <h1 className="text-[44px] font-extrabold leading-none">Something went wrong.</h1>
          <p className="mt-5 text-text-var">Please try again in a moment.</p>
          <button type="button" onClick={() => retry()} className="mt-8 min-h-14 rounded-chip bg-primary px-7 text-[17px] font-bold text-on-primary">Try again</button>
        </main>
      </body>
    </html>
  );
}

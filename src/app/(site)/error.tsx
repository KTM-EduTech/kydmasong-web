"use client"; // Error boundaries must be Client Components
import Link from "next/link";
import { useEffect } from "react";

/**
 * Shown instead of a page's content if something on it fails unexpectedly.
 * The site header and footer (from the layout) stay in place.
 */
export default function SiteError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    // The digest matches the server log entry; no details are shown to visitors.
    console.error("Page error", error.digest ?? "");
  }, [error]);
  return (
    <section className="container-site flex min-h-[50vh] flex-col items-center justify-center py-24 text-center">
      <h1 className="h2">Something went wrong on this page</h1>
      <p className="mt-4 max-w-lg text-lg text-muted">Please try again. If it keeps happening, the homepage and the other pages still work.</p>
      <div className="mt-9 flex flex-wrap justify-center gap-3">
        <button type="button" onClick={() => retry()} className="inline-flex items-center gap-2 rounded-full bg-gold px-6 py-3.5 font-semibold text-navy">
          Try again
        </button>
        <Link href="/" className="inline-flex items-center gap-2 rounded-full border border-line px-6 py-3.5 font-semibold">
          Go to the homepage
        </Link>
      </div>
    </section>
  );
}

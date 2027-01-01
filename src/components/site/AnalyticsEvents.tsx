"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { contentView, linkEvent, track } from "@/lib/analytics";

/** Sends the site's GA4 custom events (see src/lib/analytics.ts). Renders nothing. */
export function AnalyticsEvents() {
  const path = usePathname();

  useEffect(() => {
    const view = contentView(path);
    if (!view) return;
    // GoogleAnalytics defines gtag just after hydration, so the first page waits for it briefly.
    let tries = 0;
    const timer = window.setInterval(() => {
      const ready = "gtag" in window;
      if (ready) track(view.name, view.params);
      if (ready || ++tries >= 20) window.clearInterval(timer);
    }, 250);
    return () => window.clearInterval(timer);
  }, [path]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const anchor = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      // <main> first: project pages have their own <header> inside it.
      const region = anchor.closest("main") ? "content" : anchor.closest("footer") ? "footer" : "header";
      const hit = linkEvent(anchor.href, window.location.pathname, window.location.origin, region);
      if (hit) track(hit.name, hit.params);
    };
    // Capture phase: runs before Next.js changes the page.
    window.addEventListener("click", onClick, true);
    return () => window.removeEventListener("click", onClick, true);
  }, []);

  return null;
}

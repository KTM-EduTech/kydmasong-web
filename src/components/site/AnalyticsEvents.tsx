"use client";

import { useEffect, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { contentView, linkEvent, track } from "@/lib/analytics";
import { isAnalyticsRunning, subscribe } from "@/lib/consent";

/** Sends the site's GA4 custom events (see src/lib/analytics.ts). Renders nothing. */
export function AnalyticsEvents() {
  const path = usePathname();
  const running = useSyncExternalStore(subscribe, isAnalyticsRunning, () => false);

  // Waits for consent: when it is given, the page being read counts too.
  useEffect(() => {
    const view = running ? contentView(path) : null;
    if (view) track(view.name, view.params);
  }, [path, running]);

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

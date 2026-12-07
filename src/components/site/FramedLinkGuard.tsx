"use client";

import { useEffect } from "react";
import { isEmbeddablePath } from "@/lib/frame-ancestors";

/**
 * When this site is shown inside a frame (for example in RespoTester), links to pages that are not on the
 * embedding allowlist open in a new tab instead of inside the frame.
 *
 * Why: the frame-ancestors header is only checked when the browser loads a whole document. Next.js links
 * change pages without a full load, so without this guard a framed approved page could show an unapproved
 * page inside the frame. This is a convenience layer; the response headers remain the real protection.
 *
 * Does nothing when the site is not framed. Renders nothing.
 */
export function FramedLinkGuard() {
  useEffect(() => {
    let framed = false;
    try {
      framed = window.self !== window.top;
    } catch {
      framed = true; // a browser that refuses the comparison is treated as framed
    }
    if (!framed) return;

    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return;
      const target = event.target as Element | null;
      const anchor = target?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor || anchor.hasAttribute("download")) return;

      let url: URL;
      try {
        url = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }
      if (url.origin !== window.location.origin) return; // other websites: unchanged behaviour
      if (isEmbeddablePath(url.pathname)) return; // approved page: stays in the frame
      if (url.pathname === window.location.pathname && url.hash) return; // in-page anchor (#section)

      event.preventDefault(); // Next.js <Link> skips clicks that are already prevented
      window.open(url.href, "_blank", "noopener,noreferrer");
    };

    // Capture phase on window: runs before React's and Next.js's own click handlers.
    window.addEventListener("click", onClick, true);
    return () => window.removeEventListener("click", onClick, true);
  }, []);

  return null;
}

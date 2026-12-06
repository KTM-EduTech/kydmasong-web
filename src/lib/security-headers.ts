/**
 * Security headers for every response (used by next.config.ts while the site is built).
 *
 * Framing ("who may show this site inside an <iframe>"):
 *  - Public pages: this site itself, plus the exact origins in FRAME_ANCESTOR_ORIGINS (e.g. Kyd's responsive
 *    preview/tester tool). X-Frame-Options cannot name other sites, so it is dropped on public pages when
 *    an origin is listed; modern browsers follow the CSP frame-ancestors rule instead.
 *  - /admin and /api: only this site, always ('self' + X-Frame-Options). This protects the signed-in CMS
 *    from clickjacking, even if the public list grows.
 *  - With FRAME_ANCESTOR_ORIGINS empty, public pages get exactly the same framing headers as the admin.
 *
 * Keep this file free of app imports other than frame-hosts.ts: next.config.ts reads it during the build.
 */
import { frameSrcDirective } from "./frame-hosts";

/** Exact origins (scheme + host [+ port]) allowed to show PUBLIC pages in a frame. No paths, no wildcards. */
export const FRAME_ANCESTOR_ORIGINS: readonly string[] = [];

/** https only, a real host name (with a dot), no path, query, wildcard or credentials. */
export function isValidAncestorOrigin(origin: string): boolean {
  let u: URL;
  try {
    u = new URL(origin);
  } catch {
    return false;
  }
  return (
    u.protocol === "https:" &&
    u.origin === origin &&
    !origin.includes("*") &&
    u.hostname.includes(".") &&
    !/^\d+\.\d+\.\d+\.\d+$/.test(u.hostname) &&
    !u.username &&
    !u.password
  );
}

type Header = { key: string; value: string };

export function buildSecurityHeaders({
  supabaseHost,
  isDev,
  frameAncestors = FRAME_ANCESTOR_ORIGINS,
}: {
  supabaseHost: string;
  isDev: boolean;
  frameAncestors?: readonly string[];
}): { publicHeaders: Header[]; strictHeaders: Header[] } {
  const bad = frameAncestors.filter((o) => !isValidAncestorOrigin(o));
  if (bad.length) throw new Error(`FRAME_ANCESTOR_ORIGINS contains invalid origins: ${bad.join(", ")} (use e.g. https://tool.example.com)`);
  const csp = (ancestors: string) =>
    [
      "default-src 'self'",
      `script-src 'self' 'unsafe-inline' https://www.google.com https://www.gstatic.com${isDev ? " 'unsafe-eval'" : ""}`,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https:",
      "font-src 'self' data:",
      `connect-src 'self' https://${supabaseHost} wss://${supabaseHost}`,
      // Frames this site shows: only the trusted hosts in frame-hosts.ts.
      frameSrcDirective(),
      ancestors,
      "base-uri 'self'",
      "form-action 'self'",
      "object-src 'none'",
    ].join("; ");
  const common: Header[] = [
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  ];
  const strict: Header[] = [{ key: "Content-Security-Policy", value: csp("frame-ancestors 'self'") }, { key: "X-Frame-Options", value: "SAMEORIGIN" }];
  const publicFraming: Header[] = frameAncestors.length
    ? [{ key: "Content-Security-Policy", value: csp(`frame-ancestors 'self' ${frameAncestors.join(" ")}`) }]
    : strict;
  return { publicHeaders: [...publicFraming, ...common], strictHeaders: [...strict, ...common] };
}

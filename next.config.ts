import { frameSrcDirective } from "./src/lib/frame-hosts";
import {
  EMBEDDABLE_PATHS,
  assertFrameAncestorConfig,
  embeddableFrameAncestors,
  strictHeaderSource,
} from "./src/lib/frame-ancestors";
import type { NextConfig } from "next";

// Stops the build if the embedding allowlist contains anything unsafe or malformed.
assertFrameAncestorConfig();

const supabaseHost = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").hostname;
  } catch {
    return "placeholder.supabase.co";
  }
})();

const isDev = process.env.NODE_ENV !== "production";
const cspWith = (frameAncestors: string) => [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' https://www.google.com https://www.gstatic.com https://www.googletagmanager.com${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  `connect-src 'self' https://${supabaseHost} wss://${supabaseHost} https://www.googletagmanager.com https://*.google-analytics.com https://*.google.com`,
  // Frames: only the trusted hosts in src/lib/frame-hosts.ts (Settings can switch them on or off, never add others).
  frameSrcDirective(),
  // Who may frame this page: see src/lib/frame-ancestors.ts.
  frameAncestors,
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const commonHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

// Every page except the approved ones: only this site may frame it (unchanged from before).
const strictHeaders = [
  { key: "Content-Security-Policy", value: cspWith("frame-ancestors 'self'") },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  ...commonHeaders,
];

// Approved public pages: this site plus the exact origins in EMBED_ANCESTORS. No X-Frame-Options, which
// cannot name another origin and would contradict the CSP (browsers ignore it when frame-ancestors is set).
const embeddableHeaders = [
  { key: "Content-Security-Policy", value: cspWith(embeddableFrameAncestors()) },
  ...commonHeaders,
];

const nextConfig: NextConfig = {
  // The classic caching model (fetch tags + updateTag) keeps the public site
  // static while letting CMS saves refresh it instantly.
  cacheComponents: false,
  // The admin-only user guide files (screenshots, PDF, EPUB) are read from disk by this route.
  outputFileTracingIncludes: {
    "/admin/help-files/**": ["./docs/user-guide/dist/**/*"],
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: supabaseHost },
      { protocol: "https", hostname: "ik.imagekit.io" },
      { protocol: "https", hostname: "d1yei2z3i6k35z.cloudfront.net" },
    ],
  },
  async headers() {
    return [
      // Exactly one of these two groups matches any path, so no header is set twice.
      { source: strictHeaderSource(), headers: strictHeaders },
      ...EMBEDDABLE_PATHS.map((source) => ({ source, headers: embeddableHeaders })),
      { source: "/admin/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

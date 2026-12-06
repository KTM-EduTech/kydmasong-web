import { buildSecurityHeaders } from "./src/lib/security-headers";
import type { NextConfig } from "next";

const supabaseHost = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").hostname;
  } catch {
    return "placeholder.supabase.co";
  }
})();

const isDev = process.env.NODE_ENV !== "production";
// Public pages may be framed by the origins in src/lib/security-headers.ts; /admin and /api never.
const { publicHeaders, strictHeaders } = buildSecurityHeaders({ supabaseHost, isDev });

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
      // Later rules override earlier ones for the same header, so /admin and /api always end up strict.
      { source: "/:path*", headers: publicHeaders },
      { source: "/admin/:path*", headers: [...strictHeaders, { key: "X-Robots-Tag", value: "noindex, nofollow" }] },
      { source: "/admin", headers: [...strictHeaders, { key: "X-Robots-Tag", value: "noindex, nofollow" }] },
      { source: "/api/:path*", headers: strictHeaders },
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

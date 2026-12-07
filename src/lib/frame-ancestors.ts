/**
 * Which other websites may show pages of this site in a frame, and which pages they may show.
 *
 * This is the reverse of frame-hosts.ts (the sites *this* site may frame). next.config.ts reads both
 * lists to build the response headers, so the browser itself enforces them:
 *
 * - Pages listed in EMBEDDABLE_PATHS send `frame-ancestors 'self' <EMBED_ANCESTORS>` and no
 *   X-Frame-Options (the two would contradict each other).
 * - Every other address, including /admin, /api, 404 pages, new CMS pages, the contact page, legal pages,
 *   and any variant spelling of an approved path (capitals, encoded characters, a trailing slash),
 *   keeps `frame-ancestors 'self'` plus `X-Frame-Options: SAMEORIGIN`.
 *
 * Paths are matched exactly: a new project or blog post is NOT embeddable until it is added here.
 * Adding an origin or a path is a reviewed code change: edit this file, run `npm run test:frames`,
 * and open a pull request.
 *
 * Keep this file free of imports: next.config.ts and the browser (FramedLinkGuard) both read it.
 */

/** Exact origins allowed to frame the pages below. No wildcards, no shared hosts such as *.vercel.app. */
export const EMBED_ANCESTORS = ["https://responsive.ktmedu.dev"] as const;

/** Exact, lower-case paths (no trailing slash, no query) that EMBED_ANCESTORS may frame. Approved by Kyd, 8 Dec 2026. */
export const EMBEDDABLE_PATHS = [
  "/",
  "/about",
  "/mission-and-vision",
  "/skills",
  "/services",
  "/resources",
  "/education",
  "/work-experience",
  "/publications",
  "/projects",
  "/projects/ktm-edutech",
  "/projects/repo-tester",
  "/projects/interactive-anatomy",
  "/projects/ict-click-digital-media-educators",
  "/projects/ict-click-digital-media-learners",
  "/projects/pbiss-student-collection-system",
  "/projects/pbiss-house-point-system",
  "/projects/ktm-edutech-c-spinner",
  "/projects/ktm-eduplatform",
  "/blog",
  "/blog/new-tools-for-google-sites-making-website-creation-easier-smarter-and-more-creative",
] as const;

/** Paths that must never be embeddable, whatever is added above (checked at build time and in tests). */
const NEVER_EMBEDDABLE = /^\/(admin|api|contact-us|privacy-policy|terms-and-conditions|cookie-policy|site-map|siteskit|_next)(\/|$)/;

const PATH_SHAPE = /^\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)*)?$/;
const ORIGIN_SHAPE = /^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)+$/;

/** Throws if either list contains something unsafe or malformed. Called by next.config.ts at build time. */
export function assertFrameAncestorConfig(): void {
  for (const o of EMBED_ANCESTORS) {
    if (!ORIGIN_SHAPE.test(o)) throw new Error(`frame-ancestors: "${o}" is not an exact https origin.`);
  }
  const seen = new Set<string>();
  for (const p of EMBEDDABLE_PATHS) {
    if (!PATH_SHAPE.test(p)) throw new Error(`frame-ancestors: "${p}" is not an exact lower-case path.`);
    if (NEVER_EMBEDDABLE.test(p)) throw new Error(`frame-ancestors: "${p}" must never be embeddable.`);
    if (seen.has(p)) throw new Error(`frame-ancestors: "${p}" is listed twice.`);
    seen.add(p);
  }
}

/** True only for an exact approved path. Used by FramedLinkGuard and the tests. */
export function isEmbeddablePath(pathname: string): boolean {
  return (EMBEDDABLE_PATHS as readonly string[]).includes(pathname);
}

/** The frame-ancestors directive for approved pages: "frame-ancestors 'self' https://responsive.ktmedu.dev". */
export function embeddableFrameAncestors(): string {
  return `frame-ancestors 'self' ${EMBED_ANCESTORS.join(" ")}`;
}

/**
 * next.config.ts `source` patterns.
 * - strictSource: every path EXCEPT the approved ones (they get the full strict headers).
 * - each approved path is matched on its own (they get the relaxed CSP).
 * The negative look-ahead lists the approved paths without their leading "/" ("" is the homepage).
 */
export function strictHeaderSource(): string {
  // Paths only contain a-z, 0-9, "-" and "/" (assertFrameAncestorConfig), none of which is special here.
  const alternatives = EMBEDDABLE_PATHS.map((p) => p.slice(1));
  // "/?" keeps trailing-slash spellings (which Next.js redirects) in the same group as the approved path,
  // so exactly one group ever matches a given path.
  return `/:path((?!(?:${alternatives.join("|")})/?$).*)`;
}

/**
 * The only websites this site may ever show in a frame.
 *
 * This list builds the Content-Security-Policy `frame-src` header (next.config.ts), so the browser itself
 * refuses any other site. The approved list in Settings → Embedded websites can only switch these hosts on or
 * off; a host that is not listed here cannot be approved there. Adding a host is a reviewed code change.
 *
 * Keep this file free of imports: next.config.ts reads it while the site is being built.
 */
export const FRAME_ALLOWED_HOSTS = [
  "www.google.com", // Google Maps
  "sites.google.com",
  "docs.google.com",
  "drive.google.com",
  "calendar.google.com",
  "www.youtube-nocookie.com",
  "www.youtube.com",
  "read.bookcreator.com",
] as const;

export function isFrameAllowedHost(host: string): boolean {
  return (FRAME_ALLOWED_HOSTS as readonly string[]).includes(host);
}

/** The CSP directive, e.g. "frame-src https://www.google.com https://sites.google.com …". */
export function frameSrcDirective(): string {
  return `frame-src ${FRAME_ALLOWED_HOSTS.map((h) => `https://${h}`).join(" ")}`;
}

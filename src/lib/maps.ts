/**
 * Google Maps links → embeddable frame URLs.
 *
 * Editors paste whatever Google Maps gives them: an "Embed a map" link (/maps/embed?pb=…), a place
 * link (/maps/place/Name/@lat,lng,15z), a search link (/maps/search/…, /maps?q=…) or a bare
 * coordinates link (/maps/@lat,lng,12z). Every result is a https://www.google.com/maps… URL, so the
 * Content-Security-Policy and the frame sandbox stay exactly as they are.
 *
 * Short share links (maps.app.goo.gl, goo.gl/maps) only redirect to a place link. Resolving them
 * would mean the server following an unknown redirect, so they are refused with a clear message.
 */

const GOOGLE_HOST = /^(www\.|maps\.)?google\.(com|[a-z]{2}|com?\.[a-z]{2})$/;
const SHORT_HOSTS = new Set(["maps.app.goo.gl", "goo.gl"]);

export const SHORT_MAP_LINK_MESSAGE =
  "Short Google Maps share links (maps.app.goo.gl) can't be embedded. Open the link, then copy the full address from the browser bar, or use Share → Embed a map → copy the link inside src=\"…\".";

function clampZoom(z: number | null): number {
  if (z === null || !Number.isFinite(z)) return 14;
  return Math.min(Math.max(Math.round(z), 1), 21);
}

/** A frame URL that shows a search or coordinates. */
export function mapsEmbedForQuery(query: string, zoom?: number | null): string {
  return `https://www.google.com/maps?q=${encodeURIComponent(query)}&z=${clampZoom(zoom ?? null)}&output=embed`;
}

export function mapsEmbedForCoords(lat: number, lng: number, zoom = 12): string {
  return `https://www.google.com/maps?q=${lat},${lng}&z=${clampZoom(zoom)}&output=embed`;
}

/** "Open in Google Maps" link for a search name, or coordinates when there is no name. */
export function mapsOpenLink(query: string, lat?: number | null, lng?: number | null): string {
  if (query.trim()) return `https://maps.google.com/?q=${encodeURIComponent(query.trim())}`;
  if (typeof lat === "number" && typeof lng === "number") return `https://maps.google.com/?q=${lat},${lng}`;
  return "";
}

export function isShortMapLink(raw: string): boolean {
  try {
    const u = new URL(raw);
    return SHORT_HOSTS.has(u.hostname) && (u.hostname === "maps.app.goo.gl" || u.pathname.startsWith("/maps"));
  } catch {
    return false;
  }
}

/** Returns an embeddable URL for any ordinary Google Maps link, or null if it isn't one. */
export function googleMapsEmbedUrl(raw: string): string | null {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return null;
  }
  if (u.protocol !== "https:" || !GOOGLE_HOST.test(u.hostname)) return null;
  const path = u.pathname;
  const isMapsHost = u.hostname.startsWith("maps.");
  if (!path.startsWith("/maps") && !(isMapsHost && (path === "/" || path === ""))) return null;

  // 1. Already an "Embed a map" link: keep its parameters, normalise the host.
  if (path.startsWith("/maps/embed")) {
    return u.hostname === "www.google.com" ? u.toString() : `https://www.google.com${path}${u.search}`;
  }

  // Zoom and centre from "@lat,lng,15z" when present.
  const at = path.match(/@(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)(?:,(\d{1,2}(?:\.\d+)?)z)?/);
  const zoom = at?.[3] ? Number(at[3]) : null;

  // 2. Place or search link: /maps/place/<name>/… or /maps/search/<query>/…
  const named = path.match(/^\/maps\/(?:place|search)\/([^/@]+)/);
  if (named) {
    const name = decodeURIComponent(named[1].replace(/\+/g, " ")).trim();
    if (name) return mapsEmbedForQuery(name, zoom);
  }

  // 3. ?q= or ?query= search.
  const q = u.searchParams.get("q") ?? u.searchParams.get("query");
  if (q && q.trim()) return mapsEmbedForQuery(q.trim(), zoom ?? (u.searchParams.get("z") ? Number(u.searchParams.get("z")) : null));

  // 4. Bare coordinates: /maps/@lat,lng,12z
  if (at) {
    const lat = Number(at[1]);
    const lng = Number(at[2]);
    if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return mapsEmbedForCoords(lat, lng, zoom ?? 14);
  }
  return null;
}

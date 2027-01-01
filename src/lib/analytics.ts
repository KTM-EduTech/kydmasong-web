// GA4 custom events. GA4's enhanced measurement already records page views, scrolls, outbound clicks and
// file downloads, so nothing here repeats those. Never pass anything a visitor typed.

import { isAnalyticsRunning } from "@/lib/consent";

type EventParams = Record<string, string>;
export type AnalyticsEvent = { name: string; params: EventParams };
type Region = "header" | "footer" | "content";

/** Sends an event only while GA4 is running, which needs the visitor's consent. Otherwise does nothing. */
export function track(name: string, params: EventParams = {}): void {
  if (!isAnalyticsRunning()) return;
  const gtag = (window as Window & { gtag?: (...args: unknown[]) => void }).gtag;
  gtag?.("event", name, params);
}

/** The educational content or service page a path belongs to, or null for other pages. */
export function contentView(path: string): AnalyticsEvent | null {
  const detail = /^\/(projects|blog)\/([^/]+)\/?$/.exec(path);
  if (detail) return { name: "view_content", params: { content_type: detail[1] === "blog" ? "article" : "project", content_id: detail[2] } };
  if (/^\/(resources|siteskit|services)\/?$/.test(path)) return { name: "view_content", params: { content_type: "section", content_id: path.replaceAll("/", "") } };
  return null;
}

/** The event for a clicked link, or null when it is not one we measure. */
export function linkEvent(href: string, pagePath: string, origin: string, region: Region): AnalyticsEvent | null {
  let url: URL;
  try {
    url = new URL(href, origin);
  } catch {
    return null;
  }
  // The address itself is never sent for email or phone links.
  if (url.protocol === "mailto:" || url.protocol === "tel:") {
    return { name: "contact_click", params: { contact_method: url.protocol === "tel:" ? "phone" : "email", link_location: region } };
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (url.origin === origin) {
    if (url.pathname === "/contact-us" && pagePath !== "/contact-us") return { name: "contact_click", params: { contact_method: "form_page", link_location: region } };
    if (region !== "content" && url.pathname !== pagePath) return { name: "navigation_click", params: { link_location: region, destination: url.pathname } };
    return null;
  }
  const project = /^\/projects\/([^/]+)\/?$/.exec(pagePath);
  if (project && region === "content") return { name: "project_launch", params: { content_id: project[1], link_domain: url.hostname } };
  return null;
}

import type { Metadata } from "next";
import type { SiteSettings } from "@/lib/settings";
import { OG_LOCALE } from "./identity";

type OpenGraph = NonNullable<Metadata["openGraph"]>;

/**
 * Site-wide Open Graph values. A page's openGraph replaces the root one rather than merging with it, so pages
 * build theirs with this helper to keep siteName, locale and the fallback share image.
 */
export function siteOpenGraph(s: SiteSettings, page: OpenGraph = {}): OpenGraph {
  const images = page.images ?? (s.seo_og_image_url ? [s.seo_og_image_url] : undefined);
  return { type: "website", siteName: s.site_name, locale: OG_LOCALE, ...page, images } as OpenGraph;
}

/** Large-image cards. Title, description and image are filled in from Open Graph by Next.js. */
export const TWITTER_CARD: NonNullable<Metadata["twitter"]> = { card: "summary_large_image" };

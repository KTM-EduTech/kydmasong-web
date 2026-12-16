import type { SiteSettings } from "@/lib/settings";
import { BRAND, CONTENT_LANGUAGE, OWNER, SITE_HOME, SOCIAL_PROFILES } from "./identity";

const PERSON_ID = `${SITE_HOME}#person`;
const ORG_ID = `${SITE_HOME}#organization`;
const WEBSITE_ID = `${SITE_HOME}#website`;

/** Person, Organization and WebSite in one schema.org graph, linked by @id. */
export function siteStructuredData(s: Pick<SiteSettings, "site_name" | "seo_default_description" | "logo_url">) {
  const person = {
    "@type": "Person",
    "@id": PERSON_ID,
    name: OWNER.name,
    url: OWNER.url,
    jobTitle: [...OWNER.jobTitle],
    sameAs: [...SOCIAL_PROFILES],
  };
  const organization: Record<string, unknown> = {
    "@type": "Organization",
    "@id": ORG_ID,
    name: BRAND.name,
    url: SITE_HOME,
    founder: { "@id": PERSON_ID },
    sameAs: [...SOCIAL_PROFILES],
  };
  if (s.logo_url) organization.logo = s.logo_url;
  const website: Record<string, unknown> = {
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    url: SITE_HOME,
    name: s.site_name || BRAND.name,
    inLanguage: CONTENT_LANGUAGE,
    author: { "@id": PERSON_ID },
    creator: { "@id": PERSON_ID },
    publisher: { "@id": PERSON_ID },
  };
  if (s.seo_default_description) website.description = s.seo_default_description;
  return { "@context": "https://schema.org", "@graph": [person, organization, website] };
}

/** Safe for a <script type="application/ld+json">: no "<" can close the tag early. */
export function jsonLdString(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

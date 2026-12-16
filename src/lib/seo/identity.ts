// Owner and brand details used in metadata, structured data (JSON-LD) and social cards.
// Kyd's rule (16 Dec 2026): always use his full name, linked to the canonical home page, and the
// @KTMEduTech profiles below (no TikTok). Change them here, not page by page.

/** The production site. Structured data and attribution always point here, even on previews. */
export const SITE_ORIGIN = "https://www.kydmasong.net";
export const SITE_HOME = `${SITE_ORIGIN}/`;

export const OWNER = {
  name: "Kyd Tantano Masong",
  url: SITE_HOME,
  /** Roles as the site's own About text states them. */
  jobTitle: ["Computer Science Teacher", "Full-Stack Web Developer"],
} as const;

export const BRAND = { name: "KTM EduTech", handle: "@KTMEduTech" } as const;

/** Official profiles (schema.org sameAs). TikTok is deliberately not listed. */
export const SOCIAL_PROFILES = [
  "https://www.instagram.com/KTMEduTech/",
  "https://www.facebook.com/KTMEduTech/",
  "https://www.youtube.com/@KTMEduTech",
  "https://github.com/KTM-EduTech",
  "https://www.linkedin.com/in/ktmedutech/",
] as const;

/** Open Graph locale and schema.org inLanguage (British English). */
export const OG_LOCALE = "en_GB";
export const CONTENT_LANGUAGE = "en-GB";

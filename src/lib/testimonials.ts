/** Testimonials section: reading the saved items and deciding which ones may be shown. Pure, so it can be tested. */

/** Where a testimonial came from. "none" stays first: items saved before this option existed show no source. */
export const TESTIMONIAL_SOURCES = [
  { value: "none", label: "Don't show a source" },
  { value: "direct", label: "Written feedback", display: "Written feedback" },
  { value: "email", label: "Email", display: "Email" },
  { value: "google", label: "Google review", display: "Google review" },
  { value: "linkedin", label: "LinkedIn recommendation", display: "LinkedIn recommendation" },
  { value: "facebook", label: "Facebook recommendation", display: "Facebook recommendation" },
  { value: "other", label: "Other (name it below)" },
] as const;

export type Testimonial = {
  quote: string;
  name: string;
  role: string;
  affiliation: string;
  photoId: string;
  source: string;
  sourceUrl: string;
  date: string;
  /** Why visitors can't see it (draft preview only); null = public. */
  withheld: "permission" | "hidden" | null;
};

/**
 * Testimonials to show. Visitors only ever get quotes with permission that are not hidden;
 * `includeWithheld` is for the admin's draft preview. A quote without a name is never shown.
 */
export function readTestimonials(raw: unknown, includeWithheld = false): Testimonial[] {
  if (!Array.isArray(raw)) return [];
  const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  return raw
    .filter((i): i is Record<string, unknown> => Boolean(i) && typeof i === "object" && !Array.isArray(i))
    .map((i): Testimonial => {
      const known = TESTIMONIAL_SOURCES.find((s) => s.value === i.source);
      const url = text(i.source_url);
      return {
        // The card adds its own quotation marks, so a pasted pair is removed.
        quote: text(i.quote).replace(/^["“]([\s\S]*)["”]$/, "$1").trim(),
        name: text(i.name),
        role: text(i.role),
        affiliation: text(i.affiliation),
        photoId: text(i.photo_id),
        source: known?.value === "other" ? text(i.source_name) : known && "display" in known ? known.display : "",
        sourceUrl: /^https:\/\//.test(url) ? url : "",
        date: text(i.date),
        withheld: i.permission !== true ? "permission" : i.hidden === true ? "hidden" : null,
      };
    })
    .filter((t) => t.quote && t.name && (!t.withheld || includeWithheld));
}

/** "Ada Mary Lovelace" → "AL", for cards without a photograph. */
export function initials(name: string): string {
  const words = name.split(/\s+/).filter((w) => /^\p{L}/u.test(w));
  const letters = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return letters.map((w) => Array.from(w)[0].toUpperCase()).join("");
}

/**
 * Appearance settings shared by every section ("Appearance" panel in the page editor).
 *
 * Stored as an optional `style` object inside a section's existing `data` JSON, so no database change
 * is needed. A section without `style` (every section saved before this existed) renders exactly as
 * before: every option's first value means "as designed".
 */
import type { Field } from "./sections";

export const STYLE_FIELDS: Field[] = [
  {
    key: "background",
    label: "Background",
    type: "select",
    options: [
      { value: "default", label: "As designed (no change)" },
      { value: "soft", label: "Soft grey" },
      { value: "white", label: "White (card colour)" },
      { value: "gold", label: "Light gold tint" },
      { value: "navy", label: "Navy (light text)" },
      { value: "image", label: "Image with navy overlay (light text)" },
    ],
  },
  { key: "background_image_id", label: "Background image", type: "media", showIf: { key: "background", equals: ["image"] } },
  {
    key: "overlay",
    label: "Overlay strength",
    type: "select",
    help: "Stronger overlays keep text readable on busy pictures.",
    showIf: { key: "background", equals: ["image"] },
    options: [
      { value: "strong", label: "Strong (recommended)" },
      { value: "medium", label: "Medium" },
    ],
  },
  {
    key: "space_top",
    label: "Space above",
    type: "select",
    options: [
      { value: "default", label: "As designed" },
      { value: "none", label: "None" },
      { value: "sm", label: "Small" },
      { value: "md", label: "Medium" },
      { value: "lg", label: "Large" },
      { value: "xl", label: "Extra large" },
    ],
  },
  {
    key: "space_bottom",
    label: "Space below",
    type: "select",
    options: [
      { value: "default", label: "As designed" },
      { value: "none", label: "None" },
      { value: "sm", label: "Small" },
      { value: "md", label: "Medium" },
      { value: "lg", label: "Large" },
      { value: "xl", label: "Extra large" },
    ],
  },
  {
    key: "width",
    label: "Content width",
    type: "select",
    options: [
      { value: "default", label: "As designed" },
      { value: "narrow", label: "Narrow (reading width)" },
      { value: "medium", label: "Medium" },
      { value: "wide", label: "Wide" },
    ],
  },
  {
    key: "align",
    label: "Text alignment",
    type: "select",
    options: [
      { value: "default", label: "As designed" },
      { value: "left", label: "Left" },
      { value: "center", label: "Centred" },
    ],
  },
  {
    key: "show_on",
    label: "Show on",
    type: "select",
    options: [
      { value: "all", label: "All screen sizes" },
      { value: "desktop", label: "Tablets and computers only" },
      { value: "mobile", label: "Phones only" },
    ],
  },
  { key: "anchor", label: "Anchor name (optional)", type: "text", max: 40, help: "Lets you link to this section, e.g. 'pricing' → /page#pricing. Lowercase letters, numbers and hyphens." },
];

export type SectionStyle = {
  background: "soft" | "white" | "gold" | "navy" | "image" | null;
  backgroundImage: string | null;
  overlay: "strong" | "medium";
  spaceTop: "none" | "sm" | "md" | "lg" | "xl" | null;
  spaceBottom: "none" | "sm" | "md" | "lg" | "xl" | null;
  width: "narrow" | "medium" | "wide" | null;
  align: "left" | "center" | null;
  showOn: "desktop" | "mobile" | null;
  anchor: string | null;
};

const pick = <T extends string>(v: unknown, allowed: readonly T[]): T | null => (typeof v === "string" && (allowed as readonly string[]).includes(v) ? (v as T) : null);
const SPACES = ["none", "sm", "md", "lg", "xl"] as const;

/** Anchor ids: lowercase letters, digits and hyphens; must start with a letter; max 40. */
export function cleanAnchor(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const a = v.trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
  return /^[a-z][a-z0-9-]*$/.test(a) ? a : null;
}

/** Reads a stored `style` object defensively. Returns null when nothing differs from "as designed". */
export function parseStyle(raw: unknown): SectionStyle | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const background = pick(r.background, ["soft", "white", "gold", "navy", "image"] as const);
  const backgroundImage = typeof r.background_image_id === "string" && r.background_image_id ? r.background_image_id : null;
  const s: SectionStyle = {
    // An image background without an image falls back to navy, so the light text stays readable.
    background: background === "image" && !backgroundImage ? "navy" : background,
    backgroundImage: background === "image" ? backgroundImage : null,
    overlay: r.overlay === "medium" ? "medium" : "strong",
    spaceTop: pick(r.space_top, SPACES),
    spaceBottom: pick(r.space_bottom, SPACES),
    width: pick(r.width, ["narrow", "medium", "wide"] as const),
    align: pick(r.align, ["left", "center"] as const),
    showOn: pick(r.show_on, ["desktop", "mobile"] as const),
    anchor: cleanAnchor(r.anchor),
  };
  const changed = s.background || s.spaceTop || s.spaceBottom || s.width || s.align || s.showOn || s.anchor;
  return changed ? s : null;
}

/** True for backgrounds that switch the section to light text (the dark colour tokens). */
export const isDarkBackground = (s: SectionStyle) => s.background === "navy" || s.background === "image";

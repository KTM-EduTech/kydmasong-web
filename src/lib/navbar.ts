/**
 * Navbar style settings (Admin → Settings → Navbar style).
 *
 * HOW THIS FITS TOGETHER
 * - The DEFAULT look of the navbar and mega menu lives in ONE place: the "Navbar & mega menu tokens"
 *   block in `src/app/globals.css` (CSS custom properties named `--nav-*` and `--mega-*`).
 * - The CMS can OVERRIDE some of those tokens without a code change. Every override is optional:
 *   an empty colour or a `null` number means "use the stylesheet default".
 * - Values are validated here (colours must be #RRGGBB, numbers are whole numbers within a range),
 *   so the CSS built by `navbarCss()` is safe to inline in the page.
 * - No database migration is needed: these settings live inside the existing `site_settings.data`
 *   JSON, under the key `navbar`. Old rows without the key simply get the defaults below.
 *
 * To add a new editable property: add it to `navbarSchema`, map it to a CSS variable in `navbarCss()`,
 * make sure that variable has a default in globals.css, and add a control in the Settings form.
 */
import { z } from "zod";

const hex = z
  .string()
  .trim()
  .regex(/^(#[0-9a-fA-F]{6})?$/)
  .catch("");
const int = (min: number, max: number) => z.number().int().min(min).max(max).nullable().catch(null);

/** Colours that differ between light and dark mode. Empty = stylesheet default. */
const themeColours = z
  .object({
    bg: hex, // bar background once the page is scrolled (and always, if "transparent at top" is off)
    text: hex, // normal link colour
    text_hover: hex, // link colour on hover/focus
    text_active: hex, // link colour for the current page
    hover_bg: hex, // pill behind a hovered link
    accent: hex, // gold accent: active underline, mega menu column rule
    border: hex, // bottom border of the bar and border of dropdown panels
    panel_bg: hex, // dropdown and mega menu panel background
    panel_text: hex, // links inside dropdown / mega menu panels
    panel_text_hover: hex, // panel links on hover/focus and for the current page
    panel_heading: hex, // mega menu column headings
  })
  .catch({ bg: "", text: "", text_hover: "", text_active: "", hover_bg: "", accent: "", border: "", panel_bg: "", panel_text: "", panel_text_hover: "", panel_heading: "" });

export const NAV_POSITIONS = ["sticky", "fixed", "static"] as const;

export const navbarSchema = z
  .object({
    light: themeColours.default({ bg: "", text: "", text_hover: "", text_active: "", hover_bg: "", accent: "", border: "", panel_bg: "", panel_text: "", panel_text_hover: "", panel_heading: "" }),
    dark: themeColours.default({ bg: "", text: "", text_hover: "", text_active: "", hover_bg: "", accent: "", border: "", panel_bg: "", panel_text: "", panel_text_hover: "", panel_heading: "" }),
    /** Opacity of the bar background in % (glass effect needs < 100). */
    bg_opacity: int(0, 100),
    /** Backdrop blur in px (glassmorphism). 0 turns the blur off. */
    blur: int(0, 40),
    font_size: int(13, 20), // px
    font_weight: int(400, 700), // 400, 500, 600 or 700
    height: int(56, 120), // px
    link_padding_x: int(4, 32), // px, left/right padding of each link
    gap: int(0, 32), // px, space between links
    position: z.enum(NAV_POSITIONS).catch("sticky"),
    /** Transparent while the page is at the very top; glass background once scrolled (current behaviour). */
    transparent_at_top: z.boolean().catch(true),
  })
  .catch({
    light: { bg: "", text: "", text_hover: "", text_active: "", hover_bg: "", accent: "", border: "", panel_bg: "", panel_text: "", panel_text_hover: "", panel_heading: "" },
    dark: { bg: "", text: "", text_hover: "", text_active: "", hover_bg: "", accent: "", border: "", panel_bg: "", panel_text: "", panel_text_hover: "", panel_heading: "" },
    bg_opacity: null,
    blur: null,
    font_size: null,
    font_weight: null,
    height: null,
    link_padding_x: null,
    gap: null,
    position: "sticky",
    transparent_at_top: true,
  });

export type NavbarSettings = z.infer<typeof navbarSchema>;
export type NavbarColours = NavbarSettings["light"];

export const NAVBAR_DEFAULTS: NavbarSettings = navbarSchema.parse(undefined);

const COLOUR_VARS: Record<keyof NavbarColours, string> = {
  bg: "--nav-bg",
  text: "--nav-text",
  text_hover: "--nav-text-hover",
  text_active: "--nav-text-active",
  hover_bg: "--nav-hover-bg",
  accent: "--nav-accent",
  border: "--nav-border",
  panel_bg: "--mega-bg",
  panel_text: "--mega-text",
  panel_text_hover: "--mega-text-hover",
  panel_heading: "--mega-heading",
};

const colourDecls = (c: NavbarColours) =>
  (Object.keys(COLOUR_VARS) as (keyof NavbarColours)[])
    .filter((k) => /^#[0-9a-fA-F]{6}$/.test(c[k]))
    .map((k) => `${COLOUR_VARS[k]}:${c[k]}`)
    .join(";");

/**
 * CSS that applies the CMS overrides on top of the globals.css defaults. Returns "" when nothing is
 * overridden. Selectors are more specific than the defaults so they win regardless of stylesheet order.
 */
export function navbarCss(input: unknown): string {
  const n = navbarSchema.parse(input);
  const shared: string[] = [];
  if (n.bg_opacity !== null) shared.push(`--nav-bg-opacity:${n.bg_opacity}%`);
  if (n.blur !== null) shared.push(`--nav-blur:${n.blur}px`);
  if (n.font_size !== null) shared.push(`--nav-font-size:${n.font_size}px`);
  if (n.font_weight !== null) shared.push(`--nav-font-weight:${Math.round(n.font_weight / 100) * 100}`);
  if (n.height !== null) shared.push(`--nav-height:${n.height}px`);
  if (n.link_padding_x !== null) shared.push(`--nav-link-px:${n.link_padding_x}px`);
  if (n.gap !== null) shared.push(`--nav-gap:${n.gap}px`);
  const light = colourDecls(n.light);
  const dark = colourDecls(n.dark);
  let css = "";
  if (shared.length) css += `html:root{${shared.join(";")}}`;
  if (light) css += `html:root:not([data-theme="dark"]){${light}}`;
  if (dark) css += `html:root[data-theme="dark"]{${dark}}`;
  return css;
}

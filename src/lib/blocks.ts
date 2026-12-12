/**
 * Content blocks: the small widgets placed inside a Layout section's columns.
 *
 * A Layout section decides WHERE things go (columns, ratios, alignment); blocks decide WHAT goes
 * there. Adding a block kind = add it here + add a renderer in components/blocks/LayoutBlocks.tsx.
 * Blocks never accept raw HTML or scripts: rich text goes through the site's sanitiser, embeds
 * through the approved-provider list and the fixed frame sandbox.
 */
import type { Field } from "./sections";
import { CODE_LANGUAGE_OPTIONS } from "./code-languages";

export type BlockDef = {
  kind: string;
  name: string;
  description: string;
  fields: Field[];
  defaults: Record<string, unknown>;
};

export const MAX_BLOCKS_PER_COLUMN = 20;

const shapeOptions = [
  { value: "original", label: "Original shape" },
  { value: "16:9", label: "Widescreen 16:9" },
  { value: "4:3", label: "Standard 4:3" },
  { value: "1:1", label: "Square 1:1" },
  { value: "3:4", label: "Portrait 3:4" },
];

export const BLOCK_DEFS: BlockDef[] = [
  {
    kind: "heading",
    name: "Heading",
    description: "A title, with an optional small label above it.",
    fields: [
      { key: "eyebrow", label: "Small label above (optional)", type: "text", max: 60 },
      { key: "text", label: "Heading", type: "text", max: 160 },
      { key: "highlight", label: "Highlighted word(s) (optional)", type: "text", max: 60, help: "Must match part of the heading exactly." },
      {
        key: "size",
        label: "Size",
        type: "select",
        options: [
          { value: "large", label: "Large (section title)" },
          { value: "medium", label: "Medium (sub-heading)" },
          { value: "small", label: "Small" },
        ],
      },
    ],
    defaults: { size: "large" },
  },
  {
    kind: "text",
    name: "Text",
    description: "Formatted text: paragraphs, lists, links.",
    fields: [{ key: "body", label: "Text", type: "richtext" }],
    defaults: {},
  },
  {
    kind: "image",
    name: "Image",
    description: "A picture that can open full size, link somewhere, or do nothing.",
    fields: [
      { key: "media_id", label: "Image", type: "media" },
      { key: "alt", label: "Alternative text (optional)", type: "text", max: 200, help: "Leave empty to use the alt text from the media library." },
      { key: "caption", label: "Caption", type: "text", max: 200 },
      { key: "aspect", label: "Shape", type: "select", options: shapeOptions },
      {
        key: "on_click",
        label: "When clicked",
        type: "select",
        options: [
          { value: "zoom", label: "Open full size (image viewer)" },
          { value: "link", label: "Go to a link" },
          { value: "none", label: "Nothing" },
        ],
      },
      { key: "link_url", label: "Link", type: "url", showIf: { key: "on_click", equals: ["link"] } },
    ],
    defaults: { aspect: "original", on_click: "zoom" },
  },
  {
    kind: "buttons",
    name: "Buttons",
    description: "One to three buttons in a row.",
    fields: [
      {
        key: "items",
        label: "Buttons",
        type: "items",
        itemLabel: "Button",
        help: "Up to three buttons are shown. Each needs a label and a link.",
        fields: [
          { key: "label", label: "Label", type: "text", max: 40 },
          { key: "url", label: "Link", type: "url" },
          {
            key: "style",
            label: "Style",
            type: "select",
            options: [
              { value: "gold", label: "Gold (main action)" },
              { value: "navy", label: "Navy" },
              { value: "outline", label: "Outline" },
            ],
          },
        ],
      },
    ],
    defaults: { items: [{ label: "Find out more", url: "/contact-us", style: "gold" }] },
  },
  {
    kind: "embed",
    name: "Video or embed",
    description: "YouTube, Book Creator or a Google Maps link.",
    fields: [
      { key: "url", label: "Link", type: "url", help: "YouTube, Book Creator, or any full Google Maps link. Short maps.app.goo.gl links can't be embedded." },
      { key: "title", label: "Accessible title", type: "text", max: 120 },
      {
        key: "size",
        label: "Shape",
        type: "select",
        options: [
          { value: "16:9", label: "Widescreen 16:9 (videos)" },
          { value: "4:3", label: "Standard 4:3" },
          { value: "1:1", label: "Square 1:1" },
          { value: "fixed", label: "Fixed height" },
        ],
      },
      { key: "height", label: "Height (px)", type: "number", min: 200, max: 1400, showIf: { key: "size", equals: ["fixed"] } },
    ],
    defaults: { size: "16:9", height: 480 },
  },
  {
    kind: "map",
    name: "Map",
    description: "Your main base or current location from Settings, or any Google Maps link.",
    fields: [
      {
        key: "source",
        label: "Map of",
        type: "select",
        options: [
          { value: "primary", label: "Main base (from Settings)" },
          { value: "current", label: "Current location (from Settings)" },
          { value: "url", label: "A Google Maps link" },
        ],
      },
      { key: "url", label: "Google Maps link", type: "url", showIf: { key: "source", equals: ["url"] } },
      { key: "title", label: "Accessible title (optional)", type: "text", max: 120 },
      { key: "height", label: "Height (px)", type: "number", min: 200, max: 900 },
    ],
    defaults: { source: "primary", height: 360 },
  },
  {
    kind: "code",
    name: "Code",
    description: "Code shown as text to read and copy. It is never run.",
    fields: [
      { key: "language", label: "Language", type: "select", options: CODE_LANGUAGE_OPTIONS },
      { key: "filename", label: "File name (optional)", type: "text", max: 80 },
      { key: "code", label: "Code", type: "code", max: 10000 },
      { key: "line_numbers", label: "Show line numbers", type: "boolean" },
    ],
    defaults: { language: "text", line_numbers: false },
  },
  {
    kind: "list",
    name: "Checklist",
    description: "Short points with an icon.",
    fields: [
      { key: "items", label: "Points", type: "strings" },
      {
        key: "icon",
        label: "Icon",
        type: "select",
        options: [
          { value: "check", label: "Tick" },
          { value: "arrow", label: "Arrow" },
          { value: "dot", label: "Dot" },
        ],
      },
    ],
    defaults: { items: [], icon: "check" },
  },
  {
    kind: "card",
    name: "Card",
    description: "A boxed item: optional picture, title, text and link.",
    fields: [
      { key: "media_id", label: "Image (optional)", type: "media" },
      { key: "aspect", label: "Image shape", type: "select", options: shapeOptions },
      { key: "title", label: "Title", type: "text", max: 120 },
      { key: "text", label: "Text", type: "richtext" },
      { key: "link_label", label: "Link label", type: "text", max: 40 },
      { key: "link_url", label: "Link", type: "url" },
      {
        key: "tone",
        label: "Card style",
        type: "select",
        options: [
          { value: "surface", label: "Standard card (follows light/dark)" },
          { value: "navy", label: "Navy card" },
          { value: "outline", label: "Outline only" },
        ],
      },
    ],
    defaults: { aspect: "16:9", tone: "surface" },
  },
  {
    kind: "quote",
    name: "Quote",
    description: "A short quotation with an optional source.",
    fields: [
      { key: "text", label: "Quote", type: "textarea", max: 500 },
      { key: "attribution", label: "Source (optional)", type: "text", max: 120 },
    ],
    defaults: {},
  },
  {
    kind: "stat",
    name: "Number",
    description: "A large figure with a label, e.g. 10+ years.",
    fields: [
      { key: "value", label: "Figure", type: "text", max: 20, help: "Only use figures you can stand behind." },
      { key: "label", label: "Label", type: "text", max: 80 },
    ],
    defaults: {},
  },
  {
    kind: "spacer",
    name: "Spacer or divider",
    description: "Extra space, optionally with a line.",
    fields: [
      {
        key: "size",
        label: "Space",
        type: "select",
        options: [
          { value: "sm", label: "Small" },
          { value: "md", label: "Medium" },
          { value: "lg", label: "Large" },
        ],
      },
      { key: "line", label: "Show a line", type: "boolean" },
    ],
    defaults: { size: "md", line: false },
  },
];

export const BLOCK_BY_KIND: Record<string, BlockDef> = Object.fromEntries(BLOCK_DEFS.map((b) => [b.kind, b]));

export type Block = { kind: string; [key: string]: unknown };

/** Keeps only well-formed blocks of a known kind, at most MAX_BLOCKS_PER_COLUMN. */
export function cleanBlocks(raw: unknown): Block[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((b): b is Block => !!b && typeof b === "object" && !Array.isArray(b) && typeof (b as Block).kind === "string" && (b as Block).kind in BLOCK_BY_KIND)
    .slice(0, MAX_BLOCKS_PER_COLUMN);
}

/* ------------------------------------------------------------- Layouts */

/** Column presets: value → CSS grid template on wide screens. */
export const LAYOUT_PRESETS: Record<string, { label: string; cols: number; template: string }> = {
  "1": { label: "One column", cols: 1, template: "minmax(0,1fr)" },
  "1-1": { label: "Two equal columns", cols: 2, template: "repeat(2,minmax(0,1fr))" },
  "1-2": { label: "Two columns: narrow + wide (1/3 + 2/3)", cols: 2, template: "minmax(0,1fr) minmax(0,2fr)" },
  "2-1": { label: "Two columns: wide + narrow (2/3 + 1/3)", cols: 2, template: "minmax(0,2fr) minmax(0,1fr)" },
  "2-3": { label: "Two columns: 40% + 60%", cols: 2, template: "minmax(0,2fr) minmax(0,3fr)" },
  "3-2": { label: "Two columns: 60% + 40%", cols: 2, template: "minmax(0,3fr) minmax(0,2fr)" },
  "1-1-1": { label: "Three equal columns", cols: 3, template: "repeat(3,minmax(0,1fr))" },
  "1-2-1": { label: "Three columns: wide centre", cols: 3, template: "minmax(0,1fr) minmax(0,2fr) minmax(0,1fr)" },
  "1-1-1-1": { label: "Four equal columns", cols: 4, template: "repeat(4,minmax(0,1fr))" },
};

export function layoutPreset(v: unknown) {
  return LAYOUT_PRESETS[typeof v === "string" ? v : ""] ?? LAYOUT_PRESETS["1-1"];
}

const presetsWith = (min: number) => Object.entries(LAYOUT_PRESETS).filter(([, p]) => p.cols >= min).map(([k]) => k);

/** Fields of the Layout section (used by sections.ts). */
export function layoutSectionFields(): Field[] {
  return [
    { key: "heading", label: "Section heading (optional)", type: "text", max: 120, help: "Shown above the columns. You can also put Heading blocks inside columns." },
    { key: "intro", label: "Introduction (optional)", type: "textarea", max: 400 },
    { key: "columns", label: "Columns", type: "select", options: Object.entries(LAYOUT_PRESETS).map(([value, p]) => ({ value, label: p.label })) },
    { key: "col1", label: "Column 1", type: "blocks" },
    { key: "col2", label: "Column 2", type: "blocks", showIf: { key: "columns", equals: presetsWith(2) } },
    { key: "col3", label: "Column 3", type: "blocks", showIf: { key: "columns", equals: presetsWith(3) } },
    { key: "col4", label: "Column 4", type: "blocks", showIf: { key: "columns", equals: presetsWith(4) } },
    {
      key: "valign",
      label: "Vertical alignment",
      type: "select",
      options: [
        { value: "top", label: "Top" },
        { value: "center", label: "Centre" },
        { value: "bottom", label: "Bottom" },
        { value: "stretch", label: "Stretch (equal heights)" },
      ],
    },
    {
      key: "gap",
      label: "Space between columns",
      type: "select",
      options: [
        { value: "md", label: "Medium" },
        { value: "sm", label: "Small" },
        { value: "lg", label: "Large" },
      ],
    },
    {
      key: "stack",
      label: "Stack columns below",
      type: "select",
      help: "Below this screen size, columns sit one under another.",
      options: [
        { value: "md", label: "Tablet width (768 px)" },
        { value: "lg", label: "Laptop width (1024 px)" },
        { value: "never", label: "Never (keep columns on phones)" },
      ],
    },
    { key: "reverse_mobile", label: "Reverse column order when stacked", type: "boolean", help: "Useful when the picture is on the right but should come first on phones." },
    {
      key: "column_style",
      label: "Column style",
      type: "select",
      options: [
        { value: "plain", label: "Plain" },
        { value: "card", label: "Each column in a white card" },
        { value: "outline", label: "Each column outlined" },
      ],
    },
  ];
}

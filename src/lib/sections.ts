/**
 * Section registry: one entry per section type. The admin builds its forms
 * from `fields`, and the public site picks a renderer by `type`.
 * Adding a section type = add it here + add a renderer in components/blocks.
 */
import { googleMapsEmbedUrl } from "./maps";
import { layoutSectionFields } from "./blocks";
import { CODE_LANGUAGE_OPTIONS } from "./code-languages";
import { COUNTER_ICONS } from "./counters";
import { TESTIMONIAL_SOURCES } from "./testimonials";


/** Show a field only when another (select) field has one of these values. */
export type ShowIf = { key: string; equals: string[] };

type Base = { key: string; label: string; help?: string; showIf?: ShowIf };
export type Field =
  | (Base & { type: "text"; max?: number; required?: boolean })
  | (Base & { type: "textarea"; max?: number })
  | (Base & { type: "richtext" })
  | (Base & { type: "url" })
  | (Base & { type: "media" })
  | (Base & { type: "boolean" })
  | (Base & { type: "number"; min?: number; max?: number })
  | (Base & { type: "select"; options: { value: string; label: string }[] })
  | (Base & { type: "strings" })
  | (Base & { type: "items"; fields: Field[]; itemLabel: string })
  /** A list of content blocks (Layout section columns). */
  | (Base & { type: "blocks" })
  /** Code shown as text (monospace box). Never run. */
  | (Base & { type: "code"; max?: number })
  /** Website embed: address, "Check embedding" and a live preview (admin/EmbedFields.tsx). */
  | (Base & { type: "embedUrl" })
  /** Embed code: pasted iframe snippet, read into a safe frame description, with a live preview. */
  | (Base & { type: "embedCode" });

/** Groups in the "Add a section" picker. */
export type SectionCategory = "layout" | "text" | "media" | "content" | "contact" | "embeds";
export const SECTION_CATEGORIES: { id: SectionCategory; title: string; hint?: string }[] = [
  { id: "layout", title: "Flexible layouts", hint: "Build your own arrangement: choose columns, then add headings, text, images, videos, buttons and more." },
  { id: "text", title: "Headers and text" },
  { id: "media", title: "Images and media" },
  { id: "content", title: "Projects, services and experience", hint: "These show items you manage elsewhere in the CMS." },
  { id: "contact", title: "Contact and calls to action" },
  { id: "embeds", title: "Embeds", hint: "Show content from other websites. Only websites approved in Settings → Embedded websites can be shown." },
];

export type SectionDef = {
  type: string;
  name: string;
  description: string;
  category?: SectionCategory;
  fields: Field[];
  defaults: Record<string, unknown>;
};

/** Size, frame and permission settings shared by Website embed and Embed code. */
const EMBED_LAYOUT: Field[] = [
  {
    key: "sizing",
    label: "Height",
    type: "select",
    options: [
      { value: "ratio", label: "Keep a shape (aspect ratio)" },
      { value: "fixed", label: "Set heights per screen size" },
    ],
  },
  {
    key: "aspect",
    label: "Shape",
    type: "select",
    options: [
      { value: "16/9", label: "Widescreen 16:9 (videos, slides)" },
      { value: "4/3", label: "Standard 4:3" },
      { value: "1/1", label: "Square 1:1" },
      { value: "3/4", label: "Portrait 3:4 (documents)" },
      { value: "9/16", label: "Tall 9:16 (phone screens)" },
    ],
    showIf: { key: "sizing", equals: ["ratio"] },
  },
  { key: "height_desktop", label: "Height on desktop (px)", type: "number", min: 200, max: 2400, showIf: { key: "sizing", equals: ["fixed"] } },
  { key: "height_tablet", label: "Height on tablet (px)", type: "number", min: 200, max: 2400, showIf: { key: "sizing", equals: ["fixed"] } },
  { key: "height_mobile", label: "Height on mobile (px)", type: "number", min: 200, max: 2400, showIf: { key: "sizing", equals: ["fixed"] } },
  { key: "min_height", label: "Minimum height (px, optional)", type: "number", min: 0, max: 2400 },
  {
    key: "width",
    label: "Width",
    type: "select",
    options: [
      { value: "wide", label: "Page width" },
      { value: "reading", label: "Reading width (narrower)" },
      { value: "full", label: "Full width of the screen" },
    ],
  },
  { key: "border", label: "Show a border", type: "boolean" },
  {
    key: "radius",
    label: "Corners",
    type: "select",
    options: [
      { value: "large", label: "Rounded" },
      { value: "small", label: "Slightly rounded" },
      { value: "none", label: "Square" },
    ],
  },
  {
    key: "scrolling",
    label: "Scrolling inside the frame",
    type: "select",
    options: [
      { value: "auto", label: "Allow scrolling" },
      { value: "no", label: "No scrolling" },
    ],
  },
  {
    key: "permissions",
    label: "Permissions",
    type: "select",
    help: "Standard lets the embedded site run, submit its own forms and open links in a new tab. Strict only lets it run. Neither can leave this page or reach your admin.",
    options: [
      { value: "standard", label: "Standard (recommended)" },
      { value: "strict", label: "Strict" },
    ],
  },
  { key: "show_link", label: "Show an “Open in a new tab” link under the frame", type: "boolean" },
];

/** Embed code adds "same shape as the code" (uses the snippet's width and height when it has them). */
const EMBED_CODE_LAYOUT: Field[] = EMBED_LAYOUT.map((f) =>
  f.key === "aspect" && f.type === "select" ? { ...f, options: [{ value: "code", label: "Same shape as the embed code" }, ...f.options] } : f,
);

const EMBED_DEFAULTS = { sizing: "ratio", aspect: "16/9", height_desktop: 720, height_tablet: 640, height_mobile: 560, width: "wide", border: true, radius: "large", scrolling: "auto", permissions: "standard", show_link: true };

const link = (prefix: string, label: string): Field[] => [
  { key: `${prefix}_label`, label: `${label} label`, type: "text", max: 40 },
  { key: `${prefix}_url`, label: `${label} link`, type: "url" },
];

export const SECTION_DEFS: SectionDef[] = [
  {
    type: "layout",
    category: "layout",
    name: "Layout (columns and blocks)",
    description: "Choose 1–4 columns and fill them with headings, text, images, videos, maps, buttons, cards and more.",
    fields: layoutSectionFields(),
    defaults: {
      columns: "1-1",
      valign: "center",
      gap: "md",
      stack: "md",
      column_style: "plain",
      col1: [
        { kind: "heading", text: "New layout", size: "large" },
        { kind: "text", body: null },
      ],
      col2: [{ kind: "image", aspect: "4:3", on_click: "zoom" }],
    },
  },
  {
    type: "hero",
    category: "text",
    name: "Hero",
    description: "Large headline with buttons, optional pop-ups, and either two figure cards (homepage design) or a before/after image slider.",
    fields: [
      {
        key: "layout",
        label: "Layout",
        type: "select",
        // "slider" stays first: older sections without a layout value render as the slider.
        options: [
          { value: "slider", label: "Before/after image slider" },
          { value: "figures", label: "Two figure cards (homepage design)" },
        ],
      },
      { key: "eyebrow", label: "Small label above the heading", type: "text", max: 60 },
      { key: "heading", label: "Heading", type: "text", max: 120, required: true },
      { key: "heading_highlight", label: "Highlighted word(s) in the heading", type: "text", max: 60, help: "Must match part of the heading exactly, e.g. Innovation." },
      { key: "intro", label: "Introduction", type: "textarea", max: 400 },
      ...link("primary", "Primary button"),
      { key: "primary_modal_title", label: "Primary button pop-up: title", type: "text", max: 60, help: "Optional. If set, the button opens a pop-up first; its button then goes to the primary link." },
      { key: "primary_modal_text", label: "Primary button pop-up: text", type: "textarea", max: 300 },
      { key: "primary_modal_button", label: "Primary button pop-up: button label", type: "text", max: 40 },
      ...link("secondary", "Secondary button"),
      { key: "secondary_modal_title", label: "Secondary button pop-up: title", type: "text", max: 60, help: "Optional. If set, the button opens a pop-up first; its button then goes to the secondary link." },
      { key: "secondary_modal_text", label: "Secondary button pop-up: text", type: "textarea", max: 300 },
      { key: "secondary_modal_button", label: "Secondary button pop-up: button label", type: "text", max: 40 },
      {
        key: "figures",
        label: "Figure cards",
        type: "items",
        itemLabel: "Figure",
        help: "Two cards look best. Portraits work best as PNGs with a transparent background.",
        showIf: { key: "layout", equals: ["figures"] },
        fields: [
          { key: "caption", label: "Caption", type: "text", max: 30 },
          { key: "image_id", label: "Portrait (cut-out PNG)", type: "media", help: "The image's alt text from the media library is used; the caption is the fallback." },
          { key: "background_id", label: "Card background image", type: "media" },
          { key: "url", label: "Link when clicked (optional)", type: "url" },
        ],
      },
      { key: "before_id", label: "Slider image: left (before)", type: "media", showIf: { key: "layout", equals: ["slider"] } },
      { key: "before_label", label: "Left image label", type: "text", max: 30, showIf: { key: "layout", equals: ["slider"] } },
      { key: "after_id", label: "Slider image: right (after)", type: "media", showIf: { key: "layout", equals: ["slider"] } },
      { key: "after_label", label: "Right image label", type: "text", max: 30, showIf: { key: "layout", equals: ["slider"] } },
    ],
    defaults: { heading: "New hero", layout: "figures", figures: [] },
  },
  {
    type: "page_header",
    category: "text",
    name: "Page header",
    description: "Title block for inner pages, with an optional image.",
    fields: [
      { key: "eyebrow", label: "Small label", type: "text", max: 60 },
      { key: "heading", label: "Heading", type: "text", max: 140, required: true },
      { key: "intro", label: "Introduction", type: "textarea", max: 600 },
      { key: "tags", label: "Tags / roles shown as chips", type: "strings" },
      { key: "image_id", label: "Image", type: "media" },
    ],
    defaults: { heading: "Page title" },
  },
  {
    type: "intro_split",
    category: "text",
    name: "Introduction with portrait",
    description: "Editorial block with text on one side and a portrait on the other.",
    fields: [
      { key: "eyebrow", label: "Small label", type: "text", max: 60 },
      { key: "heading", label: "Heading", type: "text", max: 120 },
      { key: "body", label: "Text", type: "richtext" },
      { key: "focus_areas", label: "Focus areas (chips)", type: "strings" },
      { key: "image_id", label: "Portrait", type: "media" },
      ...link("link", "Link"),
    ],
    defaults: {},
  },
  {
    type: "rich_text",
    category: "text",
    name: "Rich text",
    description: "Free content: headings, lists, images, tables, videos, links.",
    fields: [
      { key: "heading", label: "Heading (optional)", type: "text", max: 120 },
      { key: "body", label: "Content", type: "richtext" },
      {
        key: "width",
        label: "Width",
        type: "select",
        options: [
          { value: "narrow", label: "Reading width" },
          { value: "wide", label: "Wide" },
        ],
      },
    ],
    defaults: { width: "narrow" },
  },
  {
    type: "marquee",
    category: "text",
    name: "Toolkit strip",
    description: "A slowly scrolling strip of names (tools, technologies).",
    fields: [
      { key: "heading", label: "Heading (optional)", type: "text", max: 80 },
      { key: "items", label: "Items", type: "strings" },
    ],
    defaults: { items: [] },
  },
  {
    type: "timeline",
    category: "content",
    name: "Timeline",
    description: "Milestones in order. Horizontal on desktop, vertical on mobile.",
    fields: [
      { key: "eyebrow", label: "Small label", type: "text", max: 60 },
      { key: "heading", label: "Heading", type: "text", max: 120 },
      { key: "intro", label: "Introduction", type: "textarea", max: 400 },
      {
        key: "items",
        label: "Milestones",
        type: "items",
        itemLabel: "Milestone",
        fields: [
          { key: "year", label: "Year or period", type: "text", max: 20 },
          { key: "title", label: "Title", type: "text", max: 120 },
          { key: "body", label: "Text", type: "richtext", help: "Formatting, lists and links are allowed. Keep it short so the timeline stays easy to scan." },
          { key: "link_label", label: "Link label", type: "text", max: 60 },
          { key: "link_url", label: "Link", type: "url" },
        ],
      },
    ],
    defaults: { items: [] },
  },
  {
    type: "featured_projects",
    category: "content",
    name: "Featured projects",
    description: "Bento grid of projects marked as featured.",
    fields: [
      { key: "eyebrow", label: "Small label", type: "text", max: 60 },
      { key: "heading", label: "Heading", type: "text", max: 120 },
      { key: "intro", label: "Introduction", type: "textarea", max: 400 },
      { key: "limit", label: "How many", type: "number", min: 1, max: 12 },
      ...link("link", "Link below grid"),
    ],
    defaults: { limit: 6 },
  },
  {
    type: "projects_grid",
    category: "content",
    name: "All projects",
    description: "Every published project, filterable by category.",
    fields: [{ key: "heading", label: "Heading (optional)", type: "text", max: 120 }],
    defaults: {},
  },
  {
    type: "services_list",
    category: "content",
    name: "Services",
    description: "Numbered list of services from the Services collection.",
    fields: [
      { key: "eyebrow", label: "Small label", type: "text", max: 60 },
      { key: "heading", label: "Heading", type: "text", max: 120 },
      { key: "intro", label: "Introduction", type: "textarea", max: 400 },
      { key: "home_only", label: "Only services marked 'Show on home'", type: "boolean" },
      { key: "show_details", label: "Show full details", type: "boolean" },
    ],
    defaults: { home_only: false, show_details: true },
  },
  {
    type: "skills",
    category: "content",
    name: "Skills",
    description: "Skills grouped by category, with filter chips.",
    fields: [
      { key: "heading", label: "Heading (optional)", type: "text", max: 120 },
      { key: "intro", label: "Introduction", type: "textarea", max: 400 },
    ],
    defaults: {},
  },
  {
    type: "experience",
    category: "content",
    name: "Work experience",
    description: "Roles from the Work Experience collection, newest first.",
    fields: [{ key: "heading", label: "Heading (optional)", type: "text", max: 120 }],
    defaults: {},
  },
  {
    type: "cards",
    category: "text",
    name: "Cards",
    description: "A set of short items with an optional number, title and text.",
    fields: [
      { key: "eyebrow", label: "Small label", type: "text", max: 60 },
      { key: "heading", label: "Heading", type: "text", max: 120 },
      {
        key: "items",
        label: "Cards",
        type: "items",
        itemLabel: "Card",
        fields: [
          { key: "kicker", label: "Number or label", type: "text", max: 30 },
          { key: "title", label: "Title", type: "text", max: 120 },
          { key: "body", label: "Text", type: "richtext", help: "Formatting, lists and links are allowed. A few sentences fit the card design best." },
        ],
      },
    ],
    defaults: { items: [] },
  },
  {
    type: "quote",
    category: "text",
    name: "Pull quote",
    description: "A large statement or mission quote.",
    fields: [
      { key: "text", label: "Quote", type: "textarea", max: 500 },
      { key: "attribution", label: "Attribution", type: "text", max: 120 },
    ],
    defaults: {},
  },
  {
    type: "stats",
    category: "text",
    name: "Impact counters",
    description: "Numbers in a navy band that count up when visitors reach them. Only figures marked as verified are public; Preview shows the rest.",
    fields: [
      { key: "heading", label: "Heading", type: "text", max: 120 },
      {
        key: "items",
        label: "Counters",
        type: "items",
        itemLabel: "Counter",
        fields: [
          { key: "value", label: "Value (e.g. 20+)", type: "text", max: 12, help: "One number counts up, with any text around it: 1,250+, 98%, 4.5. Values such as 24/7 are shown without counting." },
          { key: "label", label: "Label", type: "text", max: 60 },
          { key: "icon", label: "Icon", type: "select", options: COUNTER_ICONS.map((o) => ({ ...o })) },
          { key: "verified", label: "Figure verified", type: "boolean", help: "Visitors only see this counter when this is on. Turn it on once you have checked the figure against your own records." },
        ],
      },
    ],
    defaults: { items: [] },
  },
  {
    type: "testimonials",
    category: "text",
    name: "Testimonials",
    description: "Quotes from people, in cards visitors can swipe through. Only genuine quotes with permission are public; Preview shows the rest.",
    fields: [
      { key: "heading", label: "Heading", type: "text", max: 120 },
      {
        key: "items",
        label: "Testimonials",
        type: "items",
        itemLabel: "Testimonial",
        fields: [
          { key: "quote", label: "Quote", type: "textarea", max: 600 },
          { key: "name", label: "Name", type: "text", max: 80 },
          { key: "role", label: "Role", type: "text", max: 120 },
          { key: "affiliation", label: "School or organisation (optional)", type: "text", max: 120 },
          { key: "photo_id", label: "Photograph (optional)", type: "media", help: "Only with the person's permission. Without one, the card shows their initials." },
          { key: "source", label: "Source", type: "select", options: TESTIMONIAL_SOURCES.map(({ value, label }) => ({ value, label })) },
          { key: "source_name", label: "Source name", type: "text", max: 60, showIf: { key: "source", equals: ["other"] } },
          { key: "source_url", label: "Link to the original (optional)", type: "url", help: "A full https:// address, e.g. the review on Google or LinkedIn.", showIf: { key: "source", equals: ["google", "linkedin", "facebook", "other"] } },
          { key: "date", label: "Date (optional)", type: "text", max: 30, help: "As you want it shown, e.g. March 2026." },
          { key: "permission", label: "Permission to publish obtained", type: "boolean", help: "Visitors only see this quote when this is on. For a pupil, you also need a parent's or guardian's permission." },
          { key: "hidden", label: "Hide for now", type: "boolean", help: "Keeps an approved testimonial off the site without deleting it." },
        ],
      },
    ],
    defaults: { items: [] },
  },
  {
    type: "cta",
    category: "contact",
    name: "Call to action",
    description: "Bold panel with one button.",
    fields: [
      { key: "heading", label: "Heading", type: "text", max: 120 },
      { key: "body", label: "Text", type: "richtext", help: "One or two short sentences fit the design best. Links and bold text are allowed." },
      ...link("button", "Button"),
      {
        key: "tone",
        label: "Colour",
        type: "select",
        options: [
          { value: "gold", label: "Gold" },
          { value: "navy", label: "Navy" },
        ],
      },
    ],
    defaults: { tone: "gold" },
  },
  {
    type: "contact_form",
    category: "contact",
    name: "Contact form",
    description: "The enquiry form. Submissions appear under Enquiries.",
    fields: [
      { key: "heading", label: "Heading", type: "text", max: 120 },
      { key: "intro", label: "Introduction", type: "textarea", max: 600 },
    ],
    defaults: {},
  },
  {
    type: "location",
    category: "contact",
    name: "Location and availability",
    description: "Locations, availability, email and map from Settings.",
    fields: [
      { key: "heading", label: "Heading", type: "text", max: 120 },
      { key: "show_map", label: "Show map", type: "boolean" },
      {
        key: "map_location",
        label: "Map shows",
        type: "select",
        help: "Locations and coordinates are set in Settings. A map only appears for a location that has coordinates.",
        // "primary" stays first: sections saved before this option existed keep showing the main base.
        options: [
          { value: "primary", label: "Main base (primary location)" },
          { value: "current", label: "Current location" },
          { value: "both", label: "Both, side by side" },
        ],
      },
    ],
    defaults: { show_map: true, map_location: "primary" },
  },
  {
    type: "code_snippet",
    category: "text",
    name: "Code snippet",
    description: "Shows code as text for visitors to read and copy, e.g. a lesson example. It is never run. (To show another website, use an Embed section.)",
    fields: [
      { key: "heading", label: "Heading (optional)", type: "text", max: 120 },
      { key: "intro", label: "Introduction (optional)", type: "textarea", max: 400 },
      { key: "language", label: "Language", type: "select", options: CODE_LANGUAGE_OPTIONS },
      { key: "filename", label: "File name (optional)", type: "text", max: 80, help: "Shown above the code, e.g. index.html" },
      { key: "code", label: "Code", type: "code", max: 20000 },
      { key: "line_numbers", label: "Show line numbers", type: "boolean" },
      { key: "wrap", label: "Wrap long lines", type: "boolean", help: "Off: long lines scroll sideways, which keeps indentation clear." },
      { key: "copy", label: "Show a Copy button", type: "boolean" },
      {
        key: "width",
        label: "Width",
        type: "select",
        options: [
          { value: "narrow", label: "Reading width" },
          { value: "wide", label: "Wide" },
        ],
      },
    ],
    defaults: { language: "text", line_numbers: false, wrap: false, copy: true, width: "narrow" },
  },
  {
    type: "embed",
    category: "embeds",
    name: "Embed",
    description: "Embed from an approved provider: Book Creator, YouTube, Google Maps.",
    fields: [
      { key: "heading", label: "Heading", type: "text", max: 120 },
      { key: "intro", label: "Introduction", type: "textarea", max: 400 },
      { key: "url", label: "Embed or share URL", type: "url", help: "YouTube, Book Creator, or any full Google Maps link (place, search or Share → Embed a map). Short maps.app.goo.gl links can't be embedded." },
      { key: "title", label: "Accessible title", type: "text", max: 120 },
      {
        key: "size",
        label: "Size",
        type: "select",
        help: "Videos look best at 16:9. Books and maps usually need a fixed height.",
        // "fixed" stays first: embeds saved before this option existed keep their pixel height.
        options: [
          { value: "fixed", label: "Fixed height" },
          { value: "16:9", label: "Widescreen 16:9 (videos)" },
          { value: "4:3", label: "Standard 4:3" },
          { value: "1:1", label: "Square 1:1" },
        ],
      },
      { key: "height", label: "Height (px)", type: "number", min: 200, max: 1400, help: "On small screens the frame is never taller than most of the screen.", showIf: { key: "size", equals: ["fixed"] } },
      { key: "show_link", label: "Also show an 'Open in new tab' link", type: "boolean" },
    ],
    defaults: { size: "fixed", height: 720, show_link: true },
  },
  {
    type: "website_embed",
    name: "Website embed",
    description: "Paste a web address (for example a Google Site) and show that website on the page. Only approved websites can be embedded.",
    category: "embeds",
    fields: [
      { key: "heading", label: "Heading", type: "text", max: 120 },
      { key: "intro", label: "Introduction", type: "textarea", max: 400 },
      { key: "url", label: "Website address", type: "embedUrl" },
      { key: "title", label: "Accessible title", type: "text", max: 120, help: "Describes the embedded content for screen readers, e.g. “ICT Click Digital Media resources”." },
      ...EMBED_LAYOUT,
    ],
    defaults: EMBED_DEFAULTS,
  },
  {
    type: "embed_code",
    name: "Embed code",
    description: "Paste an <iframe> embed code from Google, YouTube or a learning platform. Only the iframe is used; scripts are removed.",
    category: "embeds",
    fields: [
      { key: "heading", label: "Heading", type: "text", max: 120 },
      { key: "intro", label: "Introduction", type: "textarea", max: 400 },
      { key: "snippet", label: "Embed code", type: "embedCode" },
      { key: "title", label: "Accessible title", type: "text", max: 120, help: "Used when the embed code has no title of its own." },
      ...EMBED_CODE_LAYOUT,
    ],
    defaults: { ...EMBED_DEFAULTS, aspect: "code" },
  },
  {
    type: "link_groups",
    category: "text",
    name: "Link groups",
    description: "Grouped lists of links, e.g. resources and tools.",
    fields: [
      { key: "eyebrow", label: "Small label", type: "text", max: 60 },
      { key: "heading", label: "Heading", type: "text", max: 120 },
      { key: "intro", label: "Introduction", type: "textarea", max: 400 },
      {
        key: "groups",
        label: "Groups",
        type: "items",
        itemLabel: "Group",
        fields: [
          { key: "title", label: "Group title", type: "text", max: 80 },
          {
            key: "links",
            label: "Links",
            type: "items",
            itemLabel: "Link",
            fields: [
              { key: "label", label: "Label", type: "text", max: 80 },
              { key: "url", label: "URL", type: "url" },
              { key: "description", label: "Description", type: "text", max: 200 },
            ],
          },
        ],
      },
    ],
    defaults: { groups: [] },
  },
  {
    type: "image",
    category: "media",
    name: "Image",
    description: "A single image with an optional caption. Visitors can click it to see it full size.",
    fields: [
      { key: "media_id", label: "Image", type: "media" },
      { key: "alt", label: "Alternative text (optional)", type: "text", max: 200, help: "Leave empty to use the alt text from the media library." },
      { key: "caption", label: "Caption", type: "text", max: 200 },
      {
        key: "size",
        label: "Width",
        type: "select",
        options: [
          { value: "narrow", label: "Reading width" },
          { value: "medium", label: "Medium" },
          { value: "wide", label: "Wide (page width)" },
        ],
      },
      {
        key: "aspect",
        label: "Shape",
        type: "select",
        help: "Original never crops. The other shapes fill the frame and crop the edges; the full picture still opens when clicked.",
        // "original" stays first: images saved before this option existed are not cropped.
        options: [
          { value: "original", label: "Original shape" },
          { value: "16:9", label: "Widescreen 16:9" },
          { value: "4:3", label: "Standard 4:3" },
          { value: "1:1", label: "Square 1:1" },
          { value: "3:4", label: "Portrait 3:4" },
        ],
      },
      {
        key: "on_click",
        label: "When clicked",
        type: "select",
        // "zoom" first: existing image sections become clickable without re-saving.
        options: [
          { value: "zoom", label: "Open full size (image viewer)" },
          { value: "link", label: "Go to a link" },
          { value: "none", label: "Nothing" },
        ],
      },
      { key: "link_url", label: "Link", type: "url", showIf: { key: "on_click", equals: ["link"] } },
    ],
    defaults: { size: "wide", aspect: "original", on_click: "zoom" },
  },
];

export const SECTION_BY_TYPE = Object.fromEntries(SECTION_DEFS.map((d) => [d.type, d]));

/** Allowed embed hosts and converter from share URLs to embeddable URLs. */
/**
 * Sandbox for third-party frames: they may run their own scripts in their own origin, open links in
 * new tabs, submit their own forms and go full screen; they may NOT navigate this site's page,
 * open modal dialogs or start downloads.
 */
export const EMBED_SANDBOX = "allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-presentation";

/** CSS aspect-ratio for the Embed section's "size" option; null = fixed pixel height. */
/** CSS aspect-ratio for an image "Shape" option, or undefined for the picture's own shape. */
export function imageAspectRatio(aspect: unknown): string | undefined {
  return ({ "16:9": "16 / 9", "4:3": "4 / 3", "1:1": "1 / 1", "3:4": "3 / 4" } as Record<string, string>)[String(aspect)];
}

export function embedAspectRatio(size: unknown): string | null {
  return size === "16:9" ? "16 / 9" : size === "4:3" ? "4 / 3" : size === "1:1" ? "1 / 1" : null;
}

export function toEmbedUrl(raw: string): string | null {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  if (u.protocol !== "https:") return null;
  const host = u.hostname.replace(/^www\./, "");
  if (host === "youtube.com" || host === "youtu.be" || host === "youtube-nocookie.com") {
    const id = host === "youtu.be" ? u.pathname.slice(1) : u.searchParams.get("v") ?? u.pathname.split("/").pop();
    return id && /^[\w-]{6,20}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : null;
  }
  if (host === "read.bookcreator.com") return u.toString();
  // Any ordinary Google Maps link (embed, place, search or coordinates) becomes an embeddable frame.
  return googleMapsEmbedUrl(raw);
}

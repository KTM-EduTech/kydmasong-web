// Run: npm run test:sections  (no network, no database)
// Checks the section-safety rules: rich-text sanitising, frame sandbox, embed sizes, valid ids.
import { sanitize, isAllowedRichTextFrame, renderRichText, richOrPlainHtml } from "../src/lib/richtext/render";
import { plainToDoc } from "../src/lib/richtext/plain";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CodeSnippet } from "../src/components/blocks/CodeSnippet";
import { EMBED_SANDBOX, SECTION_BY_TYPE, embedAspectRatio, imageAspectRatio, toEmbedUrl } from "../src/lib/sections";
import { googleMapsEmbedUrl, isShortMapLink, mapsEmbedForCoords, mapsOpenLink } from "../src/lib/maps";
import { parseSettings } from "../src/lib/settings";
import { STYLE_FIELDS, cleanAnchor, parseStyle } from "../src/lib/section-style";
import { BLOCK_DEFS, LAYOUT_PRESETS, MAX_BLOCKS_PER_COLUMN, cleanBlocks, layoutPreset } from "../src/lib/blocks";
import { SECTION_CATEGORIES, SECTION_DEFS } from "../src/lib/sections";
import { validateSections } from "../src/lib/section-validate";
import { collectMediaIds } from "../src/lib/media";
import { MAX_TEMPLATE_SECTIONS, isMissingTableError, parseTemplate, snapshotSections, templateSummary, validateTemplate } from "../src/lib/templates";
import { skillsHeadingId } from "../src/components/blocks/SkillsFilter";
import { COUNTER_ICONS, countAt, easeOut, parseCount, percentOf, readCounters } from "../src/lib/counters";
import { initials, readTestimonials } from "../src/lib/testimonials";
import { StatCounters } from "../src/components/blocks/StatCounters";

let fail = 0;
let n = 0;
function t(name: string, pass: boolean, detail = "") {
  n++;
  if (!pass) fail++;
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${pass || !detail ? "" : `  -> ${detail}`}`);
}

// Rich text: frames
const yt = sanitize('<div data-youtube-video=""><iframe src="https://www.youtube-nocookie.com/embed/abc123def45" sandbox="allow-top-navigation" allow="camera"></iframe></div>');
t("YouTube frame kept", yt.includes('src="https://www.youtube-nocookie.com/embed/abc123def45"'), yt);
t("stored sandbox replaced by the fixed sandbox", yt.includes(`sandbox="${EMBED_SANDBOX}"`) && !yt.includes("allow-top-navigation"), yt);
t("frame without a title gets an accessible name", yt.includes('title="Embedded video"'), yt);
t("frame keeps its own title", sanitize('<iframe src="https://www.youtube-nocookie.com/embed/abc123def45" title="My lesson"></iframe>').includes('title="My lesson"'));
t("frame gets referrer policy and lazy loading", yt.includes('referrerpolicy="strict-origin-when-cross-origin"') && yt.includes('loading="lazy"'), yt);
t("Google Maps embed kept", sanitize('<iframe src="https://www.google.com/maps/embed?pb=x"></iframe>').includes("maps/embed"));
t("other Google pages removed", !sanitize('<iframe src="https://www.google.com/search?q=x"></iframe>').includes("<iframe"));
t("YouTube non-embed page removed", !sanitize('<iframe src="https://www.youtube.com/watch?v=abc123def45"></iframe>').includes("<iframe"));
t("unknown host removed", !sanitize('<iframe src="https://evil.example/embed/x"></iframe>').includes("<iframe"));
t("http frame removed", !sanitize('<iframe src="http://www.youtube.com/embed/abc123def45"></iframe>').includes("<iframe"));
t("javascript: frame removed", !sanitize('<iframe src="javascript:alert(1)"></iframe>').includes("<iframe"));
t("isAllowedRichTextFrame: Book Creator", isAllowedRichTextFrame("https://read.bookcreator.com/abc/def"));
t("isAllowedRichTextFrame: missing src", !isAllowedRichTextFrame(undefined));

// Rich text: classes, scripts, events
const cls = sanitize('<div class="fixed inset-0 z-50">x</div><aside data-callout="" class="rt-callout fixed inset-0">y</aside>');
t("free classes removed from div", !cls.includes("fixed inset-0 z-50"), cls);
t("callout keeps only its own class", cls.includes('class="rt-callout"') && !cls.includes("inset-0"), cls);
t("script removed", !sanitize("<p>a</p><script>alert(1)</script>").includes("script"));
t("event handler removed", !sanitize('<img src="https://x.test/a.png" onerror="alert(1)">').includes("onerror"));
t("javascript: link removed", !sanitize('<a href="javascript:alert(1)">x</a>').includes("javascript:"));
t("external link opens safely", sanitize('<a href="https://example.com">x</a>').includes('rel="noopener noreferrer"'));

// Rich text produced by the editor (Tiptap JSON) still renders the same way
const doc = {
  type: "doc",
  content: [
    { type: "paragraph", content: [{ type: "text", text: "Hello" }] },
    { type: "callout", content: [{ type: "paragraph", content: [{ type: "text", text: "Note" }] }] },
    { type: "youtube", attrs: { src: "https://www.youtube.com/watch?v=abc123def45" } },
  ],
};
const html = renderRichText(doc);
t("editor document renders paragraph and callout", html.includes("<p>Hello</p>") && html.includes('class="rt-callout"'), html);
t("editor YouTube node renders as a sandboxed nocookie frame", /<iframe[^>]+youtube-nocookie\.com\/embed\/abc123def45[^>]+sandbox=/.test(html), html);

// Embed section
t("aspect ratio 16:9", embedAspectRatio("16:9") === "16 / 9");
t("aspect ratio 4:3 and 1:1", embedAspectRatio("4:3") === "4 / 3" && embedAspectRatio("1:1") === "1 / 1");
t("no size (embeds saved before this change) = fixed height", embedAspectRatio(undefined) === null && embedAspectRatio("fixed") === null);
t("unknown size value = fixed height", embedAspectRatio("21:9") === null);
const sizeField = SECTION_BY_TYPE["embed"].fields.find((f) => f.key === "size");
t("size option lists 'fixed' first (default for existing embeds)", sizeField?.type === "select" && sizeField.options[0].value === "fixed");
t("embed defaults unchanged for height", SECTION_BY_TYPE["embed"].defaults.height === 720);
t("sandbox never allows top navigation, modals or downloads", !/top-navigation|allow-modals|allow-downloads/.test(EMBED_SANDBOX));
t("toEmbedUrl unchanged: YouTube watch -> nocookie embed", toEmbedUrl("https://www.youtube.com/watch?v=abc123def45") === "https://www.youtube-nocookie.com/embed/abc123def45");
t("toEmbedUrl unchanged: unknown host refused", toEmbedUrl("https://evil.example/x") === null);

// Google Maps links (Stage 1)
const G = "https://www.google.com/maps";
t("maps: embed link kept as-is", toEmbedUrl(`${G}/embed?pb=!1m18!2abc`) === `${G}/embed?pb=!1m18!2abc`);
t("maps: embed link on maps.google.com normalised to www", googleMapsEmbedUrl("https://maps.google.com/maps/embed?pb=x") === `${G}/embed?pb=x`);
t("maps: place link -> search embed with zoom", toEmbedUrl(`${G}/place/Koh+Samui/@9.51,100.01,12z/data=!3m1`) === `${G}?q=Koh%20Samui&z=12&output=embed`, String(toEmbedUrl(`${G}/place/Koh+Samui/@9.51,100.01,12z/data=!3m1`)));
t("maps: search link", toEmbedUrl(`${G}/search/Samut+Prakan`) === `${G}?q=Samut%20Prakan&z=14&output=embed`);
t("maps: ?q= link (maps.google.com)", toEmbedUrl("https://maps.google.com/?q=Bangkok") === `${G}?q=Bangkok&z=14&output=embed`, String(toEmbedUrl("https://maps.google.com/?q=Bangkok")));
t("maps: coordinates link", toEmbedUrl(`${G}/@13.6,100.6,11z`) === `${G}?q=13.6,100.6&z=11&output=embed`);
t("maps: country domain accepted, output on www.google.com", toEmbedUrl("https://www.google.co.th/maps/place/Bangkok") === `${G}?q=Bangkok&z=14&output=embed`);
t("maps: short share link refused but recognised", toEmbedUrl("https://maps.app.goo.gl/AbC123") === null && isShortMapLink("https://maps.app.goo.gl/AbC123"));
t("maps: other Google pages refused", toEmbedUrl("https://www.google.com/search?q=x") === null);
t("maps: look-alike host refused", toEmbedUrl("https://google.com.evil.example/maps/place/x") === null && toEmbedUrl("https://evilgoogle.com/maps/place/x") === null);
t("maps: http refused", toEmbedUrl("http://www.google.com/maps/place/x") === null);
t("maps: injected characters are encoded", (toEmbedUrl(`${G}/place/%22%3E%3Cscript%3E`) ?? "").includes("%22%3E%3Cscript%3E"));
t("maps: zoom clamped", mapsEmbedForCoords(1, 2, 99).endsWith("z=21&output=embed"));
t("maps: open link prefers the search name", mapsOpenLink("Koh Samui", 1, 2) === "https://maps.google.com/?q=Koh%20Samui" && mapsOpenLink("", 1, 2) === "https://maps.google.com/?q=1,2" && mapsOpenLink("") === "");

// Location: separate current location (Stage 1)
const st = parseSettings({ current_location_lat: 9.5, current_location_lng: "bad" });
t("settings: current location fields parse and fall back safely", st.current_location_lat === 9.5 && st.current_location_lng === null && st.current_map_query === "");
const loc = SECTION_BY_TYPE.location;
const mapOpt = loc.fields.find((f) => f.key === "map_location");
t("location: map defaults to the primary base (old sections unchanged)", loc.defaults.map_location === "primary" && mapOpt?.type === "select" && mapOpt.options[0].value === "primary");

// Image section (Stage 1)
const img = SECTION_BY_TYPE.image;
const first = (k: string) => { const f = img.fields.find((x) => x.key === k); return f && f.type === "select" ? f.options[0].value : undefined; };
t("image: existing sections open in the viewer by default", first("on_click") === "zoom");
t("image: existing sections keep their original shape", first("aspect") === "original" && imageAspectRatio(undefined) === undefined && imageAspectRatio("original") === undefined);
t("image: shapes map to CSS ratios", imageAspectRatio("16:9") === "16 / 9" && imageAspectRatio("3:4") === "3 / 4" && imageAspectRatio("x") === undefined);
t("image: old size values still valid", ["narrow", "wide"].every((v) => img.fields.some((f) => f.key === "size" && f.type === "select" && f.options.some((o) => o.value === v))));

// Stage 2: appearance settings on every section
t("style: missing or empty style changes nothing (old content renders as before)", parseStyle(undefined) === null && parseStyle({}) === null && parseStyle({ background: "default", space_top: "default", width: "default", align: "default", show_on: "all" }) === null);
t("style: unknown values ignored", parseStyle({ background: "url(javascript:x)", width: "999px", space_top: "huge" }) === null);
t("style: valid values read", JSON.stringify(parseStyle({ background: "navy", space_top: "lg", width: "narrow", align: "center", show_on: "mobile" })) === JSON.stringify({ background: "navy", backgroundImage: null, overlay: "strong", spaceTop: "lg", spaceBottom: null, width: "narrow", align: "center", showOn: "mobile", anchor: null }));
t("style: image background without an image falls back to navy", parseStyle({ background: "image" })?.background === "navy");
t("style: image background keeps its image id", parseStyle({ background: "image", background_image_id: "abc" })?.backgroundImage === "abc");
t("style: every select's first option is 'as designed'", STYLE_FIELDS.filter((f) => f.type === "select" && f.key !== "overlay").every((f) => f.type === "select" && ["default", "all"].includes(f.options[0].value)));
t("anchor: cleaned to a safe id", cleanAnchor(" Our Pricing! ") === "our-pricing" && cleanAnchor("\"><script>") === "script" && cleanAnchor("123") === null && cleanAnchor("") === null && cleanAnchor(5) === null);

const BG = "11111111-1111-4111-8111-111111111111", BLK = "22222222-2222-4222-8222-222222222222";
t("media: background image and block images are loaded with the page", (() => { const ids = collectMediaIds([{ style: { background: "image", background_image_id: BG } }, { col1: [{ kind: "image", media_id: BLK }] }]); return ids.has(BG) && ids.has(BLK); })());
t("style: every media field ends in _id (so pages load it)", STYLE_FIELDS.filter((f) => f.type === "media").every((f) => f.key.endsWith("_id")) && BLOCK_DEFS.every((b) => b.fields.filter((f) => f.type === "media").every((f) => f.key.endsWith("_id") || f.key === "media_id")));

// Stage 2: layout section and blocks
t("sections: every type has a picker category", SECTION_DEFS.every((d) => SECTION_CATEGORIES.some((c) => c.id === d.category)), SECTION_DEFS.filter((d) => !d.category).map((d) => d.type).join());
t("sections: the 21 existing types are all still registered", ["hero","page_header","intro_split","rich_text","marquee","timeline","featured_projects","projects_grid","services_list","skills","experience","cards","quote","stats","testimonials","cta","contact_form","location","embed","link_groups","image"].every((x) => x in SECTION_BY_TYPE));
t("layout: registered with default columns", SECTION_BY_TYPE.layout?.defaults.columns === "1-1");
t("layout: unknown preset falls back to two columns", layoutPreset("9-9").cols === 2 && layoutPreset(undefined).cols === 2 && layoutPreset("1-1-1-1").cols === 4);
t("layout: presets are 1-4 columns of safe CSS", Object.values(LAYOUT_PRESETS).every((p) => p.cols >= 1 && p.cols <= 4 && /^[a-z0-9(),. ]+$/.test(p.template)));
const lf = SECTION_BY_TYPE.layout.fields;
const shownFor = (key: string, preset: string) => { const f = lf.find((x) => x.key === key)!; return !f.showIf || f.showIf.equals.includes(preset); };
t("layout: editor shows exactly as many columns as the preset", Object.entries(LAYOUT_PRESETS).every(([k, p]) => ["col1","col2","col3","col4"].filter((c) => shownFor(c, k)).length === p.cols));
t("blocks: unknown kinds and junk removed", cleanBlocks([{ kind: "text" }, { kind: "script" }, null, "x", [1], { kind: "heading", text: "Hi" }]).length === 2 && cleanBlocks("nope").length === 0);
t("blocks: capped per column", cleanBlocks(Array.from({ length: 50 }, () => ({ kind: "spacer" }))).length === MAX_BLOCKS_PER_COLUMN);
t("blocks: no block accepts raw HTML or script (code is only ever the escaped-text field type)", BLOCK_DEFS.every((b) => b.fields.every((f) => !/html|script/i.test(f.key) && (!/code/i.test(f.key) || f.type === "code"))));
t("blocks: default layout content uses known kinds", ["col1", "col2"].every((c) => cleanBlocks(SECTION_BY_TYPE.layout.defaults[c]).length === (SECTION_BY_TYPE.layout.defaults[c] as unknown[]).length));

// Stage 2: save-time validation
t("validate: ordinary sections pass", validateSections(SECTION_DEFS.map((d) => ({ type: d.type, data: structuredClone(d.defaults) }))) === null);
t("validate: duplicate anchors refused", (validateSections([{ type: "rich_text", data: { style: { anchor: "a" } } }, { type: "image", data: { style: { anchor: "A" } } }]) ?? "").includes("unique"));
t("validate: unknown block kind refused", (validateSections([{ type: "layout", data: { col1: [{ kind: "evil" }] } }]) ?? "").includes("recognise"));
t("validate: too many blocks refused", (validateSections([{ type: "layout", data: { col1: Array.from({ length: 21 }, () => ({ kind: "spacer" })) } }]) ?? "").includes("more than"));
t("validate: oversized section refused", (validateSections([{ type: "rich_text", data: { x: "a".repeat(160_000) } }]) ?? "").includes("too large"));
t("validate: malformed style refused", (validateSections([{ type: "rich_text", data: { style: "red" } }]) ?? "").includes("appearance"));

// Reading widths: .container-site must sit in the components layer so max-w-* utilities on the same element apply
{
  const css = require("node:fs").readFileSync(require("node:path").join(__dirname, "../src/app/globals.css"), "utf8") as string;
  const layered = /@layer components\s*\{[\s\S]*?\.container-site\s*\{/.test(css);
  const unlayered = css.replace(/@layer components\s*\{[\s\S]*?\n\}/g, "").match(/^\.container-site\s*\{/m);
  t("css: .container-site is in @layer components (reading widths apply)", layered && !unlayered);
}

// Stage 3: templates (snapshots)
{
  const src = [{ id: "11111111-1111-4111-8111-111111111111", page_id: "x", position: 3, type: "rich_text", label: "  Intro  ", data: { heading: "Hi", style: { background: "navy" } }, visible: false, needs_review: true, review_note: "check" }];
  const snap = snapshotSections(src);
  t("templates: snapshot keeps type, label, content and visibility only", JSON.stringify(snap) === JSON.stringify([{ type: "rich_text", label: "Intro", data: { heading: "Hi", style: { background: "navy" } }, visible: false }]));
  snap[0].data.heading = "changed";
  t("templates: snapshot is a copy (editing it leaves the source alone)", src[0].data.heading === "Hi");
  t("templates: unknown section types are not stored", snapshotSections([{ type: "evil", data: {} }, { type: "image", data: {} }]).length === 1);
  const row = { id: "t1", kind: "page", name: "Landing", description: "", updated_at: "2026-12-06", sections: [{ type: "layout", data: {} }, { type: "nope", data: {} }, "junk", { type: "cta", data: [] }] };
  const parsed = parseTemplate(row);
  t("templates: stored rows read defensively (junk and unknown types dropped)", parsed?.sections.length === 1 && parsed.sections[0].type === "layout" && parsed.sections[0].visible === true);
  t("templates: row with nothing usable is ignored", parseTemplate({ ...row, sections: [{ type: "nope", data: {} }] }) === null && parseTemplate(null) === null && parseTemplate({ ...row, kind: "other" }) === null);
  t("templates: summary", parsed !== null && templateSummary(parsed) === "1 section" && templateSummary({ ...parsed, kind: "section" }) === "Layout (columns and blocks)");
  const one = [{ type: "rich_text", label: null, data: {}, visible: true }];
  t("templates: valid section template accepted", validateTemplate({ kind: "section", name: "Intro", sections: one }) === null);
  t("templates: name required and limited", /name/.test(validateTemplate({ kind: "section", name: "  ", sections: one }) ?? "") && /80/.test(validateTemplate({ kind: "section", name: "x".repeat(81), sections: one }) ?? ""));
  t("templates: section template holds exactly one section", /exactly one/.test(validateTemplate({ kind: "section", name: "x", sections: [...one, ...one] }) ?? ""));
  const many = Array.from({ length: MAX_TEMPLATE_SECTIONS + 1 }, () => one[0]);
  t("templates: page template limited to 40 sections", MAX_TEMPLATE_SECTIONS === 40 && /up to 40/.test(validateTemplate({ kind: "page", name: "x", sections: many }) ?? "") && validateTemplate({ kind: "page", name: "x", sections: many.slice(0, 40) }) === null);
  t("templates: content rules apply (bad layout refused)", /recognise/.test(validateTemplate({ kind: "section", name: "x", sections: [{ type: "layout", label: null, data: { col1: [{ kind: "evil" }] }, visible: true }] }) ?? ""));
  t("templates: missing-table errors recognised", isMissingTableError({ code: "PGRST205", message: "Could not find the table 'public.section_templates'" }) && isMissingTableError({ code: "42P01", message: "x" }) && !isMissingTableError({ code: "23505", message: "dup" }) && !isMissingTableError(null));
  const fs = require("node:fs") as typeof import("node:fs");
  const mig = fs.readFileSync(require("node:path").join(__dirname, "../supabase/migrations/20261206000001_section_templates.sql"), "utf8") as string;
  t("migration: RLS on, admin-only policies, no visitor access, no TRUNCATE", /enable row level security/.test(mig) && (mig.match(/private\.is_admin\(\)/g) ?? []).length >= 5 && /revoke all on table public\.section_templates from anon/.test(mig) && /revoke truncate/.test(mig) && !/to anon/.test(mig.replace(/--.*$/gm, "")));
  t("migration: no SEO or page fields stored", !/seo_|slug|title text/.test(mig));
}

// Rich text where text is applied (backward compatible)
t("rich text: old plain text still renders as paragraphs", richOrPlainHtml("First line\nsecond\n\nNew para") === "<p>First line<br/>second</p><p>New para</p>", richOrPlainHtml("First line\nsecond\n\nNew para"));
t("rich text: old plain text is escaped, never HTML", !richOrPlainHtml("<script>alert(1)</script><b>x</b>").includes("<script") && !richOrPlainHtml("<b>x</b>").includes("<b>"));
const pd = plainToDoc("A\nB\n\nC");
t("rich text: plain text opens in the editor as the same paragraphs", JSON.stringify(pd) === JSON.stringify({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "A" }, { type: "hardBreak" }, { type: "text", text: "B" }] }, { type: "paragraph", content: [{ type: "text", text: "C" }] }] }));
t("rich text: converted plain text renders the same as before", richOrPlainHtml(plainToDoc("A\nB\n\nC")).replace(/<br\s*\/?>/g, "<br/>") === richOrPlainHtml("A\nB\n\nC").replace(/<br\s*\/?>/g, "<br/>"), `${richOrPlainHtml(plainToDoc("A\nB\n\nC"))} vs ${richOrPlainHtml("A\nB\n\nC")}`);
t("rich text: empty values render nothing", richOrPlainHtml("") === "" && richOrPlainHtml(null) === "" && richOrPlainHtml(undefined) === "");
t("rich text: rich documents go through the sanitiser", richOrPlainHtml({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "x", marks: [{ type: "link", attrs: { href: "javascript:alert(1)" } }] }] }] }).includes("javascript") === false);
const fieldType = (sec: string, path: string[]) => { let fs = SECTION_BY_TYPE[sec].fields; let f; for (const k of path) { f = fs.find((x) => x.key === k)!; if (f.type === "items") fs = f.fields; } return f!.type; };
t("rich text: Cards, Timeline and Call to action text use the rich text editor", fieldType("cards", ["items", "body"]) === "richtext" && fieldType("timeline", ["items", "body"]) === "richtext" && fieldType("cta", ["body"]) === "richtext");
t("rich text: Card block text uses the rich text editor", BLOCK_DEFS.find((b) => b.kind === "card")!.fields.find((f) => f.key === "text")!.type === "richtext");
const cb = renderRichText({ type: "doc", content: [{ type: "codeBlock", content: [{ type: "text", text: "<script>alert(1)</script>" }] }, { type: "paragraph", content: [{ type: "text", text: "a<b>", marks: [{ type: "code" }] }] }] });
t("rich text: code blocks and inline code show code as text", cb.includes("<pre>") && cb.includes("&lt;script&gt;") && !cb.includes("<script") && cb.includes("<code>a&lt;b&gt;</code>"), cb);

// Code snippet section and Code block
const snip = renderToStaticMarkup(createElement(CodeSnippet, { code: '<script>alert(1)</script>\n<img src=x onerror=alert(2)>\n', language: "html", filename: "index.html", lineNumbers: true }));
t("code: snippet is shown as escaped text, never run", snip.includes("&lt;script&gt;") && !snip.includes("<script") && !snip.includes("<img") && snip.includes("index.html · HTML"), snip.slice(0, 300));
t("code: line numbers are one line per row", (snip.match(/kyd-code-line/g) ?? []).length === 2);
t("code: scrollable code box is keyboard-focusable and labelled", /<pre tabindex="0" aria-label="index.html · HTML, code"/.test(snip));
t("code: empty code renders nothing", renderToStaticMarkup(createElement(CodeSnippet, { code: "  \n ", language: "text" })) === "");
t("code: section registered under Headers and text, copy on by default", SECTION_BY_TYPE.code_snippet?.category === "text" && SECTION_BY_TYPE.code_snippet.defaults.copy === true);
t("code: Code block available in layouts", cleanBlocks([{ kind: "code", code: "x" }]).length === 1);
t("code: no code field accepts HTML rendering (field type is code, not richtext)", SECTION_BY_TYPE.code_snippet.fields.find((f) => f.key === "code")!.type === "code");

// Skills heading ids
const cats = ["Web Development", "AI & Tools", "Web-Development"];
const ids = cats.map((c) => skillsHeadingId(c, cats));
t("ids contain no spaces or symbols", ids.every((i) => /^[a-z0-9-]+$/.test(i)), ids.join(", "));
t("ids are unique even for similar names", new Set(ids).size === ids.length, ids.join(", "));

// Impact counters (sample values only)
const savedCounters = [
  { value: "20+", label: "Saved before verification existed" },
  { value: "1,250+", label: "Verified", icon: "students", verified: true },
  { value: "", label: "No value", verified: true },
  { value: "5", label: "Text is not a yes", verified: "true" },
];
t("counters: only verified figures are public", JSON.stringify(readCounters(savedCounters).map((c) => c.label)) === '["Verified"]');
t("counters: draft preview also gets the unverified ones, marked", readCounters(savedCounters, true).filter((c) => !c.verified).length === 2);
t("counters: junk and unknown icons handled", readCounters("x").length === 0 && readCounters([null, "a", []], true).length === 0 && readCounters([{ value: "1", label: "a", icon: "evil", verified: true }])[0].icon === "none");
t("counters: text around the number kept", JSON.stringify(parseCount("£1,250.50+")) === JSON.stringify({ prefix: "£", suffix: "+", target: 1250.5, decimals: 2, grouped: true }));
t("counters: values without exactly one number don't count", ["24/7", "2019–2026", "Many", "1,25", "0"].every((v) => parseCount(v) === null));
t("counters: starts at zero, keeps its format, ends exactly as typed", countAt("1,250+", 0) === "0+" && countAt("4.5/", 0) === "0.0/" && countAt("2000+", 0.99) === "1999+" && ["1,250+", "007", "98 %", "24/7"].every((v) => countAt(v, 1) === v));
t("counters: every value shown mid-count is at or below the target", [0, 0.2, 0.5, 0.9, 0.999].every((p) => Number(countAt("88", p)) <= 88));
t("counters: same pace as the example (cubic ease-out)", easeOut(0) === 0 && easeOut(0.5) === 0.875 && easeOut(1) === 1 && countAt("1,000", 0.5) === "875");
t("counters: only percentages up to 100 get a bar", percentOf("98%") === 98 && percentOf("4.5 %") === 4.5 && ["150%", "88+", "24/7", "-5%", "1,250+"].every((v) => percentOf(v) === null));
const counterHtml = renderToStaticMarkup(createElement(StatCounters, { items: readCounters(savedCounters) }));
t("counters: the page arrives with the final figure in it", (counterHtml.match(/1,250\+/g) ?? []).length === 2 && !counterHtml.includes("Preview only"), counterHtml);
t("counters: CMS offers every icon and the verified switch", SECTION_BY_TYPE.stats.fields.some((f) => f.type === "items" && f.fields.some((x) => x.key === "verified") && f.fields.some((x) => x.type === "select" && x.options.length === COUNTER_ICONS.length)));

// Testimonials (sample text only)
const q = { quote: "Sample text", name: "Sample Person" };
const savedQuotes = [q, { ...q, permission: true }, { ...q, permission: true, hidden: true }, { ...q, permission: "true" }, { quote: "No name", permission: true }, { name: "No quote", permission: true }];
t("testimonials: only named quotes with permission that are not hidden are public", readTestimonials(savedQuotes).length === 1);
t("testimonials: draft preview says why the others are withheld", JSON.stringify(readTestimonials(savedQuotes, true).map((x) => x.withheld)) === '["permission",null,"hidden","permission"]');
t("testimonials: source links must be https", ["javascript:alert(1)", "http://a.b", "//a.b", "/x"].every((u) => readTestimonials([{ ...q, permission: true, source: "google", source_url: u }])[0].sourceUrl === ""));
t("testimonials: source names", readTestimonials([{ ...q, permission: true, source: "google" }])[0].source === "Google review" && readTestimonials([{ ...q, permission: true, source: "other", source_name: "School newsletter" }])[0].source === "School newsletter" && readTestimonials([{ ...q, permission: true }])[0].source === "");
t("testimonials: pasted quotation marks are not doubled", readTestimonials([{ ...q, quote: "“Sample”", permission: true }])[0].quote === "Sample");
t("testimonials: initials", initials("Sample Middle Person") === "SP" && initials("Sample") === "S" && initials("สมชาย ใจดี").length > 0 && initials("") === "");
t("testimonials: photo uses the media library", collectMediaIds([{ items: [{ photo_id: "759805e6-2fac-5842-9963-b6519eef1e27" }] }]).size === 1);

console.log(`\n${n - fail} of ${n} passed`);
process.exit(fail ? 1 : 0);

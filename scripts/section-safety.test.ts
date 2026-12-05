// Run: npm run test:sections  (no network, no database)
// Checks the section-safety rules: rich-text sanitising, frame sandbox, embed sizes, valid ids.
import { sanitize, isAllowedRichTextFrame, renderRichText } from "../src/lib/richtext/render";
import { EMBED_SANDBOX, SECTION_BY_TYPE, embedAspectRatio, toEmbedUrl } from "../src/lib/sections";
import { skillsHeadingId } from "../src/components/blocks/SkillsFilter";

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

// Skills heading ids
const cats = ["Web Development", "AI & Tools", "Web-Development"];
const ids = cats.map((c) => skillsHeadingId(c, cats));
t("ids contain no spaces or symbols", ids.every((i) => /^[a-z0-9-]+$/.test(i)), ids.join(", "));
t("ids are unique even for similar names", new Set(ids).size === ids.length, ids.join(", "));

console.log(`\n${n - fail} of ${n} passed`);
process.exit(fail ? 1 : 0);

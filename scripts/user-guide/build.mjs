#!/usr/bin/env node
/**
 * Builds the KTM EduTech user guide from docs/user-guide/ into three outputs:
 *
 *   1. src/generated/user-guide.json          – the interactive guide at /admin/help
 *   2. docs/user-guide/dist/<name>.pdf        – print edition (Chrome, CSS paged media)
 *   3. docs/user-guide/dist/<name>.epub       – e-book edition (Pandoc, EPUB 3)
 *
 * Needs (on the maintainer's machine only, never on Netlify):
 *   - pandoc 3.x                 (Markdown → HTML, and the EPUB)
 *   - Google Chrome or Chromium  (PDF and cover image). Set CHROME=/path/to/chrome if not found.
 *   - pdftotext (poppler-utils)  (page numbers in the PDF contents; optional)
 *
 * Usage:  node scripts/user-guide/build.mjs [--web-only]
 * See docs/user-guide/README.md.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SRC = path.join(ROOT, "docs/user-guide");
const DIST = path.join(SRC, "dist");
const OUT_JSON = path.join(ROOT, "src/generated/user-guide.json");
const BASE_NAME = "ktm-edutech-cms-user-guide";
const WEB_BASE = "/admin/help";
const WEB_FILES = "/admin/help-files";
const webOnly = process.argv.includes("--web-only");

const manifest = JSON.parse(fs.readFileSync(path.join(SRC, "guide.json"), "utf8"));
const builtOn = new Date().toISOString().slice(0, 10);

// ---------------------------------------------------------------- helpers
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const strip = (html) => html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();

function run(cmd, args, opts = {}) {
  return execFileSync(cmd, args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, ...opts });
}

function findChrome() {
  if (process.env.CHROME) return process.env.CHROME;
  const candidates = [
    "google-chrome", "google-chrome-stable", "chromium", "chromium-browser",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
  ];
  for (const c of candidates) {
    try {
      run(c, ["--version"], { stdio: ["ignore", "pipe", "ignore"] });
      return c;
    } catch {
      /* try next */
    }
  }
  throw new Error("Chrome not found. Install Google Chrome or set CHROME=/path/to/chrome.");
}

function frontmatter(text) {
  const m = text.match(/^---\n([\s\S]*?)\n---\n/);
  if (!m) throw new Error("Missing frontmatter");
  const meta = {};
  for (const line of m[1].split("\n")) {
    const i = line.indexOf(":");
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return { meta, body: text.slice(m[0].length) };
}

// ---------------------------------------------------------------- read chapters
const order = [];
const parts = manifest.parts.map((p) => ({ ...p }));
const chapters = {};
for (const part of parts) {
  for (const id of part.chapters) {
    const file = path.join(SRC, "content", `${id}.md`);
    const { meta, body } = frontmatter(fs.readFileSync(file, "utf8"));
    if (!meta.title) throw new Error(`${id}.md has no title`);
    const raw = run("pandoc", ["-f", "markdown", "-t", "html5", "--wrap=none", "--no-highlight"], { input: body });
    // Raw HTML in the Markdown is passed through by Pandoc; refuse active elements (write them in `backticks`).
    const active = raw.match(/<(script|iframe|object|embed|style|form|input(?![^>]*type="checkbox"))\b/i);
    if (active) throw new Error(`${id}.md contains a raw <${active[1]}> tag. Put it in backticks so it is shown as text.`);
    chapters[id] = { id, part: part.id, partTitle: part.title, title: meta.title, summary: meta.summary ?? "", time: meta.time ?? "", raw };
    order.push(id);
  }
}
const known = new Set(order);
for (const p of parts) for (const id of p.chapters) if (!fs.existsSync(path.join(SRC, "content", `${id}.md`))) throw new Error(`Missing ${id}.md`);
for (const f of fs.readdirSync(path.join(SRC, "content"))) {
  if (f.endsWith(".md") && !known.has(f.replace(/\.md$/, ""))) console.warn(`warning: content/${f} is not listed in guide.json`);
}

// ---------------------------------------------------------------- ids and links
// Every heading id becomes "<chapter>--<id>" so ids are unique across the whole book.
const anchorOwner = new Map(); // bare id -> chapter (first wins), for cross-chapter #anchor links
for (const id of order) {
  const c = chapters[id];
  c.ids = new Set([...c.raw.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  for (const a of c.ids) if (!anchorOwner.has(a)) anchorOwner.set(a, id);
}

/** Resolves "#x" written in chapter `from` to { chapter, anchor|null }. */
function resolve(from, target) {
  if (known.has(target)) return { chapter: target, anchor: null };
  if (chapters[from].ids.has(target)) return { chapter: from, anchor: `${from}--${target}` };
  const owner = anchorOwner.get(target);
  if (owner) return { chapter: owner, anchor: `${owner}--${target}` };
  throw new Error(`Broken link #${target} in ${from}.md`);
}

function rewrite(html, from, mode) {
  html = html.replace(/ id="([^"]+)"/g, (_, a) => ` id="${from}--${a}"`);
  html = html.replace(/href="#([^"]+)"/g, (_, t) => {
    const r = resolve(from, t);
    if (mode === "web") {
      if (r.chapter === from && r.anchor) return `href="#${r.anchor}"`;
      return `href="${WEB_BASE}/${r.chapter}${r.anchor ? `#${r.anchor}` : ""}"`;
    }
    return `href="#${r.anchor ?? `ch-${r.chapter}`}"`;
  });
  html = html.replace(/<a href="(https?:\/\/[^"]+)"/g, '<a href="$1" target="_blank" rel="noopener noreferrer"');
  return html;
}

// ---------------------------------------------------------------- block transforms
const CALLOUTS = { tip: "Tip", note: "Note", warning: "Warning", important: "Important", planned: "Not available yet" };
const div = (cls) => new RegExp(`<div class="${cls}"([^>]*)>([\\s\\S]*?)</div>`, "g");
const items = (html) => [...html.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => m[1].replace(/<\/?label>/g, ""));

function transform(html, chapterId, mode) {
  let n = 0;
  for (const [cls, label] of Object.entries(CALLOUTS)) {
    html = html.replace(div(cls), (_, _a, inner) =>
      mode === "web"
        ? `<aside class="callout callout-${cls}" role="note" aria-label="${label}"><p class="callout-title">${label}</p>${inner}</aside>`
        : `<div class="callout callout-${cls}" data-g><p class="callout-title">${label}</p>${inner}</div>`,
    );
  }
  html = html.replace(div("details"), (_, attrs, inner) => {
    const summary = (attrs.match(/data-summary="([^"]*)"/) ?? [])[1] ?? "More";
    return mode === "web"
      ? `<details class="disclosure"><summary>${summary}</summary><div class="disclosure-body">${inner}</div></details>`
      : `<div class="callout callout-details" data-g><p class="callout-title">${summary}</p>${inner}</div>`;
  });
  html = html.replace(div("steps"), (_, _a, inner) => inner.replace(/<ol[^>]*>/, '<ol class="steps">'));
  html = html.replace(div("legend"), (_, _a, inner) => inner.replace(/<ol[^>]*>/, '<ol class="legend">'));
  html = html.replace(div("checklist"), (_, _a, inner) => {
    const list = items(inner).map((t) => t.replace(/<input[^>]*>/, ""));
    if (mode === "web") {
      const lis = list.map((t) => `<li><label><input type="checkbox" data-check="${chapterId}:${n++}" /> <span>${t}</span></label></li>`).join("");
      return `<div class="checklist" data-g role="group" aria-label="Checklist"><p class="checklist-title">Checklist</p><ul>${lis}</ul></div>`;
    }
    return `<div class="checklist" data-g><p class="callout-title">Checklist</p><ul>${list.map((t) => `<li>☐ ${t}</li>`).join("")}</ul></div>`;
  });
  let q = 0;
  html = html.replace(div("quiz"), (_, _a, inner) => {
    const question = (inner.match(/<p>([\s\S]*?)<\/p>/) ?? [])[1] ?? "";
    const list = inner.match(/<ul class="task-list">([\s\S]*?)<\/ul>/)?.[1] ?? "";
    const explanation = inner.split("</ul>").slice(1).join("</ul>").trim();
    const opts = items(list).map((t) => ({ correct: /checked/.test(t), text: t.replace(/<input[^>]*>/, "").trim() }));
    if (opts.filter((o) => o.correct).length !== 1) throw new Error(`Quiz in ${chapterId}.md needs exactly one [x] answer`);
    const id = `${chapterId}-quiz-${q++}`;
    if (mode === "web") {
      const buttons = opts.map((o) => `<li><button type="button" class="quiz-option" data-correct="${o.correct}">${o.text}</button></li>`).join("");
      return `<div class="quiz" data-g data-quiz="${id}"><p class="quiz-label">Knowledge check</p><p class="quiz-question" id="${id}-q">${strip(question)}</p><ul class="quiz-options" aria-labelledby="${id}-q">${buttons}</ul><div class="quiz-feedback" aria-live="polite" hidden><p class="quiz-result"></p>${explanation}</div></div>`;
    }
    const letter = (i) => String.fromCharCode(65 + i);
    const ans = opts.findIndex((o) => o.correct);
    return `<div class="quiz" data-g><p class="callout-title">Knowledge check</p><p><strong>${strip(question)}</strong></p><ol type="A">${opts.map((o) => `<li>${o.text}</li>`).join("")}</ol><p class="answer"><strong>Answer: ${letter(ans)}.</strong> ${strip(explanation)}</p></div>`;
  });
  if (/<div class="(tip|note|warning|important|planned|details|steps|legend|checklist|quiz)"(?![^>]*data-g)/.test(html)) {
    throw new Error(`Unprocessed block in ${chapterId}.md (nested blocks are not supported)`);
  }
  html = html.replace(/ data-g/g, "");
  html = html.replace(/<table>/g, '<div class="table-wrap"><table>').replace(/<\/table>/g, "</table></div>");
  return html;
}

function images(html, mode) {
  return html.replace(/<img src="images\/([^"]+)"([^>]*)>/g, (_, file, rest) => {
    if (!fs.existsSync(path.join(DIST, "images", file))) throw new Error(`Image images/${file} not found in dist/images (run annotate.py?)`);
    if (mode === "web") return `<a class="figure-link" href="${WEB_FILES}/images/${file}" target="_blank" rel="noopener"><img src="${WEB_FILES}/images/${file}"${rest.replace(/\s*\/$/, "")} loading="lazy" decoding="async" /></a>`;
    if (mode === "pdf") return `<img src="${path.join(DIST, "images", file)}"${rest}>`;
    return `<img src="images/${file}"${rest}>`;
  });
}

// ---------------------------------------------------------------- copy SVG diagrams
fs.mkdirSync(path.join(DIST, "images"), { recursive: true });
for (const f of fs.readdirSync(path.join(SRC, "images"))) {
  if (f.endsWith(".svg")) fs.copyFileSync(path.join(SRC, "images", f), path.join(DIST, "images", f));
}

// ---------------------------------------------------------------- 1. web JSON
const web = { meta: { ...manifest, builtOn, pdf: `${BASE_NAME}.pdf`, epub: `${BASE_NAME}.epub` }, parts: parts.map(({ id, title, icon, chapters: c }) => ({ id, title, icon, chapters: c })), chapters: {}, search: [] };
for (const id of order) {
  const c = chapters[id];
  const html = images(transform(rewrite(c.raw, id, "web"), id, "web"), "web");
  const toc = [...html.matchAll(/<h([23]) id="([^"]+)">([\s\S]*?)<\/h\1>/g)].map((m) => ({ level: Number(m[1]), id: m[2], text: strip(m[3]) }));
  web.chapters[id] = { id, part: c.part, title: c.title, summary: c.summary, time: c.time, html, toc };
  // Search index: one entry per section (text before the first h2 belongs to the chapter itself).
  const chunks = html.split(/(?=<h[23] id=")/);
  for (const chunk of chunks) {
    const h = chunk.match(/^<h[23] id="([^"]+)">([\s\S]*?)<\/h[23]>/);
    const text = strip(chunk.replace(/^<h[23][^>]*>[\s\S]*?<\/h[23]>/, "")).slice(0, 1200);
    web.search.push({ chapter: id, anchor: h ? h[1] : null, heading: h ? strip(h[2]) : c.title, text });
  }
}
fs.mkdirSync(path.dirname(OUT_JSON), { recursive: true });
fs.writeFileSync(OUT_JSON, JSON.stringify(web) + "\n");
console.log(`web: ${path.relative(ROOT, OUT_JSON)} (${order.length} chapters, ${web.search.length} search entries)`);
if (webOnly) process.exit(0);

// ---------------------------------------------------------------- shared book HTML (PDF + EPUB)
function bookBody(mode) {
  const out = [];
  for (const part of parts) {
    out.push(mode === "pdf"
      ? `<section class="part-divider" id="part-${part.id}"><p class="part-letter">Part ${part.id}</p><h1 class="part-title">${esc(part.title)}</h1><ol class="part-chapters">${part.chapters.map((id) => `<li><a href="#ch-${id}">${esc(chapters[id].title)}</a></li>`).join("")}</ol></section>`
      : `<h1 id="part-${part.id}">Part ${part.id}: ${esc(part.title)}</h1>`);
    for (const id of part.chapters) {
      const c = chapters[id];
      let html = images(transform(rewrite(c.raw, id, "book"), id, "book"), mode);
      // Chapter headings sit one level below the part in the EPUB; in the PDF h1 is the chapter title.
      if (mode === "epub") html = html.replace(/<(\/?)h([2-5])/g, (_, s, l) => `<${s}h${Number(l) + 1}`);
      const h = mode === "epub" ? "h2" : "h1";
      const marker = mode === "pdf" ? `<span class="pdf-marker">[[ch:${id}]]</span>` : "";
      if (mode === "pdf") {
        out.push(`<section class="chapter" id="sec-${id}" style="page: ch-${id}">${marker}<${h} id="ch-${id}" class="chapter-title">${esc(c.title)}</${h}><p class="chapter-summary">${esc(c.summary)}</p>${html}</section>`);
      } else {
        // No <section> wrapper and classes on <div>s only: Pandoc's HTML reader keeps div classes and splits at h2.
        html = html.replace(/<ol class="(steps|legend)">([\s\S]*?)<\/ol>/g, '<div class="$1"><ol>$2</ol></div>');
        out.push(`<${h} id="ch-${id}">${esc(c.title)}</${h}><div class="chapter-summary"><p>${esc(c.summary)}</p></div>${html}`);
      }
    }
  }
  return out.join("\n");
}

const fontFaces = (dir) => `
@font-face { font-family: "Poppins"; src: url("${dir}/Poppins-Regular.ttf"); font-weight: 400; }
@font-face { font-family: "Poppins"; src: url("${dir}/Poppins-Italic.ttf"); font-weight: 400; font-style: italic; }
@font-face { font-family: "Poppins"; src: url("${dir}/Poppins-Medium.ttf"); font-weight: 500 600; }
@font-face { font-family: "Poppins"; src: url("${dir}/Poppins-Bold.ttf"); font-weight: 700; }
@font-face { font-family: "Anton"; src: url("${dir}/Anton-Regular.ttf"); }`;

const chrome = webOnly ? null : findChrome();
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ktm-guide-"));
const fontsDir = path.join(SRC, "assets/fonts");
const logo = path.join(SRC, "assets/logo-on-navy.png");

function coverHtml(forImage) {
  return `<section class="cover${forImage ? " cover-image" : ""}">
  <img class="cover-logo" src="${logo}" alt="KTM EduTech" />
  <div class="cover-text">
    <p class="cover-kicker">Website content manager</p>
    <h1 class="cover-title">${esc(manifest.subtitle.split(" and ")[0])}</h1>
    <p class="cover-sub">and User Documentation</p>
    <p class="cover-site">www.kydmasong.net</p>
  </div>
  <div class="cover-foot"><span>Version ${esc(manifest.version)}</span><span>${new Date(builtOn).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</span></div>
</section>`;
}

// ---------------------------------------------------------------- 2. PDF
function pdfHtml(pageNumbers) {
  const css = fs.readFileSync(path.join(SRC, "assets/print.css"), "utf8");
  const named = order.map((id) => `@page ch-${id} { @top-left { content: "${chapters[id].title.replace(/"/g, '\\"')}"; } }`).join("\n");
  const toc = parts.map((p) => `<li class="toc-part"><a href="#part-${p.id}"><span>Part ${p.id} · ${esc(p.title)}</span></a><ol>${p.chapters.map((id) => `<li><a href="#ch-${id}"><span>${esc(chapters[id].title)}</span><span class="toc-page">${pageNumbers[id] ?? ""}</span></a></li>`).join("")}</ol></li>`).join("");
  return `<!DOCTYPE html><html lang="${manifest.language}"><head><meta charset="utf-8"><title>${esc(manifest.title)} – ${esc(manifest.subtitle)}</title>
<meta name="author" content="${esc(manifest.author)}"><meta name="description" content="${esc(manifest.subtitle)} for the kydmasong.net content manager.">
<style>${fontFaces(fontsDir)}\n${css}\n${named}</style></head><body>
${coverHtml(false)}
<section class="toc-page-wrap"><h1 class="toc-title">Contents</h1><ol class="toc">${toc}</ol>
<p class="toc-note">Applies to: ${esc(manifest.appliesTo)}. Built ${builtOn}. The online edition is in the content manager under <strong>Help &amp; guides</strong>.</p></section>
${bookBody("pdf")}
</body></html>`;
}

function printPdf(html, out) {
  const file = path.join(tmp, "book.html");
  fs.writeFileSync(file, html);
  run(chrome, ["--headless=new", "--disable-gpu", "--no-sandbox", "--allow-file-access-from-files", "--no-pdf-header-footer", "--generate-pdf-document-outline", `--print-to-pdf=${out}`, `file://${file}`], { stdio: ["ignore", "ignore", "pipe"] });
}

const pdfOut = path.join(DIST, `${BASE_NAME}.pdf`);
printPdf(pdfHtml({}), pdfOut);
let pageNumbers = {};
try {
  const pages = run("pdftotext", ["-enc", "UTF-8", pdfOut, "-"]).split("\f");
  pages.forEach((text, i) => {
    for (const m of text.matchAll(/\[\[ch:([a-z0-9-]+)\]\]/g)) pageNumbers[m[1]] ??= i + 1;
  });
  const missing = order.filter((id) => !pageNumbers[id]);
  if (missing.length) console.warn(`warning: no page found for ${missing.join(", ")}`);
  // Final pass: real page numbers, and the invisible chapter markers removed (they are absolutely
  // positioned, so removing them does not move anything).
  printPdf(pdfHtml(pageNumbers).replace(/<span class="pdf-marker">[^<]*<\/span>/g, ""), pdfOut);
} catch (e) {
  console.warn(`warning: pdftotext unavailable, contents page has no page numbers (${e.message.split("\n")[0]})`);
  pageNumbers = {};
}
console.log(`pdf: ${path.relative(ROOT, pdfOut)} (${(fs.statSync(pdfOut).size / 1024).toFixed(0)} KB)`);

// ---------------------------------------------------------------- 3. EPUB
const coverPng = path.join(DIST, "cover.png");
{
  const css = fs.readFileSync(path.join(SRC, "assets/print.css"), "utf8");
  const file = path.join(tmp, "cover.html");
  fs.writeFileSync(file, `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${fontFaces(fontsDir)}\n${css}\nhtml,body{margin:0;width:1600px;height:2400px;overflow:hidden}</style></head><body>${coverHtml(true)}</body></html>`);
  run(chrome, ["--headless=new", "--disable-gpu", "--no-sandbox", "--allow-file-access-from-files", "--hide-scrollbars", "--window-size=1600,2400", `--screenshot=${coverPng}`, `file://${file}`], { stdio: ["ignore", "ignore", "pipe"] });
}
const epubOut = path.join(DIST, `${BASE_NAME}.epub`);
{
  const file = path.join(tmp, "book-epub.html");
  fs.writeFileSync(file, `<!DOCTYPE html><html lang="${manifest.language}"><head><meta charset="utf-8"><title>${esc(manifest.title)}</title></head><body>${bookBody("epub")}</body></html>`);
  const meta = path.join(tmp, "meta.yaml");
  fs.writeFileSync(meta, [
    `title: "${manifest.title}: ${manifest.subtitle}"`,
    `creator:\n  - role: author\n    text: "${manifest.author}"`,
    `publisher: "${manifest.author}"`,
    `lang: ${manifest.language}`,
    `date: ${builtOn}`,
    `description: "Getting started guide, tutorials, feature reference and troubleshooting for the kydmasong.net content manager. ${manifest.appliesTo}."`,
    `rights: "© ${builtOn.slice(0, 4)} KTM EduTech. For administrators of kydmasong.net."`,
    `identifier:\n  - scheme: URN\n    text: "urn:ktm-edutech:cms-user-guide:${manifest.version}"`,
  ].join("\n") + "\n");
  const args = [file, "-f", "html", "-t", "epub3", "-o", epubOut, "--metadata-file", meta,
    "--split-level=2", "--toc", "--toc-depth=2", "--css", path.join(SRC, "assets/epub.css"),
    "--epub-cover-image", coverPng, "--resource-path", `${DIST}:${tmp}`];
  for (const f of fs.readdirSync(fontsDir)) if (f.endsWith(".ttf")) args.push("--epub-embed-font", path.join(fontsDir, f));
  run("pandoc", args, { cwd: DIST });
}
console.log(`epub: ${path.relative(ROOT, epubOut)} (${(fs.statSync(epubOut).size / 1024).toFixed(0)} KB)`);
fs.rmSync(tmp, { recursive: true, force: true });

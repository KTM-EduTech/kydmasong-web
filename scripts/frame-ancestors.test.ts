// Run: npm run build && npm run test:frames
// Checks the embedding allowlist (src/lib/frame-ancestors.ts) and the header rules Next.js actually compiled
// into .next/routes-manifest.json, so the test covers what Netlify serves, not just our own helper code.
import { readFileSync, existsSync } from "node:fs";
import {
  EMBED_ANCESTORS,
  EMBEDDABLE_PATHS,
  assertFrameAncestorConfig,
  embeddableFrameAncestors,
  isEmbeddablePath,
} from "../src/lib/frame-ancestors";

let fail = 0;
let count = 0;
function t(name: string, pass: boolean, detail = "") {
  count++;
  if (!pass) fail++;
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail && !pass ? `  → ${detail}` : ""}`);
}

/* ---- the lists themselves ---- */
let configOk = true;
try {
  assertFrameAncestorConfig();
} catch (e) {
  configOk = false;
  console.log(String(e));
}
t("config: lists pass the build-time assertion", configOk);
t("config: only RespoTester may frame approved pages", EMBED_ANCESTORS.length === 1 && EMBED_ANCESTORS[0] === "https://responsive.ktmedu.dev");
t("config: no wildcard origin", EMBED_ANCESTORS.every((o) => !o.includes("*")));
t("config: directive keeps 'self'", embeddableFrameAncestors() === "frame-ancestors 'self' https://responsive.ktmedu.dev");
for (const p of ["/admin", "/admin/login", "/api/preview", "/contact-us", "/privacy-policy", "/terms-and-conditions", "/cookie-policy"]) {
  t(`config: ${p} is not embeddable`, !isEmbeddablePath(p));
}
t("guard: exact match only (no prefix match)", !isEmbeddablePath("/about/x") && !isEmbeddablePath("/projects/new-project"));
t("guard: capitals and trailing slash are not approved", !isEmbeddablePath("/About") && !isEmbeddablePath("/about/"));
t("guard: encoded spelling is not approved", !isEmbeddablePath("/%61bout"));

/* ---- the compiled header rules ---- */
const MANIFEST = ".next/routes-manifest.json";
if (!existsSync(MANIFEST)) {
  t("manifest: .next/routes-manifest.json exists (run `npm run build` first)", false);
} else {
  type Rule = { source: string; regex: string; headers: { key: string; value: string }[] };
  const rules: Rule[] = JSON.parse(readFileSync(MANIFEST, "utf8")).headers;

  // Next.js matches header sources case-insensitively (build-custom-route.js: sensitive: false).
  // Later rules override earlier ones for the same key, as in the server.
  const headersFor = (path: string) => {
    const out = new Map<string, string>();
    let matched = 0;
    for (const r of rules) {
      if (!new RegExp(r.regex, "i").test(path)) continue;
      if (r.headers.some((h) => h.key === "Content-Security-Policy")) matched++;
      for (const h of r.headers) out.set(h.key.toLowerCase(), h.value);
    }
    return { out, matched };
  };
  const ancestors = (path: string) => /frame-ancestors [^;]*/.exec(headersFor(path).out.get("content-security-policy") ?? "")?.[0] ?? "(none)";
  const xfo = (path: string) => headersFor(path).out.get("x-frame-options") ?? "(none)";
  const RELAXED = "frame-ancestors 'self' https://responsive.ktmedu.dev";
  const STRICT = "frame-ancestors 'self'";

  for (const p of EMBEDDABLE_PATHS) {
    t(`approved ${p}: RespoTester allowed, no X-Frame-Options`, ancestors(p) === RELAXED && xfo(p) === "(none)", `${ancestors(p)} / ${xfo(p)}`);
  }

  const blocked = [
    "/admin", "/admin/", "/admin/login", "/admin/pages/123", "/admin/help/welcome",
    "/api/preview", "/api/preview/exit", "/api/keepalive",
    "/contact-us", "/privacy-policy", "/terms-and-conditions", "/cookie-policy", "/site-map", "/siteskit",
    "/does-not-exist", "/projects/new-project", "/blog/another-post",
    "/about/admin", "/aboutx", "/about-us", "/xabout", "/projects/ktm-edutech/edit",
    "/%61bout", "/about%2F", "/about%00", "/about;x", "/about.json", "/about.rsc",
    "//about", "/./about", "/about/..", "/blog/new-tools-for-google-sites",
    "/sitemap.xml", "/robots.txt", "/_next/static/chunks/app.js",
  ];
  for (const p of blocked) {
    t(`blocked ${p}: only this site may frame it, X-Frame-Options SAMEORIGIN`, ancestors(p) === STRICT && xfo(p) === "SAMEORIGIN", `${ancestors(p)} / ${xfo(p)}`);
  }

  // Spellings that Next.js serves as the same approved page (it lower-cases slugs) or redirects (trailing slash).
  for (const p of ["/About", "/ABOUT", "/about/", "/Projects/KTM-EduTech"]) {
    t(`variant ${p}: one consistent group (relaxed, no X-Frame-Options)`, ancestors(p) === RELAXED && xfo(p) === "(none)", `${ancestors(p)} / ${xfo(p)}`);
  }

  // Every path is covered by exactly one CSP rule, so no header is ever set twice with different values.
  for (const p of [...EMBEDDABLE_PATHS, ...blocked, "/About", "/about/"]) {
    const { matched } = headersFor(p);
    if (matched !== 1) t(`single CSP rule for ${p}`, false, `${matched} rules`);
  }
  t("every path matches exactly one CSP rule", true);

  // Other security headers are unchanged everywhere.
  for (const p of ["/", "/about", "/admin/login", "/contact-us"]) {
    const h = headersFor(p).out;
    t(`common headers on ${p}`, h.get("x-content-type-options") === "nosniff" && !!h.get("strict-transport-security") && !!h.get("permissions-policy") && /frame-src https:\/\/www\.google\.com/.test(h.get("content-security-policy") ?? ""));
  }
}

console.log(`\n${count - fail}/${count} passed`);
process.exit(fail ? 1 : 0);

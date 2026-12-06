// Run: npm run test:embed   (no network: DNS answers and HTTP responses are simulated)
import { analyseFrameHeaders, filterAllow, normaliseDomain, parseEmbedUrl, readSnippet, resolveEmbed, sandboxFor } from "../src/lib/embeds";
import { checkEmbeddable, isPublicAddress, type CheckDeps } from "../src/lib/embed-check";
import { FRAME_ALLOWED_HOSTS, frameSrcDirective, isFrameAllowedHost } from "../src/lib/frame-hosts";
import { parseSettings } from "../src/lib/settings";
import { readFileSync } from "node:fs";
import { FRAME_ANCESTOR_ORIGINS, buildSecurityHeaders, isValidAncestorOrigin } from "../src/lib/security-headers";

let fail = 0;
let count = 0;
function t(name: string, pass: boolean, detail = "") {
  count++;
  if (!pass) fail++;
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail && !pass ? `  → ${detail}` : ""}`);
}
const H = (h: Record<string, string>) => ({ get: (n: string) => h[n.toLowerCase()] ?? null });
const APPROVED = ["sites.google.com", "docs.google.com", "www.youtube-nocookie.com"];
const OUR = "www.kydmasong.net";

(async () => {
  /* ---- approved hosts ---- */
  t("domain: full URL is reduced to its host", normaliseDomain("https://Sites.Google.com/view/x") === "sites.google.com");
  t("domain: wildcard refused", normaliseDomain("*.google.com") === null);
  t("domain: IP address refused", normaliseDomain("10.0.0.1") === null);
  t("domain: localhost and .local refused", normaliseDomain("localhost") === null && normaliseDomain("printer.local") === null);
  t("domain: URL with port refused", normaliseDomain("https://docs.google.com:8443") === null);
  t("domain: garbage refused", normaliseDomain("not a host") === null && normaliseDomain("") === null);

  /* ---- URL rules ---- */
  const p = (u: string) => {
    const r = parseEmbedUrl(u, APPROVED);
    return r.ok ? "ok" : r.problem;
  };
  t("url: approved https address accepted", p("https://sites.google.com/view/demo") === "ok");
  t("url: http refused", p("http://sites.google.com/view/demo") === "not-https");
  t("url: javascript: refused", p("javascript:alert(1)") === "not-https");
  t("url: credentials refused", p("https://user:pw@sites.google.com/") === "credentials");
  t("url: custom port refused", p("https://sites.google.com:8443/") === "port");
  t("url: host not on the list refused", p("https://evil.example.com/") === "not-approved");
  t("url: look-alike host refused", p("https://sites.google.com.evil.com/") === "not-approved");
  t("url: subdomain of approved host not implied", p("https://x.docs.google.com/") === "not-approved");
  t("url: IP literal refused", p("https://127.0.0.1/") !== "ok" && p("https://[::1]/") !== "ok");

  /* ---- address classification (SSRF) ---- */
  for (const ip of ["127.0.0.1", "10.1.2.3", "172.16.0.1", "172.31.255.255", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "224.0.0.1", "255.255.255.255", "198.18.0.1", "::1", "::", "fd00::1", "fe80::1", "ff02::1", "::ffff:127.0.0.1", "::ffff:7f00:1", "::ffff:10.0.0.1", "64:ff9b::a00:1", "2002:a00:1::1", "2001:db8::1"]) {
    t(`ssrf: ${ip} is not public`, !isPublicAddress(ip));
  }
  for (const ip of ["8.8.8.8", "142.250.72.14", "2607:f8b0:4005:80b::200e", "2606:4700::1111"]) t(`ssrf: ${ip} is public`, isPublicAddress(ip));
  t("ssrf: not an IP at all", !isPublicAddress("docs.google.com"));

  /* ---- frame headers ---- */
  const v = (h: Record<string, string>) => analyseFrameHeaders(H(h), OUR).status;
  t("headers: none → embeddable", v({}) === "embeddable");
  t("headers: X-Frame-Options DENY → blocked", v({ "x-frame-options": "DENY" }) === "blocked");
  t("headers: X-Frame-Options SAMEORIGIN → blocked", v({ "x-frame-options": "sameorigin" }) === "blocked");
  t("headers: frame-ancestors 'self' → blocked", v({ "content-security-policy": "default-src 'self'; frame-ancestors 'self'" }) === "blocked");
  t("headers: frame-ancestors 'none' → blocked", v({ "content-security-policy": "frame-ancestors 'none'" }) === "blocked");
  t("headers: frame-ancestors * → embeddable", v({ "content-security-policy": "frame-ancestors *" }) === "embeddable");
  t("headers: frame-ancestors lists this site → embeddable", v({ "content-security-policy": "frame-ancestors https://www.kydmasong.net" }) === "embeddable");
  t("headers: frame-ancestors *.kydmasong.net → embeddable", v({ "content-security-policy": "frame-ancestors 'self' *.kydmasong.net" }) === "embeddable");
  t("headers: frame-ancestors other sites only → blocked", v({ "content-security-policy": "frame-ancestors https://partner.example" }) === "blocked");
  t("headers: CSP takes precedence over X-Frame-Options", v({ "content-security-policy": "frame-ancestors *", "x-frame-options": "SAMEORIGIN" }) === "embeddable");
  t("headers: report-only CSP is ignored", v({ "content-security-policy-report-only": "frame-ancestors 'none'" }) === "embeddable");
  t("headers: every combined policy must allow", v({ "content-security-policy": "frame-ancestors *, frame-ancestors 'self'" }) === "blocked");

  /* ---- permissions ---- */
  t("sandbox: never allows top navigation", !/allow-top-navigation/.test(sandboxFor("standard")) && !/allow-top-navigation/.test(sandboxFor("strict")));
  t("sandbox: strict has no forms or popups", sandboxFor("strict") === "allow-scripts allow-same-origin");
  t("allow: camera, microphone, geolocation, payment removed", filterAllow("camera; microphone; geolocation; payment; fullscreen; autoplay") === "fullscreen; autoplay");
  t("allow: origin lists removed", filterAllow("fullscreen 'self' https://x") === "fullscreen");

  /* ---- embed code ---- */
  const snip = readSnippet([
    { tag: "script", attrs: { src: "https://evil.example/x.js" } },
    { tag: "iframe", attrs: { src: "https://www.youtube-nocookie.com/embed/abc", width: "560", height: "315", allow: "autoplay; camera", allowfullscreen: "" } },
  ]);
  t("snippet: iframe read, script dropped and reported", snip.ok && snip.frame.width === 560 && snip.frame.allow === "autoplay" && snip.notes.some((n) => /Scripts/.test(n)));
  t("snippet: two iframes refused", !readSnippet([{ tag: "iframe", attrs: { src: "a" } }, { tag: "iframe", attrs: { src: "b" } }]).ok);
  t("snippet: no iframe refused", !readSnippet([{ tag: "div", attrs: {} }]).ok);
  t("snippet: percentage width ignored", (() => {
    const r = readSnippet([{ tag: "iframe", attrs: { src: "https://x", width: "100%" } }]);
    return r.ok && r.frame.width === null;
  })());

  /* ---- what the page shows ---- */
  const r1 = resolveEmbed("website_embed", { url: "https://evil.example.com/" }, APPROVED);
  t("render: unapproved site → link card, no frame", r1.kind === "link");
  const r2 = resolveEmbed("website_embed", { url: "https://sites.google.com/view/x", check: { status: "blocked", reason: "", checked_at: "" } }, APPROVED);
  t("render: blocked site → link card", r2.kind === "link" && r2.url === "https://sites.google.com/view/x");
  const r3 = resolveEmbed("website_embed", { url: "https://sites.google.com/view/x", permissions: "strict" }, APPROVED);
  t("render: approved site → sandboxed frame", r3.kind === "frame" && r3.sandbox === "allow-scripts allow-same-origin");
  const r4 = resolveEmbed("embed_code", { frame: { src: "https://www.youtube-nocookie.com/embed/abc", width: 560, height: 315, allow: "camera; fullscreen" }, aspect: "code" }, APPROVED);
  t("render: embed code keeps its shape, filters permissions", r4.kind === "frame" && r4.aspect === "560/315" && r4.allow === "fullscreen");
  const r5 = resolveEmbed("embed_code", { frame: { src: "javascript:alert(1)" } }, APPROVED);
  t("render: javascript: embed code never framed", r5.kind !== "frame");
  const r6 = resolveEmbed("website_embed", { url: "https://sites.google.com/x" }, []);
  t("render: host removed from the list → link card", r6.kind === "link");

  /* ---- security allowlist (frame-hosts.ts) ---- */
  const dir = frameSrcDirective();
  t("csp: frame-src lists exact https hosts, no wildcard", !/frame-src[^;]*\bhttps:(\s|$)/.test(dir) && !dir.includes("*") && dir.split(" ").slice(1).every((x) => /^https:\/\/[a-z0-9.-]+$/.test(x)), dir);
  t("csp: frame-src covers every trusted host", FRAME_ALLOWED_HOSTS.every((h) => dir.includes(`https://${h}`)));
  t("csp: hosts the existing Embed section and maps need are present", ["www.google.com", "www.youtube-nocookie.com", "www.youtube.com", "read.bookcreator.com"].every(isFrameAllowedHost));
  const cfg = readFileSync(new URL("../next.config.ts", import.meta.url), "utf8");
  const sh = readFileSync(new URL("../src/lib/security-headers.ts", import.meta.url), "utf8");
  t("csp: next.config builds frame-src from the allowlist", cfg.includes("buildSecurityHeaders(") && sh.includes("frameSrcDirective()") && !/"frame-src https:"/.test(cfg + sh));

  /* ---- who may frame this site (frame-ancestors) ---- */
  const ancestors = (hs: { key: string; value: string }[]) => (hs.find((h) => h.key === "Content-Security-Policy")?.value ?? "").split("; ").find((d) => d.startsWith("frame-ancestors"));
  const xfo = (hs: { key: string; value: string }[]) => hs.find((h) => h.key === "X-Frame-Options")?.value;
  const none = buildSecurityHeaders({ supabaseHost: "x.supabase.co", isDev: false, frameAncestors: [] });
  t("framing: with no tester listed, public pages are as strict as today", ancestors(none.publicHeaders) === "frame-ancestors 'self'" && xfo(none.publicHeaders) === "SAMEORIGIN" && JSON.stringify(none.publicHeaders) === JSON.stringify(none.strictHeaders));
  const one = buildSecurityHeaders({ supabaseHost: "x.supabase.co", isDev: false, frameAncestors: ["https://tester.example.com"] });
  t("framing: a listed tester may frame public pages", ancestors(one.publicHeaders) === "frame-ancestors 'self' https://tester.example.com" && xfo(one.publicHeaders) === undefined);
  t("framing: admin and API stay unframeable by other sites", ancestors(one.strictHeaders) === "frame-ancestors 'self'" && xfo(one.strictHeaders) === "SAMEORIGIN");
  t("framing: the rest of the policy is identical for public and admin", (one.publicHeaders.find((h) => h.key === "Content-Security-Policy")!.value.replace(/frame-ancestors[^;]*/, "")) === (one.strictHeaders.find((h) => h.key === "Content-Security-Policy")!.value.replace(/frame-ancestors[^;]*/, "")));
  const refused = ["http://tester.example.com", "https://*.example.com", "https://tester.example.com/path", "https://tester.example.com/", "*", "https://localhost", "https://1.2.3.4", "https://user:pw@tester.example.com", "'self'", "tester.example.com"];
  t("framing: only exact https origins accepted", refused.every((o) => !isValidAncestorOrigin(o)) && isValidAncestorOrigin("https://respolens.ktmedu.dev") && isValidAncestorOrigin("https://tool.example.com:8443"), refused.filter(isValidAncestorOrigin).join());
  let threw = false;
  try { buildSecurityHeaders({ supabaseHost: "x", isDev: false, frameAncestors: ["https://*.example.com"] }); } catch { threw = true; }
  t("framing: an invalid origin stops the build instead of loosening the rule", threw);
  t("framing: shipped list contains only valid origins", FRAME_ANCESTOR_ORIGINS.every(isValidAncestorOrigin));
  t("framing: next.config makes /admin and /api strict after the public rule", /source: "\/:path\*", headers: publicHeaders[\s\S]*source: "\/admin\/:path\*", headers: \[\.\.\.strictHeaders[\s\S]*source: "\/api\/:path\*", headers: strictHeaders/.test(cfg));
  const outside = resolveEmbed("website_embed", { url: "https://evil.example.com/page" }, [...APPROVED, "evil.example.com"]);
  t("render: approved in Settings but not allowlisted → link card, no frame", outside.kind === "link");
  t("settings: hosts outside the allowlist are dropped", JSON.stringify(parseSettings({ embed_domains: ["sites.google.com", "evil.example.com"] }).embed_domains) === JSON.stringify(["sites.google.com"]));
  t("settings: defaults are exactly the allowlist", JSON.stringify(parseSettings({}).embed_domains) === JSON.stringify([...FRAME_ALLOWED_HOSTS]));

  /* ---- server check: SSRF and redirects (simulated network) ---- */
  type Res = { status: number; headers: ReturnType<typeof H>; location: string | null };
  const script = (steps: Res[]): CheckDeps["request"] => {
    let i = 0;
    return (async () => steps[Math.min(i++, steps.length - 1)]) as unknown as CheckDeps["request"];
  };
  const res = (status: number, h: Record<string, string> = {}): Res => ({ status, headers: H(h), location: h.location ?? null });
  const deps = (steps: Res[]): CheckDeps => ({ request: script(steps), ourHost: OUR });

  let called = false;
  const spy: CheckDeps = { ourHost: OUR, request: (async () => { called = true; return res(200); }) as unknown as CheckDeps["request"] };
  t("check: unapproved host never contacted", (await checkEmbeddable("https://169.254.169.254/latest/meta-data", APPROVED, spy)).status === "unavailable" && !called);
  t("check: http never contacted", (await checkEmbeddable("http://docs.google.com/", APPROVED, spy)).status === "unavailable" && !called);

  // Real connection code with a fake DNS answer: a private address must be refused before any connection.
  const rebinding = await checkEmbeddable("https://docs.google.com/", APPROVED, { ourHost: OUR, lookup: (_h, cb) => cb(null, [{ address: "10.0.0.5", family: 4 }]) });
  t("check: approved host resolving to a private address refused", rebinding.status === "unavailable" && /private/.test(rebinding.reason), rebinding.reason);
  const mixed = await checkEmbeddable("https://docs.google.com/", APPROVED, { ourHost: OUR, lookup: (_h, cb) => cb(null, [{ address: "93.184.216.34", family: 4 }, { address: "127.0.0.1", family: 4 }]) });
  t("check: any private address among answers refused", mixed.status === "unavailable", mixed.reason);
  const mapped = await checkEmbeddable("https://docs.google.com/", APPROVED, { ourHost: OUR, lookup: (_h, cb) => cb(null, [{ address: "::ffff:169.254.169.254", family: 6 }]) });
  t("check: IPv4-mapped metadata address refused", mapped.status === "unavailable", mapped.reason);

  t("check: embeddable page", (await checkEmbeddable("https://docs.google.com/", APPROVED, deps([res(200)]))).status === "embeddable");
  t("check: X-Frame-Options page blocked", (await checkEmbeddable("https://docs.google.com/", APPROVED, deps([res(200, { "x-frame-options": "SAMEORIGIN" })]))).status === "blocked");
  t("check: redirect within approved host followed", (await checkEmbeddable("https://sites.google.com/view/x", APPROVED, deps([res(302, { location: "/view/x/home" }), res(200)]))).status === "embeddable");
  const offList = await checkEmbeddable("https://docs.google.com/", APPROVED, deps([res(302, { location: "https://evil.example.com/" })]));
  t("check: redirect to unapproved host not followed", offList.status === "unknown" && /evil\.example\.com/.test(offList.reason));
  t("check: redirect to http not followed", (await checkEmbeddable("https://docs.google.com/", APPROVED, deps([res(301, { location: "http://docs.google.com/" })]))).status === "unknown");
  t("check: redirect to internal IP not followed", (await checkEmbeddable("https://docs.google.com/", APPROVED, deps([res(302, { location: "https://127.0.0.1/admin" })]))).status === "unknown");
  t("check: Google sign-in redirect reported", (await checkEmbeddable("https://sites.google.com/view/private", APPROVED, deps([res(302, { location: "https://accounts.google.com/ServiceLogin?continue=x" })]))).status === "sign-in");
  t("check: redirect loop stops", (await checkEmbeddable("https://docs.google.com/", APPROVED, deps([res(302, { location: "/again" })]))).reason === "Too many redirects.");
  t("check: 403 reported as needing access", (await checkEmbeddable("https://docs.google.com/", APPROVED, deps([res(403)]))).status === "sign-in");
  t("check: 404 reported as unavailable", (await checkEmbeddable("https://docs.google.com/", APPROVED, deps([res(404)]))).status === "unavailable");
  const slow: CheckDeps = {
    ourHost: OUR,
    timeoutMs: 50,
    request: ((_u: URL, _l: unknown, signal: AbortSignal) => new Promise((_r, reject) => signal.addEventListener("abort", () => reject(new Error("aborted"))))) as unknown as CheckDeps["request"],
  };
  t("check: slow website times out", /too long/.test((await checkEmbeddable("https://docs.google.com/", APPROVED, slow)).reason));

  console.log(`\n${count - fail}/${count} passed`);
  process.exit(fail ? 1 : 0);
})();

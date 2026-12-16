// Run: npm run test:seo
// Checks who may be indexed (src/lib/seo/indexing.ts) and the site-wide structured data.
import { NOINDEX, isNonProductionDeploy, isSiteNoindex, robotsFor } from "../src/lib/seo/indexing";
import { siteStructuredData, jsonLdString } from "../src/lib/seo/structured-data";
import { OWNER, SITE_HOME, SOCIAL_PROFILES } from "../src/lib/seo/identity";

let fail = 0;
let count = 0;
function t(name: string, pass: boolean, detail = "") {
  count++;
  if (!pass) fail++;
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail && !pass ? `  → ${detail}` : ""}`);
}
const env = (deployContext: string, noindexFlag?: string) => ({ deployContext, noindexFlag });

/* ---- indexing ---- */
t("production without the flag is indexable", !isSiteNoindex(env("production")));
t("production is noindex only while NEXT_PUBLIC_NOINDEX=1", isSiteNoindex(env("production", "1")));
t("production ignores other flag values", !isSiteNoindex(env("production", "0")));
for (const ctx of ["deploy-preview", "branch-deploy", "dev"]) {
  t(`${ctx} is always noindex`, isSiteNoindex(env(ctx)) && isNonProductionDeploy(env(ctx)));
}
t("local build (no context) follows the flag only", !isSiteNoindex(env("")) && isSiteNoindex(env("", "1")));
t("preview overrides a page's own robots", JSON.stringify(robotsFor(undefined, env("deploy-preview"))) === JSON.stringify(NOINDEX));
t("production keeps a page's own noindex", JSON.stringify(robotsFor({ index: false }, env("production"))) === JSON.stringify({ index: false }));
t("production leaves normal pages indexable", robotsFor(undefined, env("production")) === undefined);

/* ---- structured data ---- */
const data = siteStructuredData({ site_name: "KTM EduTech", seo_default_description: "Desc", logo_url: "https://ik.imagekit.io/x/logo.png" });
const graph = data["@graph"] as Array<Record<string, unknown>>;
const person = graph.find((n) => n["@type"] === "Person")!;
const org = graph.find((n) => n["@type"] === "Organization")!;
const site = graph.find((n) => n["@type"] === "WebSite")!;
t("graph has Person, Organization and WebSite", Boolean(person && org && site));
t("person uses the full name", person.name === "Kyd Tantano Masong" && OWNER.name === "Kyd Tantano Masong");
t("person links to the canonical home page", person.url === "https://www.kydmasong.net/" && SITE_HOME === "https://www.kydmasong.net/");
t("no TikTok anywhere", !jsonLdString(data).toLowerCase().includes("tiktok"));
t("five official profiles", SOCIAL_PROFILES.length === 5);
t("website author, creator and publisher point to the person", ["author", "creator", "publisher"].every((k) => (site[k] as { "@id": string })["@id"] === person["@id"]));
t("organization founder is the person", (org.founder as { "@id": string })["@id"] === person["@id"]);
t("JSON-LD output cannot close its script tag", !jsonLdString({ x: "</script><b>" }).includes("<"));

console.log(`\n${count - fail}/${count} passed`);
if (fail) process.exit(1);

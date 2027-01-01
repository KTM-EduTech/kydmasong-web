// Run: npm run test:analytics
import { contentView, linkEvent } from "../src/lib/analytics";

let fail = 0;
let count = 0;
const O = "https://www.kydmasong.net";
function t(name: string, got: unknown, want: unknown) {
  count++;
  const pass = JSON.stringify(got) === JSON.stringify(want);
  if (!pass) fail++;
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${pass ? "" : `  → ${JSON.stringify(got)}`}`);
}
t("project view", contentView("/projects/repo-tester"), { name: "view_content", params: { content_type: "project", content_id: "repo-tester" } });
t("article view", contentView("/blog/a-post"), { name: "view_content", params: { content_type: "article", content_id: "a-post" } });
t("services view", contentView("/services"), { name: "view_content", params: { content_type: "section", content_id: "services" } });
t("home is not a content view", contentView("/"), null);
t("project list is not a content view", contentView("/projects"), null);
t("contact button", linkEvent("/contact-us", "/", O, "header"), { name: "contact_click", params: { contact_method: "form_page", link_location: "header" } });
t("contact link on the contact page is ignored", linkEvent("/contact-us#form", "/contact-us", O, "content"), null);
t("email address is never sent", linkEvent("mailto:someone@example.com", "/about", O, "footer"), { name: "contact_click", params: { contact_method: "email", link_location: "footer" } });
t("menu link", linkEvent("/about?x=1", "/", O, "header"), { name: "navigation_click", params: { link_location: "header", destination: "/about" } });
t("link in the page body is not navigation", linkEvent("/about", "/", O, "content"), null);
t("project launch", linkEvent("https://tool.ktmedu.dev/a?b=c", "/projects/repo-tester", O, "content"), { name: "project_launch", params: { content_id: "repo-tester", link_domain: "tool.ktmedu.dev" } });
t("other outbound links are left to GA4", linkEvent("https://github.com/x", "/about", O, "content"), null);
t("footer social link on a project page is not a launch", linkEvent("https://github.com/x", "/projects/repo-tester", O, "footer"), null);
t("javascript: is ignored", linkEvent("javascript:void(0)", "/", O, "header"), null);
console.log(`\n${count - fail}/${count} passed`);
if (fail) process.exit(1);

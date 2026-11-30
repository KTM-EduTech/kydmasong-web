// Run: npm run test:contact  (no network, no database: Google, Supabase and Resend are replaced by stand-ins)
import { submitContact, isAllowedRecaptchaHost } from "../src/app/actions/contact";
const g = globalThis as unknown as { __calls: { insert: number; email: number }; __google: unknown };
const base = { full_name: "Test Person", email: "visitor@example.com", enquiry_type: "Other", subject: "Hello", message: "This is a long enough message.", consent: "on" };
function form(extra: Record<string, string | undefined>, omit: string[] = []) {
  const fd = new FormData();
  for (const [k, v] of Object.entries({ ...base, ...extra })) if (v !== undefined && !omit.includes(k)) fd.append(k, v);
  return fd;
}
let fail = 0;
async function t(name: string, opts: { secret?: boolean; google?: unknown; fd: FormData }, expect: { ok: boolean; saved: boolean; msg?: RegExp }) {
  if (opts.secret === false) delete process.env.RECAPTCHA_SECRET_KEY; else process.env.RECAPTCHA_SECRET_KEY = "test-secret";
  g.__google = opts.google ?? null;
  const before = { ...g.__calls };
  const r = await submitContact({ ok: false, message: "" }, opts.fd);
  const saved = g.__calls.insert - before.insert, emailed = g.__calls.email - before.email;
  const pass = r.ok === expect.ok && saved === (expect.saved ? 1 : 0) && emailed === (expect.saved ? 1 : 0) && (!expect.msg || expect.msg.test(r.message));
  if (!pass) fail++;
  console.log(`${pass ? "PASS" : "FAIL"}  ${name.padEnd(46)} ok=${r.ok} saved=${saved} emailed=${emailed}  "${r.message.slice(0, 70)}"`);
}
const ok = (hostname = "deploy-preview-6--kydmasong-web.netlify.app") => ({ body: { success: true, hostname } });
(async () => {
  await t("missing token (empty field)", { fd: form({ "g-recaptcha-response": "" }) }, { ok: false, saved: false, msg: /tick/ });
  await t("outdated form (no reCAPTCHA field at all)", { fd: form({ "cf-turnstile-response": "abc" }) }, { ok: false, saved: false, msg: /updated/ });
  await t("invalid / forged token", { google: { body: { success: false, "error-codes": ["invalid-input-response"] } }, fd: form({ "g-recaptcha-response": "forged" }) }, { ok: false, saved: false, msg: /failed/ });
  await t("expired token", { google: { body: { success: false, "error-codes": ["timeout-or-duplicate"] } }, fd: form({ "g-recaptcha-response": "old" }) }, { ok: false, saved: false, msg: /expired/ });
  await t("reused token (duplicate)", { google: { body: { success: false, "error-codes": ["timeout-or-duplicate"] } }, fd: form({ "g-recaptcha-response": "used" }) }, { ok: false, saved: false, msg: /expired/ });
  await t("valid token solved on another website", { google: ok("evil.example.com"), fd: form({ "g-recaptcha-response": "t" }) }, { ok: false, saved: false, msg: /failed/ });
  await t("look-alike host (kydmasong-web.netlify.app.evil)", { google: ok("x--kydmasong-web.netlify.app.evil.com"), fd: form({ "g-recaptcha-response": "t" }) }, { ok: false, saved: false });
  await t("success but no hostname returned", { google: { body: { success: true } }, fd: form({ "g-recaptcha-response": "t" }) }, { ok: false, saved: false });
  await t("secret key not configured", { secret: false, fd: form({ "g-recaptcha-response": "t" }) }, { ok: false, saved: false, msg: /unavailable/ });
  await t("Google returns HTTP 500", { google: { status: 500, body: {} }, fd: form({ "g-recaptcha-response": "t" }) }, { ok: false, saved: false, msg: /unavailable/ });
  await t("Google unreachable / timeout", { google: "network", fd: form({ "g-recaptcha-response": "t" }) }, { ok: false, saved: false, msg: /unavailable/ });
  await t("honeypot filled (bot)", { google: ok(), fd: form({ "g-recaptcha-response": "t", kx_hp_note: "spam" }) }, { ok: true, saved: false });
  await t("old trap field (autofilled company_website) is ignored", { google: ok(), fd: form({ "g-recaptcha-response": "t", company_website: "https://example.com" }) }, { ok: true, saved: true });
  await t("invalid fields + valid token", { google: ok(), fd: form({ "g-recaptcha-response": "t", email: "not-an-email" }) }, { ok: false, saved: false });
  await t("VALID on deploy preview", { google: ok(), fd: form({ "g-recaptcha-response": "t" }) }, { ok: true, saved: true, msg: /Thank you/ });
  await t("VALID on www.kydmasong.net", { google: ok("www.kydmasong.net"), fd: form({ "g-recaptcha-response": "t" }) }, { ok: true, saved: true });
  await t("VALID on kydmasong.net", { google: ok("kydmasong.net"), fd: form({ "g-recaptcha-response": "t" }) }, { ok: true, saved: true });
  for (const [h, want] of [["WWW.KYDMASONG.NET", true], ["kydmasong.net.evil.com", false], ["evil-kydmasong.net", false], ["deploy-preview-6--other-site.netlify.app", false], ["main--kydmasong-web.netlify.app", true]] as const) {
    const got = await isAllowedRecaptchaHost(h);
    if (got !== want) fail++;
    console.log(`${got === want ? "PASS" : "FAIL"}  host ${h.padEnd(41)} allowed=${got}`);
  }
  console.log(fail ? `\n${fail} FAILED` : "\nALL PASSED");
  process.exit(fail ? 1 : 0);
})();

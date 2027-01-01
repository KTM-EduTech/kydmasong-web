# Deployment and maintenance

## 1. What is already set up

| Item | Status |
| --- | --- |
| Supabase project `kydmasong-web` (Singapore, free plan) | Created |
| Database schema, RLS policies, `media` storage bucket | Applied (`supabase/migrations/0001`–`0004`) |
| Migrated content | Seeded (`supabase/seed/seed.sql`) |
| GitHub repository `KTM-EduTech/kydmasong-web` (private) | Code pushed to `main` |
| Netlify project `kydmasong-web` (team ktm-edutech, free) | Created; env vars set (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL=https://kydmasong-web.netlify.app`, `NEXT_PUBLIC_NOINDEX=1`). GitHub repository still to be linked in the Netlify UI |

## 2. Create your administrator account (one time)

There is no default administrator and no default password.

1. Supabase dashboard → **Authentication → Users → Add user → Create new user**.
   Enter your email and a strong password (12+ characters), tick **Auto Confirm User**.
2. Supabase dashboard → **SQL Editor**, run (with your email):
   ```sql
   update public.profiles set role = 'admin' where email = 'YOUR-EMAIL@example.com';
   ```
3. Supabase → **Authentication → Sign In / Providers → Email**: turn **off** "Allow new users to sign up".
   (Nobody can register themselves; accounts are only created by you in the dashboard.)
4. Sign in at `https://<your-site>/admin`, then go to **Account & security** and turn on two-factor sign-in.

## 3. Environment variables

Set these in Netlify → *Site configuration → Environment variables* (and in Vercel if you move):

| Variable | Where to find it | Secret? |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API | No |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Project Settings → API keys → publishable key | No (RLS protects data) |
| `NEXT_PUBLIC_SITE_URL` | `https://www.kydmasong.net` | No |
| `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` | Google reCAPTCHA admin → v2 Checkbox registration "kydmasong.net contact form" (free). Required: the form cannot be sent without it | No |
| `RECAPTCHA_SECRET_KEY` | Same registration as the site key. Required: the server rejects every enquiry without it | **Yes** |
| `RESEND_API_KEY` | Resend → API keys → *Sending access*, limited to `kydmasong.net`. Emails each enquiry to `contact@kydmasong.net` from `website@kydmasong.net` | **Yes** |
| `CRON_SECRET` | Any long random string you create | **Yes** |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | GA4 → Admin → Data streams → *Kyd Tantano Masong Website* (`G-87VETMYJ8V`). **Production context only.** Empty = no analytics and no cookie banner. See section 13 | No |
| `NEXT_PUBLIC_NOINDEX` | `1` on the temporary netlify.app site (hidden from search engines); remove when the real domain goes live | No |

Never put the Supabase `service_role` key or the database password in the website environment.

Supabase → **Authentication → URL Configuration**: set *Site URL* to `https://www.kydmasong.net` and
add your Netlify preview URL (e.g. `https://kydmasong-web.netlify.app`) to *Redirect URLs*.

## 4. Netlify (free plan)

1. Netlify → project **kydmasong-web** → *Project configuration → Build & deploy → Continuous deployment → Link repository* → GitHub → **KTM-EduTech/kydmasong-web**, branch `main`.
2. Build settings are read from `netlify.toml` (`npm run build`, Node 22). Add the environment variables above.
3. Deploy. The site is available at `https://<name>.netlify.app` for testing.
4. **Domain** (only when you are ready to switch from the old site): Netlify → *Domain management →
   Add a domain* → `www.kydmasong.net` (and `kydmasong.net` redirecting to it). Then at your DNS provider
   (Cloudflare) point `www` to `<name>.netlify.app` with a CNAME (DNS only / grey cloud), and the apex
   as Netlify instructs. HTTPS is issued automatically. `apps.kydmasong.net` is a separate record and is not affected.

### Netlify credits (free plan: 300 per month, hard limit)

| Usage | Credits | Expected for this site |
| --- | --- | --- |
| Production deploy | 15 each | Only when the **code** changes. Content edits in /admin never deploy. |
| Bandwidth | 20 per GB | Pages are small; most images are served from Supabase/ImageKit |
| Web requests | 2 per 10,000 | |
| Functions compute | 10 per GB-hour | Server rendering, admin actions, form |
| Deploy previews / branch deploys / form submissions | Free | |

If the 300 credits run out, the free plan does not charge you: the site is paused until the next monthly
cycle unless you upgrade. Watch *Team → Usage* in Netlify. If usage grows, upgrade options are Netlify
Personal/Pro or Vercel Pro.

## 5. Scheduled jobs (GitHub Actions, free)

Add repository secrets in GitHub → *Settings → Secrets and variables → Actions*:

- `SITE_URL` = `https://www.kydmasong.net` and `CRON_SECRET` (same value as the website) → enables
  `.github/workflows/keepalive.yml` (daily ping so the free Supabase project is never paused).
- `SUPABASE_DB_URL` = Supabase → *Connect → Session pooler* URI with your database password → enables
  `.github/workflows/backup.yml` (weekly dump kept 90 days under *Actions → artifacts*).

## 6. Database changes

New migrations go in `supabase/migrations/` (timestamped). Apply them in the Supabase SQL editor or with
`supabase db push`, and commit them with the code that needs them. Content never needs migrations.

## 7. Moving to Vercel later

1. Vercel → *Add New Project* → import the same GitHub repository.
2. Add the same environment variables. `netlify.toml` is ignored on Vercel.
3. Optional: set the Functions region to `sin1` (Singapore) to sit next to the database.
4. Move the domain in Vercel → *Domains* and update DNS. No code changes are needed.

## 8. Contact form: reCAPTCHA v2 + Resend

How an enquiry is handled (`src/app/actions/contact.ts`), in order:
1. Honeypot field and per-IP burst limit.
2. Field validation (Zod) and allowed enquiry types from Settings.
3. **Google reCAPTCHA v2 is verified on the server for every enquiry.** It is rejected when:
   - the `RECAPTCHA_SECRET_KEY` is missing;
   - Google is unreachable;
   - the token is missing, invalid, expired or already used;
   - the checkbox was solved on a website that is not ours. Allowed hosts are `www.kydmasong.net`, `kydmasong.net`, `kydmasong-web.netlify.app` and `*--kydmasong-web.netlify.app` (previews), plus localhost.
   A form with no reCAPTCHA field at all (an old copy of the page) is asked to reload.
4. Only then is the enquiry saved in Supabase (the database adds a limit of 3 per email per 10 minutes).
5. Only after it is saved, Resend emails it to `contact@kydmasong.net` from `website@kydmasong.net`, with Reply-To set to the visitor. If the email fails, the enquiry is still in Admin → Enquiries.

Google reCAPTCHA admin console (registration "kydmasong.net contact form", v2 Checkbox):
- Keep **"Verify the origin of reCAPTCHA solutions"** on.
- Keep these **domains** listed: `kydmasong.net` (this also covers `www`) and each Deploy Preview host you test on (e.g. `deploy-preview-4--kydmasong-web.netlify.app`).

After a deploy, a visitor who had the contact page open before it is asked to reload instead of seeing an error. Their typed text stays in the form.

## 9. Rolling back a production release

**Instant rollback (no code change, about 1 minute, no build):**
1. Netlify → *kydmasong-web* → **Deploys**.
2. Open the last good production deploy (it shows `Published` earlier and its commit). Before the contact-form release, that is deploy `6b0cca8b`, commit `cc5bead`.
3. Click **Publish deploy**. www.kydmasong.net serves it within seconds.
4. Netlify then **locks** publishing to that deploy. Later merges to `main` still build but do not go live until you click **Unlock to start auto publishing**. Do that only after the fix has been merged.

Environment variables are not part of a deploy: the rolled-back deploy runs with today's variables. The previous build ignores `RECAPTCHA_*` and `RESEND_API_KEY`, so rolling back is safe, but that build has no CAPTCHA.

**Code revert (permanent, through a reviewed PR):**
1. On GitHub, open the merged PR and click **Revert**. GitHub creates a new branch and PR with the revert commit. Or locally: `git revert -m 1 <merge-commit>` on a new branch, then open a PR.
2. Check the Deploy Preview of that revert PR, then merge it. Production builds and publishes it (about 15 Netlify credits).
3. If you used the instant rollback first, unlock auto publishing after the revert is live.

The database and Resend need no rollback for the contact form. Enquiries saved meanwhile stay in Admin → Enquiries.

## 10. Contact form: rate limits and logs

| Limit | Where it is stored | Rule | What the visitor sees |
| --- | --- | --- | --- |
| Per visitor (IP) burst limit | **In the memory of each Netlify function instance** (`hits` map in `src/app/actions/contact.ts`). It is not shared between instances and is cleared when an instance restarts, so it is a speed bump, not a guarantee. | More than 5 attempts in 10 minutes from one IP, **counting rejected attempts too** | "Too many messages. Please try again in a few minutes." |
| Per email address | **In the Supabase database**, enforced by row-level security through `private.contact_rate_ok(email)` | At most 3 saved enquiries per email address in 10 minutes | "Your message could not be sent. Please wait a few minutes or email directly." |
| Bot trap | Hidden field `kx_hp_note` | If filled, the submission is ignored | A normal "Thank you" (bots must not learn they were caught) |

Every rejection the visitor can fix shows a clear message and, except for field errors, the public email address from Settings as a fallback.

Server log lines (Netlify → Logs → Functions) never contain the token, the secret, the API key or any submitted content:
- `[contact] reCAPTCHA verification failed: <Google error codes>.`
- `[contact] reCAPTCHA solved on an unexpected hostname (<hostname>); rejected.`
- `[contact] reCAPTCHA verify returned HTTP <status>.` / `… verify request failed (<error type>).`
- `[contact] RECAPTCHA_SECRET_KEY is not set; submission rejected.`
- `[contact] Bot trap field was filled; submission ignored (not saved, not emailed).`
- Resend failures: the HTTP status only.

Missing or empty tokens, outdated forms, field errors and rate limits are not logged: they involve no external check, and logging them would only record visitor details.

## 11. Embedded websites (Website embed and Embed code sections)

**What editors can do.** Two section types show content from other websites: *Website embed* (paste an address)
and *Embed code* (paste an `<iframe>` snippet). The older *Embed* section (YouTube, Book Creator, Google Maps)
is unchanged.

**Approved list.** Only hosts listed in *Settings → Embedded websites* are ever shown in a frame. Entries are exact
host names (`sites.google.com`), and they must also be on the security allowlist below; anything else is refused
when added and dropped when settings are read. Removing a host immediately turns its embeds into an "Open in a new
tab" card. The list is stored with the other site settings (`site_settings.data.embed_domains`); until settings are
saved once, all allowlisted hosts are approved.

**Security allowlist (reviewed in PR #7, December 2026).** `src/lib/frame-hosts.ts` holds the only hosts this site
may ever frame: `www.google.com` (Maps), `sites.google.com`, `docs.google.com`, `drive.google.com`,
`calendar.google.com`, `www.youtube-nocookie.com`, `www.youtube.com` and `read.bookcreator.com`. The
Content-Security-Policy `frame-src` is built from this list, so the browser refuses any other site even if the
application were wrong; the application also re-checks both lists when rendering (`resolveEmbed`). Adding a host
is a deliberate code change: edit `frame-hosts.ts`, run `npm run test:embed`, and review it in a pull request.
An earlier draft of PR #7 used `frame-src https:`; it was replaced by this allowlist before merging.
`frame-ancestors 'self'` and `X-Frame-Options: SAMEORIGIN` still stop other sites from framing kydmasong.net, except
the approved pages that RespoTester may show (section 12).

**Frame restrictions.**
- `sandbox` on every frame. *Standard*: `allow-scripts allow-same-origin allow-forms allow-popups
  allow-popups-to-escape-sandbox allow-presentation`. *Strict*: `allow-scripts allow-same-origin`. Never granted:
  top-level navigation (an embed cannot replace the page), modals, downloads. Because approved embeds are always
  on another site, `allow-same-origin` only lets them keep *their own* origin; they cannot read this site's
  cookies, storage or pages.
- `allow`: only fullscreen, autoplay, clipboard-write, encrypted-media, picture-in-picture, accelerometer, gyroscope
  and web-share pass through. Camera, microphone, location, payment, USB and similar are dropped (and the site's
  Permissions-Policy already disables camera, microphone and geolocation).
- `referrerpolicy="strict-origin-when-cross-origin"`, `loading="lazy"`.
- Embed code is never inserted as HTML. The snippet is read in the editor; only the iframe's address, title,
  width/height and filtered `allow` are stored and rendered. Scripts and other markup are discarded.

**The "Check embedding" request** (`src/lib/embed-check.ts`, admin only) protects against SSRF:
- https on port 443 only, no credentials, host must be on the approved list;
- every DNS answer must be a public address (private, loopback, link-local incl. 169.254.169.254, CGNAT,
  multicast, reserved and documentation ranges refused, IPv4 and IPv6, including IPv4-mapped and NAT64 forms);
- the check runs inside the connection's own DNS lookup, so the socket only connects to the verified address
  (no DNS-rebinding gap);
- redirects are followed manually, at most 5, each re-validated; a redirect to an unapproved host or to
  `http:` is reported, not followed; a Google sign-in redirect is reported as "needs a sign-in";
- headers only (the body is never read), 6-second limit, no cookies sent.
It reads `X-Frame-Options` and enforced `Content-Security-Policy: frame-ancestors` (which takes precedence, as in
browsers) for `www.kydmasong.net`. Tests: `npm run test:embed`.

**Honest limits.** Browsers do not tell a page when a framed site refuses to load, so the public page relies on the
stored check result: *blocked* and *needs a sign-in* show an "Open in a new tab" card; *could not check* shows the
frame plus the link. A website can change its rules after the check; re-check if an embed goes blank. A site that
allows only specific partner domains may show as blocked even if it would allow a Deploy Preview, or the reverse.

**Testing on a Deploy Preview.** Previews use the production database. Test embeds on a new **draft** page and delete
it afterwards. Saving Settings on a preview writes the live settings. The current live code ignores the approved list,
and saving Settings on the live admin before this branch is released drops it again (the defaults then apply).

## 12. Pages other sites may frame (RespoTester)

**What it does.** `src/lib/frame-ancestors.ts` lists the only origin allowed to frame this site
(`https://responsive.ktmedu.dev`, KTM EduTech RespoTester) and the exact public pages it may frame (approved by Kyd,
8 Dec 2026): `/`, `/about`, `/mission-and-vision`, `/skills`, `/services`, `/resources`, `/education`,
`/work-experience`, `/publications`, `/projects` and each existing project page, `/blog` and the existing blog post.

| Pages | Content-Security-Policy | X-Frame-Options |
|---|---|---|
| Approved pages | `frame-ancestors 'self' https://responsive.ktmedu.dev` | not sent (it cannot name another site and would contradict the CSP) |
| Everything else: `/admin/*`, `/api/*`, `/contact-us`, legal pages, 404s, new CMS pages | `frame-ancestors 'self'` (unchanged) | `SAMEORIGIN` (unchanged) |

- **Exact paths only.** A new project, blog post or page is *not* embeddable until it is added to the list in a
  reviewed pull request (and released, which costs a production deploy). There are no wildcards.
- **How the headers are built.** `next.config.ts` has one rule for every path *except* the approved ones (a negative
  look-ahead built from the list) and one rule per approved path, so exactly one Content-Security-Policy applies to
  any address. Next.js matches these case-insensitively: `/About` gets the same headers as `/about` because it is
  the same page. Encoded spellings (`/%61bout`), `.rsc` and other suffixes get the strict headers.
- **Whole chain checked.** Browsers check `frame-ancestors` against every page above the frame. A site that frames
  RespoTester (including Google Sites) therefore cannot show these pages through it.
- **Links inside a frame.** `src/components/site/FramedLinkGuard.tsx` runs only when the site is framed: links to
  pages that are not approved open in a new tab, because Next.js page changes inside a frame would otherwise skip the
  header check. The headers remain the real protection.
- **The build stops** if the list contains a non-https or wildcard origin, a malformed path, a duplicate, or a path
  that must never be embeddable (`/admin`, `/api`, `/contact-us`, legal pages).

**Tests.** `npm run build && npm run test:frames` checks the rules Next.js compiled into `.next/routes-manifest.json`
for every approved path and for blocked paths and bypass attempts. On a Deploy Preview, check real headers with
`curl -sI https://<preview>/about | grep -i -E "content-security|x-frame"`.

**Adding a page or an origin.** Edit `frame-ancestors.ts`, add the path to RespoTester's allowlist too (otherwise it
shows the page as not approved), run the checks above, and open a pull request for Kyd's approval.

**Rollback.** Revert the pull request (or publish the previous deploy in Netlify). Every page then returns to
`frame-ancestors 'self'` plus `X-Frame-Options: SAMEORIGIN`.

## 13. Google Analytics 4 and the consent banner

GA4 is opt-in. Nothing is requested from Google Analytics until a visitor presses **Accept**.

| Where | Banner | GA4 |
|---|---|---|
| Production on `www.kydmasong.net`, ID set | Yes | After Accept only |
| Production without an ID | No | No |
| Deploy Preview | Yes, for review | Never |
| Pages framed by RespoTester, CMS preview, `/admin` | No | No |

- **Code.** `src/lib/consent.ts` (stores the choice, starts and stops GA4), `src/components/site/AnalyticsConsent.tsx`
  (banner and the footer's "Cookie settings"), `src/lib/analytics-config.ts` (the table above).
- **The choice** is kept in the visitor's browser under `ktm-analytics-consent`. Rejecting later stops GA4 at once and
  deletes `_ga` and `_ga_<ID>`. `_ga` is shared with other kydmasong.net subdomains, so a site such as
  `apps.kydmasong.net` will then count that person as a new visitor.
- **Events** (`src/lib/analytics.ts`), on top of GA4's own page views, scrolls, outbound clicks and downloads:

| Event | When | Parameters |
|---|---|---|
| `view_content` | A project, blog post, Services, Resources or SitesKit page is viewed | `content_type`, `content_id` |
| `contact_click` | A link to the contact page, an email address or a phone number | `contact_method`, `link_location` |
| `navigation_click` | Any other internal link in the header or footer | `link_location`, `destination` |
| `project_launch` | An external link on a project page | `content_id`, `link_domain` |
| `generate_lead` | The contact form was accepted | `lead_source` |

Nothing a visitor types is ever sent.

**Switching it on, in this order:** merge → run the policy script (`docs/ga4-policy-updates.md`) → set the ID in Netlify,
Production context → one production deploy. Do not install Google Tag Manager as well: it would count visits twice.

**Switching it off:** clear the variable and redeploy.

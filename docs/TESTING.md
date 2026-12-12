# Testing

## Automated and database checks (done, 22 Nov 2026)

| Check | Result |
| --- | --- |
| TypeScript (`tsc --noEmit`) | Pass, 0 errors |
| ESLint (Next.js core-web-vitals + TS rules) | Pass, 0 errors, 0 warnings |
| Production build (`next build`) | Pass: 28 routes, proxy compiled |
| Supabase security advisor | 0 findings |
| Anonymous visitor sees only published pages (12 of 14) | Pass |
| Anonymous visitor cannot see hidden sections, draft roles or draft projects | Pass |
| Anonymous visitor cannot read enquiries or the activity log | Pass |
| Anonymous visitor cannot insert, update or delete content | Pass (blocked by RLS) |
| Anonymous visitor can submit a valid enquiry | Pass |
| Enquiry without consent, or with a forged status, is rejected | Pass |
| 4th enquiry from the same email within 10 minutes is rejected | Pass |
| Signed-in non-admin cannot see drafts, read enquiries or write content | Pass |

## Still to run in the deployment environment

These need the deployed site, a real administrator account and a browser (to click through the
dashboard). Tick each when done.

### Public site
- [ ] Every page in the main menu and footer loads (no 404 except the two unpublished legal pages)
- [ ] Light mode on first visit; dark mode toggle works and is remembered after reload
- [ ] Logo and favicon load
- [ ] Mobile (375 px) and tablet (768 px) layouts; mobile menu opens/closes; dropdowns work by keyboard
- [ ] `/contact` → `/contact-us`, `/home` → `/`, `/privacy-policy` and `/disclaimer` redirect
- [ ] `/sitemap.xml` and `/robots.txt` are correct; a random URL shows the 404 page
- [ ] No errors in the browser console

### Framing (RespoTester, docs/DEPLOYMENT.md section 12)
- [ ] `npm run build && npm run test:frames` passes
- [ ] `curl -sI` on an approved page shows `frame-ancestors 'self' https://responsive.ktmedu.dev` and no X-Frame-Options
- [ ] `curl -sI` on `/admin/login`, `/contact-us` and a 404 shows `frame-ancestors 'self'` and `X-Frame-Options: SAMEORIGIN`
- [ ] In RespoTester, approved pages load; `/contact-us` stays blank (refused); a link to it from inside the frame opens a new tab

### Contact form
- [ ] Submitting with empty fields shows inline errors and keeps typed values
- [ ] A valid message shows the success state and appears in **Admin → Enquiries**
- [ ] The same message arrives at `contact@kydmasong.net` from `website@kydmasong.net`, and **Reply** goes to the visitor's address
- [ ] The reCAPTCHA "I'm not a robot" checkbox appears (also in dark mode)
- [ ] Automated contact-form security tests pass (bad, missing, expired, reused and foreign-site tokens: nothing saved, nothing emailed)
- [ ] A contact page opened before a deploy, then submitted after it, shows "This page has been updated… please reload" and keeps the typed text
- [ ] Note: the checkbox takes its light/dark colours from the theme active when it appears; switching theme afterwards does not restyle it (Google limitation)
- [ ] Sending without ticking it shows an inline prompt and nothing is saved
- [ ] Letting the tick expire (about 2 minutes) asks for a new tick; nothing is saved until it is ticked again

### Authentication
- [ ] Visiting `/admin` while signed out redirects to `/admin/login`
- [ ] Wrong password is rejected; correct password signs in
- [ ] Two-factor: enrol, sign out, sign in again with a code
- [ ] Sign out works

### CMS → public site
- [ ] Edit a page heading, save, and see it on the public page after refresh
- [ ] Create a page, add sections, publish, add it to Navigation, see it in the menu; then delete it
- [ ] Hide a section and reorder sections; check the public page
- [ ] Unpublish a page: it disappears from the site and its menu link hides
- [ ] Upload an image, set alt text, use it in a section; replace it; delete an unused image
- [ ] Copy an external image into the library
- [ ] Create, feature, reorder and unpublish a project
- [ ] Edit SEO title/description and check the page `<title>` and meta description
- [ ] Change footer text and contact email in Settings
- [ ] Add a redirect and test it
- [ ] Create a blog post, preview it while the blog is hidden
- [ ] Reload after each change: everything persists

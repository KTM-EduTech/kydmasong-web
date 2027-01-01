# Policy updates for Google Analytics 4

**Status: draft for Kyd's review. Not published, and the script has not been run.**

The Cookie Policy and Privacy Policy live in the CMS database, so merging this file changes nothing on the website.
The script `supabase/manual/2026-12-17_ga4_policy_updates.sql` makes the edits below in one go, when approved.
This wording is a draft, not legal advice.

## Decisions (Kyd, 1 Jan 2027)

| Decision | Setting in the script | Value |
|---|---|---|
| Consent | `v_consent` | `banner`: opt-in, GA4 blocked until accepted |
| GA4 event data retention (Admin → Data retention) | `v_event` | `14 months` (changed from 2 months on 1 Jan 2027) |
| GA4 user data retention (same page) | `v_user` | `14 months` (unchanged) |
| Reset on new user activity (same page) | `v_reset` | `true` (unchanged) |

## Consent wording

- **Visitor choice** (Cookie Policy 6, Privacy Policy 7.5): Google Analytics is switched off until you accept analytics cookies. You can refuse, and you can change your choice at any time using “Cookie settings” at the bottom of our website. If you withdraw your consent, Google Analytics stops and its cookies are deleted.
- **Legal basis** (Privacy Policy 5): For website measurement with Google Analytics, we rely on your consent.

The script still contains a `no-banner` alternative. Do not use it while the banner is live.

## Cookie Policy

| Section | Change |
|---|---|
| 3.2 | Explains the `ktm-analytics-consent` key, which remembers the visitor's choice |
| 3.4 | Describes Google reCAPTCHA v2 as in use; removes the "planned" and Turnstile wording |
| 3.5 (new) | Says what Google Analytics 4 is used for, lists `_ga` and `_ga_<ID>` (up to two years each), and says Google signals and ad personalisation are off in the website's tag |
| 4 | Google Analytics gets its own provider entry and so do Google reCAPTCHA and Resend. They leave the "will be disclosed when activated" list; Google Tag Manager stays in it |
| 5 | Adds "Understand how visitors use our website." |
| 6 | Adds the visitor-choice wording above, replacing "If website cookie-preference controls are provided…" |
| 9 | Adds "Google may process Google Analytics data outside Thailand." |
| 10 | Adds the cookie lifetime and the GA4 retention periods |

## Privacy Policy

| Section | Change |
|---|---|
| 4 | Adds a "Website measurement" row |
| 5 | Adds the legal basis above |
| 7.3, 7.4 | Describe Resend and Google reCAPTCHA as in use, and what each receives |
| 7.5 | Replaces "may be considered or configured" with what is used, the visitor-choice wording, and "We do not currently use Google Tag Manager." |
| 8 | Says Google reCAPTCHA and Google Analytics use cookies, and points to Sections 7.4 and 7.5 |
| 10 | Adds "Google may process Google Analytics data outside Thailand." |
| 11 | Adds the GA4 retention periods to the table |

Both policies get a new "Last Updated" date: the day the script runs. The "Effective Date" is not changed.

## When it is time to publish

1. Check that GA4 → Admin → Data retention still matches the values above.
2. Save a copy of the current text, in case it needs to be restored:
   `select id, data from public.page_sections where id in ('ad2919ec-2e56-4479-b202-bc7705171f9a', 'b28a7753-5bad-4888-8983-cb3d714ad9e2');`
3. Run the script in the Supabase SQL editor for the **production** project `kydmasong-web`. It will not match the staging copy.
4. In Admin → Pages, open each policy and save it. This refreshes the public page; otherwise the old text can stay for up to 24 hours.
5. Read both live pages, then follow `docs/DEPLOYMENT.md` section 13 to switch GA4 on.

If either policy is edited in the CMS before then, the script stops and needs updating.

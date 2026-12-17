# Policy updates for Google Analytics 4

**Status: draft for Kyd's review. Not published, and the script has not been run.**

The Cookie Policy and Privacy Policy live in the CMS database, so merging this file changes nothing on the website.
The script `supabase/manual/2026-12-17_ga4_policy_updates.sql` makes the edits below in one go, when approved.
This wording is a draft, not legal advice.

## Decisions needed first

| Decision | Setting in the script | Options |
|---|---|---|
| Consent | `v_consent` | `banner` or `no-banner` |
| GA4 event data retention (Admin → Data retention) | `v_event` | `2 months` or `14 months` (showed 2 months on 17 Dec 2026) |
| GA4 user data retention (same page) | `v_user` | `2 months` or `14 months` (showed 14 months) |
| Reset on new user activity (same page) | `v_reset` | `true` or `false` (showed on) |

The script stops without changing anything until all four are set.

## Wording that depends on the consent decision

| | `banner` | `no-banner` |
|---|---|---|
| Visitor choice (Cookie Policy 6, Privacy Policy 7.5) | Google Analytics is switched off until you accept analytics cookies. You can refuse, and you can change your choice at any time using the cookie settings on our website. | Google Analytics starts when you visit our website. You can opt out by blocking or deleting cookies in your browser, or by installing the Google Analytics opt-out browser add-on (https://tools.google.com/dlpage/gaoptout). |
| Legal basis (Privacy Policy 5) | For website measurement with Google Analytics, we rely on your consent. | For website measurement with Google Analytics, we rely on our legitimate interest in understanding and improving how our website is used. |

- Use `banner` only once a banner is live that blocks GA until the visitor accepts, with a way to change the choice later. The current tag does not do this.
- `no-banner` states a legal basis. Check it is right under the PDPA before publishing.

## Cookie Policy

| Section | Change |
|---|---|
| 3.5 (new) | Says what Google Analytics 4 is used for, lists `_ga` and `_ga_<ID>` (up to two years each), and says Google signals and ad personalisation are off in the website's tag |
| 4 | Google Analytics gets its own provider entry and leaves the "will be disclosed when activated" list. Google Tag Manager stays in that list |
| 5 | Adds "Understand how visitors use our website." |
| 6 | Adds the visitor-choice wording above. With `banner`, it replaces "If website cookie-preference controls are provided…" |
| 9 | Adds "Google may process Google Analytics data outside Thailand." |
| 10 | Adds the cookie lifetime and the GA4 retention periods |

## Privacy Policy

| Section | Change |
|---|---|
| 4 | Adds a "Website measurement" row |
| 5 | Adds the legal basis above |
| 7.5 | Replaces "may be considered or configured" with what is used, the visitor-choice wording, and "We do not currently use Google Tag Manager." |
| 8 | Says Google Analytics uses cookies, and points to Section 7.5 |
| 10 | Adds "Google may process Google Analytics data outside Thailand." |
| 11 | Adds the GA4 retention periods to the table |

Both policies get a new "Last Updated" date: the day the script runs. The "Effective Date" is not changed.

## When it is time to publish

1. Set `v_consent`, `v_event`, `v_user` and `v_reset` in the script.
2. Save a copy of the current text, in case it needs to be restored:
   `select id, data from public.page_sections where id in ('ad2919ec-2e56-4479-b202-bc7705171f9a', 'b28a7753-5bad-4888-8983-cb3d714ad9e2');`
3. Run the script in the Supabase SQL editor for the **production** project `kydmasong-web`. It will not match the staging copy.
4. In Admin → Pages, open each policy and save it. This refreshes the public page; otherwise the old text can stay for up to 24 hours.
5. Read both live pages, then add `NEXT_PUBLIC_GA_MEASUREMENT_ID` in Netlify (Production context) and redeploy.

If either policy is edited in the CMS before then, the script stops and needs updating.

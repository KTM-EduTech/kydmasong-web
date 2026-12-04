# kydmasong-web: coordination rules for Claude sessions

Approved by Kyd on 30 Nov 2026. Applies to every Claude session working on `KTM-EduTech/kydmasong-web`, Supabase project `jlrautcvymkslmtvdwpx` and Netlify site `kydmasong-web`.

## Context
- `main` deploys production, which is now **live at https://www.kydmasong.net**; kydmasong.net redirects to www. Every merge to `main` costs about 15 Netlify credits.
- **Google indexing stays disabled** (Kyd, 30 Nov 11:44): Production `NEXT_PUBLIC_NOINDEX=1`; robots.txt `Disallow: /`. The SEO launch is a separate future decision.
- Netlify auto-publishing is **locked** (since the PR #5 release). New production builds go live only via "Publish deploy".
- **Live now (4 Dec):** deploy `6b0d2ec3` (commit `e39aa51`, PR #6), published by Kyd 30 Nov 15:16, locked. Previous deploys for rollback: `6b0d0c4e` (PR #5, contact form), `6b0cca8b` (PR #1).
- **Staging database (created 3 Dec, approved by Kyd):** Supabase project `kydmasong-staging` (`ixneestxjgmagnalppgu`, Free, ap-southeast-1). Same 4 migrations as production; small labelled test content (typed in by the session, not from a repo file). Users (4 Dec 05:40): Kyd's account, role admin, no 2FA at that time; a second account `con…@kydmasong.net`, unconfirmed, role none (Kyd reviewing). Never copy staging data to production.
- **Netlify variables (verified 4 Dec 05:40, kydmasong-web only; no team-level variables):** `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`: production values only in Production; staging URL / staging `sb_publishable__yZ4B…` key in deploy-preview, branch-deploy, dev and dev-server. `RESEND_API_KEY`: Production only; empty elsewhere. `TURNSTILE_*` are leftovers no code reads. No `CRON_SECRET` in Netlify. Kyd makes Netlify variable changes himself.
- **Staging isolation verified on a built preview (4 Dec ~06:00):** STAGING title/hero/footer, CSP names only the staging project, no production project ID in HTML or scripts, admin session cookie is staging. Read-only checks.
- **Old previews still use production:** any preview built before 3 Dec 23:55 ICT (including PR #7's preview from 3 Dec 09:40) has the production database baked in. Do not sign in or test there; rebuild first.
- **Netlify rebuilds the PR #8 preview on every push**, even with `[skip netlify]` in the commit message (tried 4 Dec: 3 pushes, 3 rebuilds, staging-only previews). Only one actor triggers rebuilds, and only with Kyd's approval.
- **Repository is public** (verified 4 Dec). docs/DEPLOYMENT.md corrected (it said private).

## Working rules
1. One branch per piece of work.
2. No commits to a branch that another session created or owns without Kyd's explicit approval.
3. No direct commits to `main`.
4. No database changes, SQL execution, DNS changes, environment-variable changes or production deployments without Kyd's explicit approval.
5. Keep existing branches and pull requests unless Kyd authorizes a specific change.
6. Before each action, state: the exact action; the branch, PR or database affected; what changes; how it will be verified and rolled back; and the impact on the live site. Then wait for approval of that individual action.
7. Do not query production data for verification without asking Kyd first (4 Dec).

## Workstream owners
| Workstream | Owner |
|---|---|
| Admin dashboard, design system, blog (CMS fixes, blog) | CMS session |
| Contact form: Resend + Google reCAPTCHA v2 (released via PR #5) | CMS session. PR #3 is kept open as a fallback. |
| User documentation (Help & guides, released via PR #6) | CMS session |
| Elements upgrade (Branch 1 embeds = PR #7; Branch 2 custom code; Branch 3 typography) | CMS session |
| Backups, disaster recovery and staging (PR #8, staging project) | CMS session |
| SEO and indexing (robots, sitemap, noindex switch, Search Console) | Resend session; code changes to shared files go through a PR reviewed by the CMS session |
| Database changes | CMS session only: SQL files in the repo with a rollback file, run only with approval. No direct bulk updates |

## Release log
1. PR #2 into PR #1's branch. **Done 30 Nov 07:44.**
2. PR #1 into `main`. **Done 30 Nov 07:59; deploy `6b0cca8b`, commit `cc5bead`.**
3. **Contact-form release (PR #5):** merged as `8f07864`, published by Kyd 30 Nov 13:37 (deploy `6b0d0c4e`). **Still pending:** Kyd's live valid test (subject "LIVE valid test"), Zoho receipt, Reply-To and `Authentication-Results`; then the record and logs check, and a proposal to remove the Turnstile settings.
4. **Documentation release (PR #6):** merged as `e39aa51`; published by Kyd 30 Nov 15:16 (deploy `6b0d2ec3`).

## In progress (4 Dec)
- **PR #8 (`fix/backup-encryption`, head `324aa99`, open, mergeable, NOT merged):** backup and disaster recovery, reworked after Kyd's review (4 Dec 06:06). One pipeline `scripts/backup/backup.sh` used by `backup.yml` (live, **disabled**, never run) and the new `backup-recovery-test.yml` (pull requests, no secrets, two disposable local Supabase stacks, synthetic data). Scope read from CLI 3.5.0's own dump scripts: data dump keeps auth and storage data; schema dump excludes them. Backup adds migration history, extensions, policies/triggers on managed tables, exact privileges, Storage files with a SHA-256 manifest. **Recovery test run 47228992349 passed** (4 Dec 06:39 ICT): 55 tables, 24 content hashes, 517 structure items, id counters, 3 files, smoke test 25/25 incl. the original admin password and TOTP secret after restore. It found a real restore regression (default privileges re-granted EXECUTE on revoked functions), fixed by `privileges.sql`. Docs: `docs/DISASTER-RECOVERY.md`. Not verified: a hosted target project (Free plan: 2 active projects in use), hosted two-factor portability, the live backup run.
- **PR #8 follow-up (Kyd's 06:58 review), prepared LOCALLY, NOT pushed (uncommitted in the session's working tree):** (1) per-column keyed SHA-256 hashes of `auth.users`, `auth.identities`, `auth.mfa_factors`, four synthetic accounts; (2) Storage restore verifies every bucket's public flag, size limit and file types and stops before uploading on a difference; (3) sessions, refresh tokens and single-use tokens left out of the backup (`-x`) and cleared on restore (`invalidate_sessions.sql`), with smoke checks that pre-backup tokens are refused. Local tests pass (PostgreSQL 16, synthetic). Awaiting Kyd's approval to push; a push rebuilds the PR #8 preview and runs the recovery test. Old review thread (runner context, comment 4787570052) is outdated and fixed by `2e63757`; resolve it when Kyd agrees.
- **PR #7 (draft, `feat/website-embed`, `33f85e4`):** unchanged. Option C (approved 3 Dec) and Branch 1 testing wait for Kyd's explicit go-ahead.
- **Content backup:** read-only export 3 Dec 22:39–22:50 ICT, archive `kydmasong-content-backup-2026-12-03.tar.gz` (SHA-256 `dcb65fa0…4b0bb7`) sent to Kyd; not in the repo. Missing: the 4 Supabase Storage images (Kyd downloads) and auth users.

## Outstanding tracker (each needs its own approval)
- Kyd: review the proposed PR #8 changes; approve or decline the push; then merge decision; then secrets + re-enable + first live run + test decrypt.
- Kyd: staging accounts (stray account, sign-ups off, 2FA); download the 4 storage images; production contact-form "LIVE valid test"; decide on repository visibility; remove `TURNSTILE_*` variables.
- Session: commit the staging seed as `supabase/seed/staging.sql`; `CRON_SECRET` for the keep-alive workflow (failing daily); guide maintenance chapter to mention encrypted backups after PR #8 ships.
- Homepage SQL `supabase/manual/2026-11-23_hero_figures_to_media.sql` (needs a rollback file first).
- CMS fixes: faster "Used in", clearer image-picker wording, protect Home from unpublishing in the Pages list, server region.
- Optional: non-production emails to `delivered@resend.dev` with a "[STAGING]" subject (small code change).
- Blog extension (awaiting Kyd's decisions).
- Guide tidy-ups: EPUB subtitle in metadata; file route should return 404 rather than 500 if Supabase is unreachable.
- Embedding selected pages (e.g. help/guides) on approved sites only, using exact origins (Kyd's plan, 1 Dec): inspection first, then a Deploy Preview.

## Follow-up tasks (each needs its own approval)
1. **Canonical URLs:** fixed in the live build (www). Verify the sitemap and Open Graph URLs.
2. **SEO launch plan:** robots.txt, page-level `noindex` (currently missing: the page metadata overrides the root `robots` setting, so only robots.txt blocks crawling), sitemap, Search Console, order of steps.
3. **Persistent rate limiting:** the per-IP limit lives in each Netlify function's memory. Evaluate a free shared store.
4. **Legal pages:** Kyd reviews the Privacy Policy and legal pages so they describe reCAPTCHA, Resend, Supabase storage of enquiries, backup retention (90 days, encrypted, includes admin account data) and other integrations. Claude does not write the legal text.

## Documentation centre reference
- `/admin/help` (admin only): 21 chapters in 5 parts. PDF (61 pages) and EPUB 3 served by the admin-only route `/admin/help-files`.
- Sources `docs/user-guide/`; generator `scripts/user-guide/`. Rebuild the guide whenever a released feature changes what it describes.

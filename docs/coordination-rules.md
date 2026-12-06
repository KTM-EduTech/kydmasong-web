# kydmasong-web: coordination rules for Claude sessions

Approved by Kyd on 30 Nov 2026. Applies to every Claude session working on `KTM-EduTech/kydmasong-web`, Supabase project `jlrautcvymkslmtvdwpx` and Netlify site `kydmasong-web`.

Extended on 4 Dec 2026 with CMS standards and roadmap (sections A–G), approved by Kyd. Factual corrections the same day (approved by Kyd): repository visibility history, PR #8 head, `docs/DEPLOYMENT.md` status.

Authoritative copy: `docs/coordination-rules.md` in GitHub (`KTM-EduTech/kydmasong-web`). Changes go through a documentation branch and PR approved by Kyd; the Claude Project only points here.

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
- **Repository visibility (history):** Kyd's original decision (22 Nov 2026) was two separate decisions: the GitHub repository `KTM-EduTech/kydmasong-web` was created **private**, while the website was deployed publicly by Netlify at its temporary `*.netlify.app` address. **Subsequent change:** the repository was later found to be **public** (verified 4 Dec); this was not the original intention. Do not change repository visibility or Netlify settings without Kyd's approval (the visibility decision is in the Outstanding tracker).
- **`docs/DEPLOYMENT.md` is outdated on `main`** (verified 4 Dec 08:45 ICT): it still lists the repository as "private". The "public" correction exists only on the PR #8 branch (`fix/backup-encryption`), which is not merged. A separate correction is proposed in the Outstanding tracker; `main` is not changed without Kyd's approval.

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
- **PR #8 (`fix/backup-encryption`, head `98e3f9e` (verified 4 Dec 08:45 ICT; previously recorded as `324aa99`), open, mergeable, NOT merged):** backup and disaster recovery, reworked after Kyd's review (4 Dec 06:06). One pipeline `scripts/backup/backup.sh` used by `backup.yml` (live, **disabled**, never run) and the new `backup-recovery-test.yml` (pull requests, no secrets, two disposable local Supabase stacks, synthetic data). Scope read from CLI 3.5.0's own dump scripts: data dump keeps auth and storage data; schema dump excludes them. Backup adds migration history, extensions, policies/triggers on managed tables, exact privileges, Storage files with a SHA-256 manifest. **Recovery test run 47228992349 passed** (4 Dec 06:39 ICT): 55 tables, 24 content hashes, 517 structure items, id counters, 3 files, smoke test 25/25 incl. the original admin password and TOTP secret after restore. It found a real restore regression (default privileges re-granted EXECUTE on revoked functions), fixed by `privileges.sql`. Docs: `docs/DISASTER-RECOVERY.md`. Not verified: a hosted target project (Free plan: 2 active projects in use), hosted two-factor portability, the live backup run.
- **PR #8 follow-up (Kyd's 06:58 review), prepared LOCALLY, NOT pushed (uncommitted in the session's working tree):** (1) per-column keyed SHA-256 hashes of `auth.users`, `auth.identities`, `auth.mfa_factors`, four synthetic accounts; (2) Storage restore verifies every bucket's public flag, size limit and file types and stops before uploading on a difference; (3) sessions, refresh tokens and single-use tokens left out of the backup (`-x`) and cleared on restore (`invalidate_sessions.sql`), with smoke checks that pre-backup tokens are refused. Local tests pass (PostgreSQL 16, synthetic). Awaiting Kyd's approval to push; a push rebuilds the PR #8 preview and runs the recovery test. Old review thread (runner context, comment 4787570052) is outdated and fixed by `2e63757`; resolve it when Kyd agrees. **Update (verified 4 Dec 08:45 ICT):** this follow-up is now on the branch as commit `98e3f9e` ("Backup: per-column auth hashes, bucket-settings check, sign-out on restore", 4 Dec 07:26 ICT), so the "NOT pushed" status above is superseded.
- **PR #8 review and decisions (4 Dec, dated notes; the records above are kept as they were):**
  - **09:03 ICT, review:** independent review of PR #8 at `98e3f9e` by the CMS session (which also wrote most of PR #8, so not fully independent). Recommendation: *ready after required fixes*. No FAIL findings. Required doc fixes C13 (untested Auth fallback in `DISASTER-RECOVERY.md` 4.6 left orphaned admin-role profiles), C14 (repository visibility history in `docs/DEPLOYMENT.md`), C15 (decrypt steps). Warnings kept for the record: encrypted backups and logs are exposed while the repository is public; a failed restore test blocks that week's backup; the CLI takes the database URL on its command line (single-use runner only). Not verified: hosted restore, the first live backup, the production database, production environment variables and GitHub secrets (not inspected).
  - **09:12 ICT, Kyd's decisions:** (1) approved one commit with C13–C15; (2) approved ONE live backup before merging, run from `fix/backup-encryption`: Kyd adds the two secrets himself and says when they are in; the session then enables the workflow, starts exactly one run, disables it straight away and reports the run ID and status; Kyd test-decrypts on his computer; (3) no merge of PR #8 until Kyd confirms that backup decrypts; (4) weekly schedule stays off until a live run passes and decrypts; (5) hosted restore test deferred; (6) repository visibility: Kyd decides and acts himself, not a session (his decision is not yet recorded here).
  - **Step 1 done (09:15 ICT):** commit `6d7e358` on PR #8 ("Docs: safer Auth fallback, repository visibility history, decrypt steps"; 2 files, docs only). Preview `6b1221c4` ready, deploy-preview context, not published, secret scan clean. Recovery test passed 34/34 (46 tables, 517 structure items, 3 files) in run 47249894004 (started by the push) and, unnecessarily, a second identical run 47249886633 that the session started by hand: on pull requests GitHub's path filter looks at the whole PR, so a docs-only push re-runs the test anyway. Synthetic data only.
  - **Safety note for step 2:** the `backup.yml` still on `main` is the OLD version, which uploads an **unencrypted** dump as an artifact and reads the same secret `SUPABASE_DB_URL`. Once the secret exists, that file must never run: keep the workflow disabled except for the single approved run, start that run only on `fix/backup-encryption`, never on `main`; its schedule is Sundays 20:41 UTC (Monday 03:41 ICT). If the merge is delayed, Kyd may remove `SUPABASE_DB_URL` after the run and add it back at merge time.
  - **Step 2, attempt 1 (4 Dec 09:32–09:33 ICT): FAILED SAFELY, no backup taken.** Kyd reported both secrets added (09:32). Pre-checks passed (PR #8 head `6d7e358`, workflow disabled, nothing queued or running). The session enabled `backup.yml` at 02:32:38 UTC, started ONE run on `fix/backup-encryption` at 02:32:40 and requested disable at 02:32:41; state verified `disabled_manually`. Run **47252400853** (`workflow_dispatch`, `fix/backup-encryption`, `6d7e358`) failed in "Check secrets are set": **both `SUPABASE_DB_URL` and `BACKUP_PASSPHRASE` were empty inside the run**, so the run never reached the database, nothing was dumped, and **no artifact was uploaded** (0 artifacts). The old `main` version did not run. Likely cause (not verified; the session cannot read the secrets list): the secrets were not saved as *repository* Actions secrets of `KTM-EduTech/kydmasong-web` (for example saved as Variables, Environment, Codespaces or Dependabot secrets, or organisation secrets not shared with this repository), or their names differ. Next: Kyd checks *Settings → Secrets and variables → Actions → Repository secrets*; a second run needs Kyd's approval.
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
- Proposed (4 Dec): correct the repository visibility statement in `docs/DEPLOYMENT.md` on `main` so it records the history (created private on 22 Nov; later public) rather than only the current state. Needs Kyd's approval of route: adjust the wording in PR #8 (CMS session's branch), or a separate small documentation branch and PR.

## Follow-up tasks (each needs its own approval)
1. **Canonical URLs:** fixed in the live build (www). Verify the sitemap and Open Graph URLs.
2. **SEO launch plan:** robots.txt, page-level `noindex` (currently missing: the page metadata overrides the root `robots` setting, so only robots.txt blocks crawling), sitemap, Search Console, order of steps.
3. **Persistent rate limiting:** the per-IP limit lives in each Netlify function's memory. Evaluate a free shared store.
4. **Legal pages:** Kyd reviews the Privacy Policy and legal pages so they describe reCAPTCHA, Resend, Supabase storage of enquiries, backup retention (90 days, encrypted, includes admin account data) and other integrations. Claude does not write the legal text.

## Documentation centre reference
- `/admin/help` (admin only): 21 chapters in 5 parts. PDF (61 pages) and EPUB 3 served by the admin-only route `/admin/help-files`.
- Sources `docs/user-guide/`; generator `scripts/user-guide/`. Rebuild the guide whenever a released feature changes what it describes.

---

# CMS standards and roadmap
Added 4 Dec 2026, approved by Kyd. These sections are standards and plans, **not authorisation to build anything**. If anything below conflicts with the Working rules, approvals or safeguards above, the rules above win: stop and ask Kyd.

**Document maintenance:** the CMS session may maintain this document and propose updates to it via a documentation PR. Changes to its standards, priorities or approval rules need Kyd's approval. Existing records above are never rewritten; corrections are added as dated notes.

**Status words used below:** Existing (on `main`) · Partial (some of it on `main`) · In progress (branch or PR open) · Approved (not started) · Proposed (needs Kyd's approval) · Deferred · Not built · Completed.

## A. CMS functional requirements
Status observed on `main` at `e39aa51` (4 Dec). Confirm before relying on it.

| Capability | Status | Notes |
|---|---|---|
| Pages and content | Existing | `pages` + `page_sections` |
| Blog and articles | Existing (admin) | Blog extension awaiting Kyd's decisions |
| Media library | Existing | `media` + `media_folders`; ImageKit is the primary image delivery service |
| Navigation | Existing | `nav_items` |
| Reusable content blocks and components | Partial | Sections exist; reusable components = Elements Branch 2 (Approved, not started) |
| SEO management | Partial | Per-item SEO title/description and redirects exist; launch steps = Follow-up task 2 |
| Content preview and publishing workflow | Partial | Draft preview exists; define publishing states before extending |
| Revision history and content restoration | Not built | Proposed |
| User and role management | Partial | One `admin` role; two admin accounts; MFA |
| Website embedding management | In progress | PR #7 (draft); approved-domain allowlist, exact origins only |
| CMS settings and configuration | Existing | `site_settings` |
| Documentation and help centre | Existing | Released via PR #6; see Documentation centre reference |

## B. Modular architecture and future extensibility
Principle: **build the CMS core once; extend it through independently maintainable modules.**
- Each module has its own code folder, migrations, admin screens and help chapter. It uses the shared core services (auth, media, settings, activity log, navigation) and does not change another module's internals.
- API-first design where it helps (typed server actions or route handlers), not for its own sake.
- Reusable UI components come from the shared component set; no module-specific copies.
- Feature flags and configuration live in CMS settings (no paid flag services). New modules ship switched off until Kyd enables them.
- Database: version-controlled migrations in `supabase/migrations/`, each with a rollback file, run only with approval. Prefer additive changes; never repurpose existing columns.
- Backward compatibility: existing pages, URLs and content keep working after every upgrade.
- Minimal coupling: a module can be disabled or removed without breaking the core.
- **Possible future modules (NOT authorised; each must go through section E):** learning management, educational resource library, membership management, events and announcements, digital product catalogue, interactive learning tools directory, additional external integrations.

## C. Security and administration
| Requirement | Status |
|---|---|
| Role-based access control | Partial: admin only. Any new role needs a design and Kyd's approval |
| Secure authentication and 2FA | Existing: admin requires MFA when enrolled |
| Server-side permission enforcement | Existing: RLS + role guard. Never rely on UI checks alone |
| Administrative audit log | Partial: `activity_log` table exists; coverage to be confirmed |
| Session management | Proposed |
| Input validation | Standard: validated server-side for every new form and action |
| Persistent rate limiting | Proposed: see Follow-up task 3 (free shared store) |
| Centralised integration management | Proposed. Secrets stay in Netlify; Kyd makes variable changes himself |
| System notifications | Proposed (includes the failed-email indicator in Admin → Enquiries) |
| Error monitoring and diagnostics | Proposed (free tier only) |

## D. Design and user experience standards
- Follow `docs/DESIGN-SYSTEM.md`, the fixed design decisions in `CLAUDE.md` and the latest approved KTM EduTech brand tokens. Do not hard-code colours or fonts the tokens define.
- Keep consistent typography and visual hierarchy, responsive layouts, accessible interactions (target WCAG 2.1 AA), consistent navigation, reusable interface components and the existing light/dark theme behaviour where applicable.
- No separate design language for any new module.

## E. Feature development lifecycle
1. Proposed → 2. Requirements approved → 3. Development (own branch) → 4. Testing (Deploy Preview against staging) → 5. Review and acceptance by Kyd → 6. Approved deployment (**merge and publish remain separate approvals**) → 7. Maintenance and documentation (help guide updated).

Each feature records its scope, dependencies, acceptance criteria, tests, database impact, rollback plan and owner session. A feature moves to the next stage only with Kyd's approval. Approval of one stage does not approve the next.

## F. Mandatory upgrade acceptance criteria
Every upgrade is checked against: existing functionality and regression testing; security and permissions; desktop, tablet and mobile responsiveness; accessibility; performance; design consistency; database safety (staging first, recoverable backup confirmed); backward compatibility; documentation; deployment and rollback procedures. Mark an item "N/A – reason" rather than skipping it, so small fixes stay proportionate.

## G. Future upgrade roadmap
Tiers and priorities are a planning aid; Kyd approves each item separately. Items already in the Outstanding tracker or Follow-up tasks are referenced, not duplicated. Completed releases stay in the Release log.

| Tier | Item | Status |
|---|---|---|
| 1 Essential foundations | Backups and disaster recovery (PR #8) | In progress |
| 1 | Staging database for Deploy Previews | Completed (isolation verified 4 Dec; old previews still use production, see Context) |
| 1 | Keep-alive `CRON_SECRET` (Outstanding tracker) | Proposed |
| 1 | Persistent rate limiting (Follow-up task 3) | Proposed |
| 2 Core improvements | Website embeds (PR #7, Elements Branch 1) | In progress (draft; testing awaits Kyd's go-ahead) |
| 2 | Custom code + reusable components (Elements Branch 2) | Approved, not started |
| 2 | Typography manager (Elements Branch 3) | Approved, not started |
| 2 | CMS fixes (Outstanding tracker) | Proposed |
| 2 | Revision history and content restoration | Proposed |
| 2 | Blog extension | Proposed (awaiting Kyd's decisions) |
| 2 | SEO launch (Follow-up task 2) | Deferred (indexing stays disabled by Kyd's decision) |
| 3 Architecture and extensibility | Module structure, settings-based feature flags, audit-log coverage | Proposed |
| 3 | Roles beyond admin | Proposed |
| 4 Future feature expansion | Possible future modules listed in B | Deferred (not authorised) |

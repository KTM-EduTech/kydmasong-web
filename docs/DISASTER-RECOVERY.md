# Disaster recovery: KTM EduTech website and CMS

How the site is backed up, what a backup contains and does not contain, and how to rebuild the site
in a new Supabase project. Scope: the Supabase project behind www.kydmasong.net. The code itself is in
this GitHub repository; Netlify settings are listed in docs/DEPLOYMENT.md.

> **Status (4 Dec 2026):** the weekly backup workflow is **disabled** and has not yet run against the
> live database. Everything below is tested with synthetic data on every pull request by
> `.github/workflows/backup-recovery-test.yml`; the first live run needs Kyd's approval.

## 1. How a backup is made

`.github/workflows/backup.yml` runs `scripts/backup/backup.sh` with the pinned Supabase CLI (3.5.0):

1. **Capture (read-only):** row counts of every table in the backup's scope, content hashes (one per
   site table, and one per column of the account tables, so every password hash, account attribute,
   identity and two-factor secret is compared), the structure fingerprint, and a list of tables
   holding data that are not in the backup. Hashes are keyed with a random per-run key and never
   printed, so they cannot be used to guess a value.
2. **Dump:** `roles.sql`, `schema.sql`, `data.sql` (Supabase's documented method; sign-in sessions
   and single-use tokens deliberately left out, see 4.3), plus
   `migrations_schema.sql`/`migrations_data.sql` (migration history), `extensions.sql`,
   `platform_objects.sql` (policies and triggers on Supabase-managed tables), `privileges.sql` (exact
   privileges of anon, authenticated, service_role and PUBLIC), `invalidate_sessions.sql` (the
   sign-out step of every restore), and every Storage file
   with `storage/manifest.json` (bucket settings, paths, sizes, SHA-256).
3. **Completeness:** every table in scope must be in the dump with the same rows as the live database
   (counted just before or just after the dump); every Storage file must download with the size and
   MD5 recorded by Storage.
4. **Encrypt** (OpenPGP, AES-256, passphrase) and check the file decrypts into an identical copy.
5. **Restore test** of that decrypted copy into a disposable local Supabase on the runner, then
   check rows, content hashes, structure, id counters, that everyone is signed out, Storage bucket
   settings and files, and an application smoke test.
6. Delete every unencrypted file; upload **only** `kydmasong-db.tar.gz.gpg` (kept 90 days).

Any failure stops the run before step 6: an incomplete or unverified backup is never uploaded.

## 2. Coverage and exclusion matrix

What the Supabase CLI 3.5.0 dumps was read from the CLI's own dump scripts (the `schema` dump excludes
Supabase-managed schemas; the `data` dump excludes a shorter list and keeps `auth` and `storage` data).
Each run also prints, by name and with the reason, every table that holds data but is not in the backup.

| Item | In the backup? | How | Verified by restore test |
|---|---|---|---|
| Site content (`public`, `private` tables) | **Yes** | `schema.sql` + `data.sql` | Rows, content hashes, structure |
| Functions, triggers, RLS policies on the site's tables | **Yes** | `schema.sql` | Structure fingerprint |
| Exact privileges (anon, authenticated, service_role, PUBLIC) | **Yes** | `privileges.sql` (a new project's default privileges would otherwise widen them; found by the recovery test) | Structure fingerprint (grants) |
| Id counters (sequences) | **Yes** | `data.sql` (setval) | Every counter ≥ highest id |
| Accounts: `auth.users` incl. password hashes, confirmation, ban and metadata; `auth.identities` | **Yes** | `data.sql` | Every column hashed and compared (named on mismatch, values never shown). Four synthetic accounts: admin, editor, banned (still refused), unverified two-factor; each signs in with its **original** password (local Supabase) |
| Two-factor factors (`auth.mfa_factors`) | **Yes** | `data.sql` | Every column hashed, incl. secret and status. Synthetic admin passes two-factor with the **original** secret (local Supabase). **Not verified for a hosted project**: see 4.3 |
| Auth audit log (`auth.audit_log_entries`) | Yes | `data.sql` | Rows |
| Sign-in sessions, refresh tokens, two-factor challenges, password-reset / confirmation / magic-link tokens (`auth.sessions`, `refresh_tokens`, `mfa_amr_claims`, `mfa_challenges`, `one_time_tokens`, `flow_state`, `saml_relay_states`, `oauth_authorizations`, `oauth_client_states`; token columns of `auth.users`) | **No, by design** | Left out of `data.sql` (`-x`); cleared on restore by `invalidate_sessions.sql` | Tables empty and token columns blank after restore; a refresh token, an access token and a password-reset link that worked before the backup are refused afterwards (see 4.3) |
| Sign-up trigger on `auth.users` (creates profiles) | **Yes** | `platform_objects.sql` (not in CLI dumps) | Trigger fires for a new user |
| Storage upload policies on `storage.objects` | **Yes** | `platform_objects.sql` (not in CLI dumps) | Visitor upload refused, admin upload allowed |
| Storage buckets (public flag, size limit, file types) | **Yes** | `data.sql` + manifest | Every bucket's public/private status, file-size limit and allowed file types must equal the manifest; a difference stops the Storage restore before any upload |
| Storage file records (`storage.objects`) | Yes | `data.sql` | Rows and keys |
| **Storage files themselves** | **Yes** | `storage/objects/...` + manifest | Uploaded to the restore and read back, SHA-256 identical; served publicly |
| Migration history (`supabase_migrations`) | **Yes** | `migrations_*.sql` (excluded by CLI dumps) | Versions identical |
| Extensions | Yes (list) | `extensions.sql` | Every source extension installed |
| Custom database roles | Yes | `roles.sql` (none today) | Applied first |
| Migration tables of Supabase services (`auth.schema_migrations`, `storage.migrations`) | No | Excluded by the CLI | A new project creates its own |
| Vault secrets (`vault` schema) | **No** | Excluded by the CLI | Not used by this site today; reported by name if data appears |
| Realtime, GraphQL, pgsodium, other platform schemas | No | Excluded by the CLI | Not used by this site; reported by name if data appears |
| Tables owned by an extension (e.g. pg_net responses) | No | pg_dump never dumps them | Reported by name if present |
| API keys, JWT secret, Auth settings (providers, sign-ups off, SMTP, redirect URLs, MFA settings) | **No** | Project configuration, not database | Re-enter by hand (section 4) |
| Netlify environment variables, DNS | No | Outside Supabase | docs/DEPLOYMENT.md |
| Edge functions | Not used | — | — |

## 3. Where the evidence comes from

Test evidence is kept separate; simulated tests are never described as Supabase recovery tests.

| Kind of test | Where | What it proves |
|---|---|---|
| 1. Local, synthetic PostgreSQL | Developer workspace (no Docker registry access) | Script logic, failure handling, parsing, encryption, restore into plain PostgreSQL |
| 2. Real Supabase CLI export format | `backup-recovery-test.yml` on GitHub | The pinned CLI's real `roles/schema/data` files back up and restore |
| 3. Disposable Supabase environment | `backup-recovery-test.yml`: two local Supabase stacks (Docker) on GitHub's runner | Restore into an empty Supabase; Auth, REST, Storage and RLS work afterwards (smoke test) |
| 4. GitHub Actions | Same workflow, on every pull request that touches backup code | The whole pipeline end to end, with logs |
| Live production backup | `backup.yml` (disabled) | **Not yet run.** Needs Kyd's approval |

A disposable **hosted** Supabase project was not used: the organisation's Free plan allows two active
projects, both in use (production and staging). See 4.3 for what that leaves unverified.

## 4. Recovery procedure (new Supabase project)

Never restore over the live project. You need: the encrypted backup, the passphrase, a computer with
`gpg`, `psql` (PostgreSQL 17 client) and `python3`, and this repository.

### 4.1 Prepare

1. Download the artifact from GitHub (Actions → Weekly database backup → run → Artifacts). GitHub
   delivers it as a `.zip`; unzip it to get `kydmasong-db.tar.gz.gpg`.
2. Decrypt into a new folder (asks for the passphrase):
   `mkdir restore && gpg --decrypt kydmasong-db.tar.gz.gpg | tar xz -C restore/`
3. Check the files: `python3 scripts/backup/storage_backup.py verify restore/storage`.
4. Create a new Supabase project (same region, Postgres 17). In the new project:
   *Authentication → Sign In / Providers*: turn **off** "Allow new users to sign up" before restoring.

### 4.2 Database

With the new project's **session pooler** connection string in an environment variable (never on the
command line), run, in this order, in one transaction:

```bash
export RESTORE_URL='postgresql://postgres.<new-ref>:<password>@<pooler-host>:5432/postgres'
python3 scripts/backup/pg_env.py RESTORE_URL psql --single-transaction -v ON_ERROR_STOP=1 \
  -f restore/roles.sql -f restore/extensions.sql -f restore/schema.sql -f restore/migrations_schema.sql \
  -c 'SET session_replication_role = replica' \
  -f restore/data.sql -f restore/migrations_data.sql -f restore/invalidate_sessions.sql \
  -c 'SET session_replication_role = origin' \
  -f restore/platform_objects.sql -f restore/privileges.sql
```

If it fails, nothing is changed: fix the cause (often a missing extension; enable it under
*Database → Extensions*) and run it again.

### 4.3 Authentication

* **Accounts and passwords** come back with `data.sql` (`auth.users`, `auth.identities`). The
  recovery test proves the original password still works after a restore into a fresh Supabase of
  the same Auth version. A hosted project may run a newer Auth version; if `data.sql` fails on an
  `auth.*` table, see 4.6.
* **Two-factor:** the factors come back as rows. Whether a hosted project can still check them
  depends on how that project stores the authenticator secrets, which could not be verified without
  a hosted test project. After a restore, sign in: if the two-factor code is refused, remove the
  admin's factor (*Authentication → Users → user → MFA*: delete the factor) and enrol again under
  */admin/account*. This needs only Supabase dashboard access.
* **Sessions and tokens: everyone starts signed out.** Exactly what happens:
  * The backup never contains sign-in sessions, refresh tokens, unfinished two-factor challenges, or
    password-reset, confirmation and magic-link tokens (the tables in section 2 are left out of
    `data.sql`). Old sessions are therefore not restored.
  * `invalidate_sessions.sql`, part of the restore transaction in 4.2, empties those tables and blanks
    the token columns of `auth.users`. On a new project there is nothing to delete; it matters if a
    restore is ever made into a project that already holds sessions.
  * Result: every refresh token and every emailed link or code issued before the restore is refused.
    Everyone, admins included, signs in again with their (restored) password and two-factor code.
    Anyone who had asked for a password reset or email confirmation asks again.
  * **Access tokens** (the short-lived tokens browsers hold) are signed, not stored. On a **new**
    project they are refused, because it has different signing keys. If you ever restore into the
    **same** project, Auth should refuse them because their session no longer exists (the recovery
    test checks this), but the database API
    checks only signature and expiry, so one could still read or write what its owner was allowed
    to until it expires (1 hour by default). If you suspect a token was stolen, rotate the project's
    JWT signing keys in the Supabase dashboard after the restore; that ends them at once.
  * The recovery test measures each of these on every run (it prints `INFO` with the result for the
    database API).
* **Project settings that are not in any backup:** sign-ups off, password rules, MFA (TOTP) enabled,
  Site URL / redirect URLs, SMTP. Set them as they were (see docs/DEPLOYMENT.md).

### 4.4 Storage files

```bash
SUPABASE_URL=https://<new-ref>.supabase.co SUPABASE_SERVICE_KEY='<new secret/service key>' \
  python3 scripts/backup/storage_backup.py restore restore/storage
SUPABASE_URL=https://<new-ref>.supabase.co python3 scripts/backup/storage_backup.py check-public restore/storage
```

`restore` creates missing buckets with the recorded settings, then checks that **every** bucket has
the backed-up public/private status, file-size limit and allowed file types. If any bucket differs
(for example it already existed as public), it stops before uploading anything and names the bucket
and the setting; fix the setting under *Storage → bucket → Edit* and run it again. It then uploads
every file and reads each one back to compare its SHA-256. The upload rules come from
`platform_objects.sql`.

### 4.5 Point the site at the new project

Update the Netlify variables `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` for
Production, redeploy, and check: public pages, admin sign-in with two-factor, editing a page,
uploading an image, the contact form.

### 4.6 If an Auth table does not restore (version differences)

If step 4.2 fails on an `auth.*` table, restore without the accounts and recreate the admins. **This
fallback has not been tested**; follow it carefully and check each step.

1. In `restore/data.sql`, delete every `COPY "auth".…` block **and** the `COPY "public"."profiles"`
   block (each block runs from its `COPY` line to the line `\.`). Profiles belong to accounts: without
   this, old profile rows, including their admin role, would remain attached to no account. Then run
   4.2 again.
2. The restore does not check links between tables, so clear the links to accounts that no longer
   exist (what `on delete set null` would have done). In the SQL editor:
   ```sql
   update public.pages set updated_by = null
     where updated_by is not null and updated_by not in (select id from auth.users);
   update public.activity_log set actor_id = null
     where actor_id is not null and actor_id not in (select id from auth.users);
   ```
   Pages and activity records stay; they no longer show who last changed them.
3. Create each admin under *Authentication → Users → Add user* (new password). The sign-up trigger
   creates their profile. Then, in the SQL editor:
   `update public.profiles set role = 'admin' where email = '<admin email>';`
4. Enrol two-factor again under /admin/account.

## 5. Security of backups

* Encrypted before upload; the passphrase exists only as a GitHub secret and in Kyd's password manager.
* While the repository is **public**, anyone can read the workflow logs and anyone signed in to
  GitHub can download the artifacts. Artifacts are useless without the passphrase; logs show table
  names, file counts and OK/MISMATCH only. Repository visibility is Kyd's decision.
* The database URL reaches `psql` through environment variables only (`pg_env.py`). The Supabase CLI
  3.5.0 accepts a database URL only on its command line; on GitHub's single-use runner this is not
  visible to anyone else, and GitHub masks the secret in logs.
* Third-party actions are pinned to full commit SHAs; the job has read-only repository permissions.
* The backup holds password hashes and two-factor secrets (needed to restore accounts) but no sessions
  or single-use tokens.
* The disposable restore database exists only on the runner and is deleted with it.

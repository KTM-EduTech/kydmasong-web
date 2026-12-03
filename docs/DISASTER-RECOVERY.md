# Disaster recovery: KTM EduTech website and CMS

How the site is backed up, what a backup contains and does not contain, and how to rebuild the site
in a new Supabase project. Scope: the Supabase project behind www.kydmasong.net. The code itself is in
this GitHub repository; Netlify settings are listed in docs/DEPLOYMENT.md.

> **Status (4 Dec 2026):** the weekly backup workflow is **disabled** and has not yet run against the
> live database. Everything below is tested with synthetic data on every pull request by
> `.github/workflows/backup-recovery-test.yml`; the first live run needs Kyd's approval.

## 1. How a backup is made

`.github/workflows/backup.yml` runs `scripts/backup/backup.sh` with the pinned Supabase CLI (3.5.0):

1. **Capture (read-only):** row counts of every table in the backup's scope, content hashes, the
   structure fingerprint, and a list of tables holding data that the CLI does not dump.
2. **Dump:** `roles.sql`, `schema.sql`, `data.sql` (Supabase's documented method), plus
   `migrations_schema.sql`/`migrations_data.sql` (migration history), `extensions.sql`,
   `platform_objects.sql` (policies and triggers on Supabase-managed tables), `privileges.sql` (exact
   privileges of anon, authenticated, service_role and PUBLIC), and every Storage file
   with `storage/manifest.json` (bucket settings, paths, sizes, SHA-256).
3. **Completeness:** every table in scope must be in the dump with the same rows as the live database
   (counted just before or just after the dump); every Storage file must download with the size and
   MD5 recorded by Storage.
4. **Encrypt** (OpenPGP, AES-256, passphrase) and check the file decrypts into an identical copy.
5. **Restore test** of that decrypted copy into a disposable local Supabase on the runner, then
   check rows, content hashes, structure, id counters, Storage files, and an application smoke test.
6. Delete every unencrypted file; upload **only** `kydmasong-db.tar.gz.gpg` (kept 90 days).

Any failure stops the run before step 6: an incomplete or unverified backup is never uploaded.

## 2. Coverage and exclusion matrix

What the Supabase CLI 3.5.0 dumps was read from the CLI's own dump scripts (the `schema` dump excludes
Supabase-managed schemas; the `data` dump excludes a shorter list and keeps `auth` and `storage` data).
Each run also prints, by name, every table that holds data but is outside the dump.

| Item | In the backup? | How | Verified by restore test |
|---|---|---|---|
| Site content (`public`, `private` tables) | **Yes** | `schema.sql` + `data.sql` | Rows, content hashes, structure |
| Functions, triggers, RLS policies on the site's tables | **Yes** | `schema.sql` | Structure fingerprint |
| Exact privileges (anon, authenticated, service_role, PUBLIC) | **Yes** | `privileges.sql` (a new project's default privileges would otherwise widen them; found by the recovery test) | Structure fingerprint (grants) |
| Id counters (sequences) | **Yes** | `data.sql` (setval) | Every counter ≥ highest id |
| Admin accounts: `auth.users` incl. password hashes, `auth.identities` | **Yes** | `data.sql` | Rows and keys; synthetic admin signs in with the **original** password (local Supabase) |
| Two-factor factors (`auth.mfa_factors`) | **Yes (rows)** | `data.sql` | Synthetic admin passes two-factor with the **original** secret (local Supabase). **Not verified for a hosted project**: see 4.3 |
| Sessions and refresh tokens (`auth.sessions`, `auth.refresh_tokens`) | Yes | `data.sql` | Rows. Old tokens do not work on a new project (different signing keys) |
| Sign-up trigger on `auth.users` (creates profiles) | **Yes** | `platform_objects.sql` (not in CLI dumps) | Trigger fires for a new user |
| Storage upload policies on `storage.objects` | **Yes** | `platform_objects.sql` (not in CLI dumps) | Visitor upload refused, admin upload allowed |
| Storage buckets (public flag, size limit, file types) | **Yes** | `data.sql` + manifest | Rows; bucket recreated if missing |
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

1. Download the artifact from GitHub (Actions → Weekly database backup → run → Artifacts).
2. Decrypt: `gpg --decrypt kydmasong-db.tar.gz.gpg | tar xz -C restore/` (asks for the passphrase).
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
  -f restore/data.sql -f restore/migrations_data.sql \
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
* **Sessions:** old sessions cannot be used (new signing keys). To be sure, run
  `delete from auth.sessions;` on the new project.
* **Project settings that are not in any backup:** sign-ups off, password rules, MFA (TOTP) enabled,
  Site URL / redirect URLs, SMTP. Set them as they were (see docs/DEPLOYMENT.md).

### 4.4 Storage files

```bash
SUPABASE_URL=https://<new-ref>.supabase.co SUPABASE_SERVICE_KEY='<new secret/service key>' \
  python3 scripts/backup/storage_backup.py restore restore/storage
SUPABASE_URL=https://<new-ref>.supabase.co python3 scripts/backup/storage_backup.py check-public restore/storage
```

`restore` creates missing buckets with the recorded settings, uploads every file, and reads each one
back to compare its SHA-256. The upload rules come from `platform_objects.sql`.

### 4.5 Point the site at the new project

Update the Netlify variables `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` for
Production, redeploy, and check: public pages, admin sign-in with two-factor, editing a page,
uploading an image, the contact form.

### 4.6 If an Auth table does not restore (version differences)

If step 4.2 fails on an `auth.*` table, restore without Auth data and recreate the admins:

1. Remove the `COPY "auth".…` blocks from `data.sql` (one per table) and run 4.2 again.
2. Create each admin under *Authentication → Users → Add user* (new password), then in the SQL editor:
   `update public.profiles set role = 'admin' where email = '<admin email>';`
3. Enrol two-factor again under /admin/account.
Content still references the old user ids (for example `activity_log.actor_id`); those links show as
"unknown user" but nothing breaks (`on delete set null`).

## 5. Security of backups

* Encrypted before upload; the passphrase exists only as a GitHub secret and in Kyd's password manager.
* The repository is **public**: anyone signed in to GitHub can download artifacts and read workflow
  logs. Artifacts are useless without the passphrase; logs show table names, file counts and
  OK/MISMATCH only. Making the repository private is a further option (Kyd's decision).
* The database URL reaches `psql` through environment variables only (`pg_env.py`). The Supabase CLI
  3.5.0 accepts a database URL only on its command line; on GitHub's single-use runner this is not
  visible to anyone else, and GitHub masks the secret in logs.
* Third-party actions are pinned to full commit SHAs; the job has read-only repository permissions.
* The disposable restore database exists only on the runner and is deleted with it.

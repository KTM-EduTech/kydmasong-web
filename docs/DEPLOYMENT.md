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
- `SUPABASE_DB_URL` = Supabase → *Connect → Session pooler* URI with your database password, and
  `BACKUP_PASSPHRASE` = a long random passphrase (at least 24 characters; keep a copy in your password
  manager) → enable `.github/workflows/backup.yml` (weekly dump kept 90 days under *Actions → artifacts*).

**What a backup contains:** `roles.sql`, `schema.sql` and `data.sql`, made with the Supabase CLI (pinned
version, see `SUPABASE_CLI_VERSION` in the workflow) as Supabase's backup guide describes. The data includes
all site content, enquiries, the activity log and the **admin sign-in accounts** (`auth.users`, password hashes
and two-factor settings), plus the Storage file *records*. It does **not** contain the uploaded files themselves
(keep copies of the images in the Media library) or project settings such as API keys and Auth settings.

**How each run is checked (any failure stops the run and nothing is uploaded):**

1. Row counts of every table are taken from the live database before and after the dump, in a read-only
   transaction (`scripts/backup/count_rows.sql`).
2. *Completeness:* every table must be in the dump with the same number of rows
   (`scripts/backup/backup_check.py`). A row written during the backup is allowed for.
3. *Encryption:* the archive is encrypted (OpenPGP, AES-256), checked to be encrypted with no readable SQL, and
   decrypted again into files identical to the dump.
4. *Restore test:* the decrypted copy is restored into a temporary empty Supabase database on GitHub's runner
   (roles, schema, then the site's own data in `public` and `private`). Every table must have the same number
   of rows as the dump, and every id counter must be restored (`scripts/backup/check_sequences.sql`). The
   temporary database is deleted afterwards. Auth and Storage data are covered by step 2 only: those tables
   are managed by Supabase and differ between versions.
5. All unencrypted files are deleted; only `kydmasong-db.tar.gz.gpg` is uploaded.

The repository is public: anyone signed in to GitHub can download artifacts and read workflow logs. That is
why only the encrypted file is uploaded and the logs show table names and OK/MISMATCH, never row counts or
data. The checks are tested by `python3 scripts/backup/backup_check_test.py`.

**To open a backup** (GnuPG is built into Linux; on macOS install GPG Suite, on Windows Gpg4win):

```bash
gpg --decrypt kydmasong-db.tar.gz.gpg | tar xz   # asks for BACKUP_PASSPHRASE; gives roles.sql, schema.sql, data.sql
```

**To restore** (into a new, empty Supabase project only, never over the live database), following Supabase's
guide: apply the files in this order with the new project's connection string:

```bash
psql --single-transaction --variable ON_ERROR_STOP=1 \
  --file roles.sql --file schema.sql \
  --command 'SET session_replication_role = replica' \
  --file data.sql --dbname "<new project's connection string>"
```

Then re-upload the Storage files and set the project's Auth settings and Netlify variables.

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

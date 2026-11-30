---
title: Maintenance for developers
summary: Working rules, local checks, database changes, environment variables and updating this guide.
time: 10 min
---

This chapter is for whoever maintains the website's code. The full technical notes are in the repository:
`README.md`, `docs/DEPLOYMENT.md`, `docs/TESTING.md` and `docs/DESIGN-SYSTEM.md`.

## Working rules

- One branch per piece of work; open a pull request and check its Deploy Preview.
- No direct commits to `main`. Merge only after the owner approves.
- No database changes, SQL, DNS changes, environment-variable changes or production deployments without the
  owner's explicit approval.
- Small, controlled changes; no new dependencies without a reason; no paid services or plan upgrades.
- Do not invent content: legal text, employment details, dates or project descriptions stay unpublished or
  flagged until verified.

## Checks before committing

```bash
npx tsc --noEmit
npx eslint src
npm run build
npm run test:contact
```

`test:contact` runs the contact-form security tests (reCAPTCHA verification, allowed hostnames, the hidden trap
field and outdated forms).

## Database changes

- Schema changes go in `supabase/migrations/` as new, timestamped files, committed with the code that needs them.
- One-off data fixes go in `supabase/manual/`, with a matching rollback, and are run only when approved.
- Never edit live content directly in the database; use the content manager.

## Environment variables

Set in Netlify → *Site configuration → Environment variables*. Values are never written into code or documents.

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Connect to Supabase (public; data is protected by row-level security) |
| `NEXT_PUBLIC_SITE_URL` | The canonical address, `https://www.kydmasong.net` |
| `NEXT_PUBLIC_RECAPTCHA_SITE_KEY`, `RECAPTCHA_SECRET_KEY` | Contact-form spam check (the secret is server-only) |
| `RESEND_API_KEY` | Sends enquiry notification emails (secret) |
| `CRON_SECRET` | Protects the scheduled keep-alive job (secret) |
| `NEXT_PUBLIC_NOINDEX` | `1` keeps the whole site out of search engines |

## Scheduled jobs

GitHub Actions run a daily keep-alive request (so the free Supabase project is not paused) and a weekly database
backup kept for 90 days, once their repository secrets are set.

## Updating this guide {#updating-this-guide}

The guide's sources live in `docs/user-guide/`. Each chapter is a Markdown file in `content/`, and
`guide.json` sets the parts and chapter order. After editing:

```bash
python3 scripts/user-guide/annotate.py   # only if screenshots changed
node scripts/user-guide/build.mjs        # rebuilds the web guide, PDF and EPUB
```

Commit the sources and the regenerated files together. Full instructions, including how to add a chapter for a
new feature and how to retake screenshots, are in `docs/user-guide/README.md`.

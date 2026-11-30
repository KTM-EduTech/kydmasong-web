---
title: How publishing works
summary: The difference between content changes and code changes, how releases reach the live site, and how to roll back.
time: 10 min
---

## Two kinds of change

| | Content changes | Code changes |
|---|---|---|
| Examples | Text, images, pages, projects, menus, settings | Design, layout, new features, fixes, this guide |
| Made in | The content manager (`/admin`) | The GitHub repository **KTM-EduTech/kydmasong-web** |
| Stored in | The Supabase database and storage | Git |
| Goes live | Within seconds of **Save** | Only when a new build is published on Netlify |
| Uses Netlify build credits | No | Yes – about 15 credits per production build |

![Content edits go live on Save; code changes go live only when published](images/publishing-flow.svg)

## How a code change reaches the site

::: steps
1. The change is made on its own **branch** – never directly on `main`.
2. A **pull request** (PR) is opened. Netlify builds a **Deploy Preview** with its own address, where the change
   can be checked safely. Previews are free.
3. When the owner approves, the PR is merged into `main`.
4. Netlify builds a new production deploy. At present production **publishing is locked**, so the new build does
   not go live by itself; it is published from the Netlify *Deploys* list after a final check.
:::

::: warning
**Every merge to `main` starts a production build**, which uses Netlify credits on the free plan (300 per month,
hard limit). If credits run out, the free plan does not charge – the site pauses until the next monthly cycle.
Merge only approved, checked work.
:::

## Rolling back

If a release causes a problem:

- **Instant rollback** (about one minute, no build): in Netlify → **Deploys**, open the last good production
  deploy and select **Publish deploy**. Publishing then stays locked to that deploy until it is unlocked.
- **Permanent revert**: revert the merged PR on GitHub, check the revert's Deploy Preview, and merge it.

Content is not affected by either: pages, projects and enquiries saved in the content manager stay as they
are. Environment variables are not part of a deploy either; a rolled-back deploy runs with today's settings.

## What lives where

| Service | What it does | Who changes it |
|---|---|---|
| Netlify | Builds and hosts the website | Owner / developer |
| Supabase | Database, file storage and administrator sign-in | Owner; schema changes by migration only |
| GitHub | The code and its history | Developer, through branches and pull requests |
| Google reCAPTCHA | Contact-form spam check | Owner |
| Resend | Sends the enquiry notification emails | Owner |
| ImageKit | Hosts some older images (*External link* items) | Owner |
| Cloudflare | DNS for kydmasong.net | Owner |

::: important
Secret keys (for reCAPTCHA, Resend and the database) are stored only in Netlify's environment settings or the
service itself. They are never placed in the content manager, the code, documents or chat messages.
:::

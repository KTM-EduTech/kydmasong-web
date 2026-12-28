---
title: Current limitations and planned work
summary: What the content manager does not do yet, and work that is planned but not available.
time: 5 min
---

This guide only describes features that exist. This chapter lists the gaps you may notice, so you know they
are expected.

## Limitations in the current version

| Limitation | Workaround |
|---|---|
| No version history or undo after saving | Copy text before large edits, or work on a duplicated page |
| No warning when two people edit the same item | Agree who is editing what; the last save wins |
| The Pages list can unpublish the homepage (the editor cannot) | Do not use **Unpublish** on the Home row; if it happens, select **Publish** |
| The *Used in* check in the media library can be slow on large libraries | Wait for *Checking…* to finish before deleting |
| Administrator accounts cannot be created in the content manager | The owner creates them in Supabase |
| Password reset by email is not offered on the sign-in page | Use the backup administrator account to regain access |
| The connection-based contact-form limit is per server instance | The per-email limit in the database still applies |
| A copied section can only be pasted in the same browser | Copy and paste on the same computer, or duplicate the page |
| Reordering a menu item does not move the items nested under it | Move the nested items as well, and check the indentation before saving |
| Some websites (often including Google Sites) refuse to be shown inside other websites | Visitors get an "Open in a new tab" card; use the website's own embed code where it offers one |
| The embedding check reflects the website's rules on the day you check | Select **Check embedding** again if an embed goes blank |

## Planned, not yet available

::: planned
These items are planned or under discussion. **None of them is available yet**, and details may change.

- **Search-engine launch** – opening the site to search engines, with a reviewed sitemap and Google Search
  Console.
- **Blog extension** – the additional features in the Blog Management System brief, awaiting decisions.
- **Content-manager fixes** – a faster *Used in* check, clearer wording in the image picker, and protecting the
  homepage from being unpublished from the Pages list.
- **Shared rate limiting** for the contact form across all server instances.
- **Legal page review** – updating the Privacy Policy to mention Google reCAPTCHA and Resend.
:::

When one of these is released, its chapter in this guide will be updated, and this list will change.

---
title: Redirects and search engines
summary: Forward old addresses to new ones, and control how pages appear in search results.
time: Reference
---

## Redirects

A redirect sends visitors from an old address to a new one – for example after you rename a page, or for a
link from the old website.

::: steps
1. Open **Redirects** and select **New redirect**.
2. **From path** – the old address, starting with `/`, without spaces. For example `/old-page`.
3. **To** – a path such as `/new-page`, or a full `https://` address.
4. **Type** – **Permanent (301)** when the page has moved for good (best for search engines), or
   **Temporary (302)**.
5. Leave **Enabled** ticked and save. You will see *Redirect saved*.
:::

::: important
A redirect only applies to an address that **does not match an existing page**. If a published page still uses
the old address, visitors see that page instead. A redirect cannot point to itself.
:::

Untick **Enabled** to switch a redirect off without deleting it.

## Search engines: the current position

::: warning
**The whole site is currently hidden from search engines.** This is deliberate while the new website is being
finalised: the site's `robots.txt` asks all search engines not to index any page. Opening the site to search
engines is a separate, planned step (*SEO launch*), and it is not done from the content manager.
:::

The page-level options below are already saved with each page and will take effect once the site is opened to
search engines.

## Page-level search settings

In a page's **Page settings & SEO** tab:

| Setting | Effect |
|---|---|
| SEO title | The title in search results and the browser tab. Defaults to the page title, combined using the *Title template* in Settings |
| Meta description | The summary in search results. Aim for 120–160 characters |
| Social sharing image | The image shown when the page is shared on social media or messaging apps. 1200 × 630 px works best |
| Include in sitemap | Lists the page in `sitemap.xml`, which helps search engines find it |
| Canonical URL (advanced) | Only for a page that duplicates another address |
| Hide from search engines (noindex) | Asks search engines not to show this page. Draft pages are never indexed |

Projects and blog posts have their own **SEO title** and **Meta description** fields.

## Always excluded

Whatever the settings, the content manager (`/admin`) and technical addresses (`/api/`) are excluded from
search engines, and known AI-training crawlers are asked not to use the site.

::: tip
Write each meta description for a person, not a search engine: say what the page offers and why it is useful,
in plain language.
:::

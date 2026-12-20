---
title: Site settings
summary: Reference for every option under Settings, from the logo and colours to contact details and search defaults.
time: Reference
---

**Settings** holds details used across the whole site. Changes apply to every page as soon as you save.

![Part of the Settings page](images/settings.jpg)

::: legend
1. **Choose from library** – picks the logo from the media library.
2. **Logo alt text** – the text read out for the logo.
3. **Show logo on a navy badge in the header** – keeps a gold logo readable in light mode.
4. **Favicon** – the small icon in browser tabs. Use a square PNG of at least 192 × 192 px.
5. **Default theme for first-time visitors** – light or dark. Visitors can switch, and their choice is
   remembered.
:::

## Identity & logo

| Setting | Notes |
|---|---|
| Site name, Owner name | Used in titles and the footer |
| Logo, Logo alt text | The official logo is *ktm-logo gs.png* |
| Show logo on a navy badge in the header | Recommended for the gold logo |
| Favicon | Square PNG, at least 192 × 192 px |

## Brand & appearance

| Setting | Notes |
|---|---|
| Brand colours | Official KTM EduTech colours: Navy **#232450** and Gold **#FEDC69**. Changing them affects the whole site |
| Font | Currently one option: *Poppins (self-hosted)*, the brand font |
| Default theme for first-time visitors | Light is recommended |

::: warning
Do not change the brand colours or font without a design decision. They are part of the KTM EduTech design
system and affect every page.
:::

## Contact & location

| Setting | Notes |
|---|---|
| Public email | Shown on the site, and used for the "email me directly" fallback on the contact form |
| Main base (primary location), Current location | Shown in *Location and availability* sections as *Based in* and *Currently in*. Leave *Current location* empty to hide it |
| Map latitude, Map longitude, Google Maps search name | Position of the main base's map, and the search used by **Open in Maps** |
| Current location latitude, Current location longitude, Current location: Google Maps search name | Position of the current location's map. A map only appears for a location that has both coordinates |
| Availability statement | Short text about your availability |
| Contact form enquiry types | The options in the form's *Enquiry type* list |
| Privacy Policy URL | Linked from the contact form's consent box |

## Header & footer

| Setting | Notes |
|---|---|
| Footer description, Footer tagline, Copyright text | Footer text |
| Social media links | Choose a **Platform** and enter the **URL** for each |

## Navbar style

Changes how the site header and its dropdown / mega menus look. Every option starts on **Default**, which
keeps the KTM EduTech design-system look. **Reset all to defaults** puts every option back.

| Setting | Notes |
|---|---|
| Position | **Sticky** (stays at the top while scrolling, the original behaviour), **Fixed** (always on top) or **Static** (scrolls away) |
| Transparent at the top of the page | On: see-through until the visitor scrolls, then the glass background appears. Off: background always shown |
| Bar height, Font size, Font weight, Link padding, Space between links | Size and spacing of the menu bar |
| Background opacity, Glass blur | Below 100% opacity the blur shows through (glass effect). Blur 0 turns it off |
| Colours (Light mode / Dark mode tabs) | Bar background, link colours, hover highlight, accent, borders and the panel colours. Leave a colour empty to use the default; use the format `#RRGGBB` |

::: note
Menu *links* are not edited here: use **Navigation**. If you give the bar a dark background, also check the
**Panel** colours so dropdown text stays readable.
:::

## Search engines (defaults)

| Setting | Notes |
|---|---|
| Default title (homepage) | Title for the homepage in search results |
| Title template | `%s` is replaced by the page title, e.g. `%s \| KTM EduTech` |
| Default meta description | Used when a page has none of its own |
| Default social sharing image | Used when a page has no sharing image |

## Embedded websites

| Setting | Notes |
|---|---|
| Approved websites for embedding | Exact host names (such as `sites.google.com`) that Website embed and Embed code sections may show. No wildcards. Removing a host turns its embeds into "Open in a new tab" cards. See [Approve a website](#approve-a-website) |

## Blog

| Setting | Notes |
|---|---|
| Blog enabled (public) | While off, `/blog` is hidden from visitors and search engines. You can still write and preview posts |

::: note
**What Settings does not control.** The website's domain, hosting, email delivery, spam protection and
whether search engines may index the whole site are configured outside the content manager. See
[How publishing works](#how-publishing-works).
:::

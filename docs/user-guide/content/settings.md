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

## Navbar style {#navbar-style}

Changes how the site header and its dropdown and mega menus look. Everything starts on **Default**, which keeps the KTM
EduTech design. Menu *links* are not edited here: use [Navigation](#menus).

![The Navbar style card](images/navbar-style.jpg)

::: legend
1. **Reset all to defaults** – puts every navbar option back. Select **Save** afterwards to apply it.
2. **Position** – how the bar behaves when the page scrolls.
3. **Transparent at the top of the page** – see-through until the visitor scrolls.
4. **Light mode / Dark mode** – each mode has its own set of colours. Check both.
5. **Colour swatch and value** – pick a colour, or type it as `#RRGGBB`. An empty box uses the default.
:::

### Position and size

| Setting | Default | Notes |
|-----|---|-----------|
| Position | Sticky | **Sticky** stays at the top while scrolling. **Fixed** is always on top, with the page scrolling underneath. **Static** scrolls away with the page |
| Transparent at the top of the page | On | On: see-through until the visitor scrolls, then the glass background appears. Off: the background is always shown |
| Bar height | 80 px | 56 to 104 px |
| Background opacity | 85% | Below 100%, the blurred page shows through |
| Glass blur | 24 px | 0 turns the blur off |
| Font size | 15 px | Also sets the size of the links in the desktop panels |
| Font weight | Medium 500 | Regular 400 to Bold 700 |
| Link padding (left/right) | 16 px | Space inside each link |
| Space between links | 4 px | Space between one link and the next |

### Colours and their defaults {#navbar-colours}

An empty box shows its default in grey, and the swatch beside it shows that same colour.

| Colour | Light mode | Dark mode |
|---|---|---|
| Bar background | `#F7F7FB` | `#14152F` |
| Link text | navy 72% (swatch `#616181`) | white 74% (swatch `#BBBBC5`) |
| Link text on hover | `#232450` | `#F5F5FA` |
| Current page link | `#232450` | `#F5F5FA` |
| Hover highlight | `#EEEEF6` | `#1B1C3D` |
| Accent (underline, column rule) | `#FEDC69` | `#FEDC69` |
| Borders | navy 12% (swatch `#E5E5EA`) | white 14% (swatch `#34344B`) |
| Panel background | `#FFFFFF` | `#232450` |
| Panel links | navy 72% (swatch `#616181`) | white 74% (swatch `#BBBBC5`) |
| Panel links on hover / current | `#232450` | `#F5F5FA` |
| Mega menu column headings | `#232450` | `#F5F5FA` |

::: note
Defaults such as *navy 72%* are partly see-through. A swatch cannot show that, so it shows the colour as it looks on the
usual background. Picking a colour replaces the default with a solid one. To go back, select the round arrow
(**Use default**) beside the box.
:::

### What each colour affects

- **Link text** is also used for hover, the current page and the icons, unless those have a colour of their own.
- **The theme toggle follows the bar.** The sun/moon button and the mobile menu and close icons use
  **Current page link** if you set it, and otherwise **Link text**. You do not need to colour them separately.
- **Accent** colours the short underline below the section the visitor is in, the line under column headings, and the
  bar beside the current page in the mobile menu. It is gold by default.
- **Bar colours also apply to the mobile menu.** **Panel** colours apply only to the dropdown and mega menu panels on
  larger screens.

### Example: a navy bar in light mode

::: steps
1. Select the **Light mode** tab.
2. Set **Bar background** to `#232450` and **Link text** to `#FFFFFF`. The theme toggle turns white as well.
3. Set **Hover highlight** to a dark shade such as `#34366B`. The default is almost white, so white text on it cannot be
   read.
4. Turn off **Transparent at the top of the page**. Otherwise the white links sit on the light page until the visitor
   scrolls.
5. Check that no *Low contrast* warning is shown, then select **Save**.
6. Look at the site in light mode, in dark mode and on a phone.
:::

::: important
A *Low contrast* warning lists text that may be hard to read, for example *Light mode: Link text on
hover (on the hover highlight) (1.2:1, aim for at least 4.5:1)*. It does not stop you saving. It cannot judge a transparent or see-through bar over your page, so
always look at the site too.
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

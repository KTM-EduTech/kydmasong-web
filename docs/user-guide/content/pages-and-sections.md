---
title: Pages, sections and the rich text editor
summary: Reference for page statuses, every section type, and the rich text editor.
time: Reference
---

## Page statuses and buttons

| Status or button | Meaning |
|---|---|
| Draft | Saved, but not visible to visitors |
| Published | Visible to visitors |
| Save | Saves changes and keeps the current status |
| Save & publish | Saves and makes a draft page public |
| Unpublish | Returns a published page to draft. Not available for the homepage in the editor |
| Preview | Opens the saved page, including drafts, as visitors will see it |

Rules that always apply:

- The homepage is the page with the address `home`. Its address cannot be changed and it cannot be deleted.
- A page address (*URL slug*) must be unique.
- Hidden sections are saved but not shown on the site.

## Section types {#section-types}

| Section | What it shows | Notes |
|---|---|---|
| Layout (columns and blocks) | One to four columns that you fill with headings, text, images, videos, maps, buttons, cards and more | See [Build a layout with columns and blocks](#build-a-layout) |
| Hero | Large headline with buttons, optional pop-ups, and either two figure cards or a before/after slider | Used at the top of the homepage |
| Page header | Title block for inner pages, with an optional image | New pages start with one |
| Introduction with portrait | Text on one side and a portrait on the other | |
| Rich text | Free content: headings, lists, images, tables, videos, links | Uses the rich text editor |
| Code snippet | Code for visitors to read and copy, e.g. a lesson example | Shown as text, never run. Language label, file name, line numbers and a Copy button. To show another website, use an embed section instead |
| Toolkit strip | A slowly scrolling strip of names, such as tools and technologies | |
| Timeline | Milestones in order | Horizontal on desktop, vertical on mobile. Each milestone's text uses the rich text editor |
| Featured projects | Grid of projects marked *Featured on homepage* | Order set under **Projects → Featured order** |
| All projects | Every published project, filterable by category | |
| Services | Numbered list from the **Services** collection | |
| Skills | Skills grouped by category, with filter chips | From the **Skills** collection |
| Work experience | Roles from the **Work experience** collection, newest first | |
| Cards | Short items with an optional number, title and text | The text uses the rich text editor (bold, links, lists) |
| Pull quote | A large statement or mission quote | |
| Impact counters | Numbers in a navy band | Keep hidden until the figures are verified |
| Testimonials | Quotes from people | Only quotes with *Permission to publish obtained* ticked are shown |
| Call to action | Bold panel with one button | The text uses the rich text editor; keep it to one or two sentences |
| Contact form | The enquiry form | Submissions appear under **Enquiries** |
| Location and availability | Locations, availability, email and map | Content comes from **Settings → Contact & location**. **Map shows** chooses the main base, the current location, or both side by side |
| Embed | A YouTube, Book Creator or Google Maps link | The original embed section. Any full Google Maps link works (a place, a search or *Share → Embed a map*); short *maps.app.goo.gl* links do not |
| Website embed | Another website, from its address | Approved websites only. See [Embed a website](#embed-a-website) |
| Embed code | An `<iframe>` embed code from another website | Only the iframe is used; scripts are removed |
| Link groups | Grouped lists of links, such as resources and tools | |
| Image | A single image with an optional caption | Opens full size when clicked (can be changed to a link or nothing). Width: reading, medium or page width. Shape: original or cropped to 16:9, 4:3, 1:1 or 3:4 |

In **Add a section**, section types are grouped (*Flexible layouts*, *Headers and text*, *Images and media*,
*Projects, services and experience*, *Contact and calls to action*, *Embeds*), and the search box filters them
by name or description. *Website embed* and *Embed code* are in the *Embeds* group. *Impact counters* and
*Testimonials* are marked with a flag as a reminder that their content must be verified before they are shown.
If you copied a section on another page, **Paste copied …** appears at the top of the window.

### Settings every section has

| Field | Purpose |
|---|---|
| Admin label (optional, not shown on the site) | A name to help you recognise the section in the editor |
| Flag for review / Review note | Lists the section under *Needs your review* on the dashboard |
| Appearance | Background, spacing, width, alignment, screen sizes and an anchor name. See [Change how any section looks](#appearance) |

The icons on each section's row: the eye shows or hides it, the copy icon duplicates it on the same page, the
clipboard icon copies it so it can be pasted on another page, and the bin deletes it.

## Text field rules

- Fields marked with an asterisk (*) are required.
- A counter such as *26/120* shows the recommended maximum. It turns red when you go over; shorten the text,
  because longer text may not fit the design.
- In plain multi-line fields, leave a blank line between paragraphs.
- Link fields accept a path on this site (`/contact-us`) or a full `https://` address.

## The rich text editor

Used for *Rich text* sections, project descriptions and blog articles, and for the text of *Cards*, *Timeline* milestones, *Call to action* panels and Card blocks. The toolbar provides:

- headings, **bold**, *italic* and underline
- bulleted and numbered lists, quotes, callout blocks and dividers
- **inline code** and **code blocks**, shown as text in a monospace font (never run)
- text alignment
- links – choose a page on the site or enter a URL
- images from the media library, with alternative text and left, centre, right or full-width alignment
- YouTube videos
- tables

Text that was written in *Cards*, *Timeline* or *Call to action* before they used the rich text editor opens as
ordinary paragraphs and looks the same on the site. It is saved in the new format the next time you save that
section.

::: tip
Use headings in order (a main heading, then sub-headings) rather than bold text. Headings help visitors
scan the page and help screen readers and search engines understand it.
:::

## Limitations

- There is no version history or undo after saving. Copy important text somewhere safe before large edits, or
  try changes on a duplicated page.
- Two people editing the same page at the same time can overwrite each other's changes. The last save wins.
- Images open in the image viewer only from *Image* sections, Image blocks and project pages. Images inside rich
  text do not open in the viewer.
- Website embed and Embed code only show websites approved under **Settings → Embedded websites**, and some
  websites refuse to be shown inside others. Visitors then get an "Open in a new tab" card.

---
title: Build a layout with columns and blocks
summary: Arrange headings, text, images, videos, maps and buttons in columns, change how any section looks, and reuse sections on other pages.
time: 12 min
---

Most section types have a fixed design: a *Pull quote* always looks like a pull quote. The **Layout (columns
and blocks)** section is different. You decide the arrangement, then fill it:

- **The layout** decides *where* things go: one to four columns, their widths, and how they line up.
- **Blocks** decide *what* goes in each column: a heading, text, an image, a video, a map, buttons and more.

![A Layout section holds columns; each column holds blocks](images/layout-and-blocks.svg)

## Add a Layout section

::: steps
1. Open the page in **Pages** and select **Add section** at the bottom of the Sections tab.
2. *Flexible layouts* is the first group. Select **Layout (columns and blocks)**. You can also type in the
   search box, for example *columns*.
3. The new section starts with two equal columns: a heading and a text block on the left, an image block on
   the right. Change or remove them as you need.
4. Optionally fill in **Section heading** and **Introduction**. They appear above the columns.
:::

## Choose the columns

Pick an arrangement in **Columns**. The editor then shows one *Column* box for each column.

| Columns | Use it for |
|---|---|
| One column | A single stack of blocks, such as a heading, text and buttons |
| Two equal columns | An image next to text, or two short texts side by side |
| Two columns: narrow + wide (1/3 + 2/3) | A heading or short note next to a large video or image |
| Two columns: wide + narrow (2/3 + 1/3) | The same, the other way round |
| Two columns: 40% + 60%, or 60% + 40% | A gentler difference in width |
| Three equal columns | Three cards, numbers or short points |
| Three columns: wide centre | A main item with something small on either side |
| Four equal columns | Short items such as numbers or icons with a label |

If you choose fewer columns later, the blocks in the hidden columns are kept but not shown. Choose more columns
again to bring them back.

## Add and arrange blocks

::: steps
1. In a *Column* box, select **Add block** and pick a block type.
2. The new block opens. Fill in its fields. Select its name to close it again; the closed row shows a short
   summary, such as the heading text.
3. Use the **up and down arrows** to change the order, the **copy icon** to duplicate a block, and the **bin**
   to remove it.
4. Select **Save**, then **Preview**.
:::

| Block | What it shows |
|---|---|
| Heading | A title with an optional small label above it. *Large* headings can highlight a word in gold |
| Text | Formatted text from the rich text editor: paragraphs, lists, links |
| Image | A picture from the media library. Choose its shape and what happens when it is clicked (see below) |
| Buttons | Up to three buttons in a row, in gold, navy or outline style |
| Video or embed | A YouTube video, a Book Creator book or a Google Maps link |
| Map | Your main base or current location from **Settings**, or any full Google Maps link |
| Checklist | Short points with a tick, arrow or dot |
| Code | Code shown as text to read and copy, with an optional file name and line numbers. It is never run |
| Card | A boxed item with an optional picture, a title, formatted text and a link |
| Quote | A short quotation with an optional source |
| Number | A large figure with a label, such as *10+ years*. Only use figures you can stand behind |
| Spacer or divider | Extra space, optionally with a line |

A column can hold up to 20 blocks. Blocks cannot contain another Layout section.

## Arrange the columns

| Setting | What it does |
|---|---|
| Vertical alignment | Lines the columns up at the top, centre or bottom. *Stretch* gives every column the same height, which suits cards |
| Space between columns | Small, medium or large gaps |
| Stack columns below | Below this screen width the columns sit one under another. *Tablet width* suits most layouts; *Laptop width* suits three or four columns; *Never* keeps the columns side by side even on phones |
| Reverse column order when stacked | When the columns are stacked, the last one comes first. Use it when a picture on the right should appear first on phones |
| Column style | *Plain*, each column in a *white card*, or each column *outlined* |

::: tip
After saving, open **Preview** and make the browser window narrow to see how the layout stacks on a phone.
:::

## Images: shape and click behaviour

Image blocks and *Image* sections share these options:

- **Shape** – *Original shape* never crops. *Widescreen*, *Standard*, *Square* and *Portrait* fill the frame and
  crop the edges. When the image is opened, the full picture is always shown.
- **When clicked** – *Open full size* shows the picture in an image viewer. Visitors can close it with the
  close button, the Escape key or by clicking outside the picture, and move between images with the arrow keys
  or by swiping. *Go to a link* turns the image into a link. *Nothing* leaves it as a plain picture.
- A picture is never shown larger than its own file, so a small logo stays sharp instead of being stretched.
  For large images, upload a file about 1600 pixels wide (see [Manage images and files](#media-library)).

## Change how any section looks {#appearance}

Every section, including the standard ones such as *Rich text* or *Cards*, has an **Appearance** panel under
its fields. Select **Appearance** to open it. *As designed* means no change, so existing sections keep their
look until you choose otherwise.

| Setting | Choices |
|---|---|
| Background | Soft grey, white, light gold tint, navy (light text), or an image with a navy overlay (light text) |
| Background image, Overlay strength | Only for an image background. Keep the overlay *Strong* on busy pictures so text stays readable |
| Space above, Space below | None, small, medium, large or extra large |
| Content width | Narrow (reading width), medium or wide |
| Text alignment | Left or centred |
| Show on | All screen sizes, tablets and computers only, or phones only |
| Anchor name | A name such as *pricing*, so you can link to the section with `/page#pricing`. Each anchor name can be used once per page |

Select **Reset to as designed** to remove all appearance changes from the section. The panel title shows
*customised* when a section has changes.

## Reuse a section on another page

- **Duplicate** (copy icon on the section) makes a copy on the same page.
- **Copy to paste on another page** (clipboard icon) remembers the section in this browser. Open any page,
  select **Add section**, then **Paste copied …** at the top of the window. The pasted section is added at the
  end of the page; drag it into place and select **Save**.

::: note
The copied section is kept only in the browser you copied it in. It is not shared with other people or other
devices, and copying another section replaces it. To reuse a section from any computer, save it as a
template instead (see [Reuse sections and pages with templates](#templates)).
:::

## Two examples

::: {.details summary="An image next to text, with a button"}
Columns: *Two equal columns*. Vertical alignment: *Centre*. Column 1: an **Image** block (shape *Standard
4:3*, *Open full size*). Column 2: a **Heading** block, a **Text** block and a **Buttons** block. Turn on
**Reverse column order when stacked** if the image is in column 2 but should appear first on phones.
:::

::: {.details summary="A video with a heading beside it"}
Columns: *Two columns: narrow + wide (1/3 + 2/3)*. Column 1: a **Heading** block (size *Medium*) and a
**Text** block. Column 2: a **Video or embed** block with the YouTube address and shape *Widescreen 16:9*.
Fill in **Accessible title** so screen-reader users know what the video is.
:::

## Check your understanding

::: quiz
**You want a picture on the right on computers, but first on phones. What do you change?**

- [ ] Move the image block to column 1
- [x] Turn on *Reverse column order when stacked*
- [ ] Set the image's shape to *Portrait*

*Reverse column order when stacked* only changes the order when the columns sit one under another, so the
computer layout stays as it is.
:::

::: quiz
**What does *As designed* mean in the Appearance panel?**

- [ ] The section uses the navy background
- [x] Nothing is changed: the section looks as the standard design intends
- [ ] The section is hidden on phones

Every Appearance setting starts at *As designed*, so a section only changes when you choose something else.
:::

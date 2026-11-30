---
title: Edit an existing page
summary: Change the text and images on a page, check it with Preview, and publish safely.
time: 10 min
---

Every page on the site is a stack of **sections**: a hero, a block of text, a grid of projects and so on. To
change a page, you open it and edit its sections.

## Find the page

Open **Pages** in the sidebar.

![The Pages list](images/pages-list.jpg)

::: legend
1. **New page** – creates a page (see [Create a new page](#create-a-page)).
2. **Drag handle** – drag a page up or down to reorder the list.
3. **Status** – *Published* pages are public; *Draft* pages are not.
4. **Unpublish / Publish** – changes the status straight from the list. Do not unpublish **Home** here:
   the list does not yet block it (the page editor does), and the homepage would disappear for visitors.
   If it happens, select **Publish** on the same row.
5. **Preview, edit and duplicate** – the eye opens a preview, the pencil opens the editor, and the copy icon
   makes a draft copy called *(copy)* with the address *-copy*.
6. **Delete** – deletes the page after a confirmation. The homepage has no delete button.
:::

Select the **pencil** next to the page you want.

## The page editor

![The page editor for the homepage](images/page-editor.jpg)

::: legend
1. **Back to Pages**.
2. **Status and address** – the page's status and its path on the site (`/` is the homepage). When you have
   unsaved edits, *· Unsaved changes* appears here.
3. **Preview** – opens the saved page as visitors will see it, including drafts.
4. **Unpublish** – returns a published page to draft. On a draft page this button reads **Save & publish**.
   It is greyed out on the homepage, which must stay published.
5. **Save** – saves your changes without changing the status.
6. **Sections** tab – the page content.
7. **Page settings & SEO** tab – title, address, status and search-engine details.
8. **Drag handle** – reorders sections.
9. **Review** badge – this section is flagged for checking.
10. **Section actions** – the eye shows or hides the section, the copy icon duplicates it, and the bin
    deletes it.
:::

## Edit a section

::: steps
1. Select a section's title to expand it. Its fields appear underneath.
2. Change the text. Counters such as *26/120* show how many characters you have used and the limit.
3. To change an image, select **Choose image** (or **Change** if one is already set). In *Choose from the media
   library*, pick an image, or select **Upload** to add a new file. **Remove** clears the image.
4. Select **Save** at the top of the page.
5. Select **Preview** and check the result on the page.
:::

::: note
**Preview** shows what is saved. If you have unsaved changes and select Preview, you will see
*Save your changes first, then preview.* Save, then preview again.
:::

::: {.details summary="What happens when I select Save?"}
Your changes are written to the website database immediately. If the page is **published**, visitors see the
new version within a few seconds – there is no separate "deploy" step for content. If the page is a **draft**,
nothing changes for visitors until you publish it.
:::

## Hide, reorder, duplicate or delete sections

- **Hide** a section with its **eye icon** when you want to keep it but not show it yet. Hidden sections are
  faded in the editor and labelled *Hidden*.
- **Reorder** by dragging the handle on the left of a section.
- **Duplicate** with the copy icon to start a similar section from an existing one.
- **Delete** with the bin icon. You are asked to confirm, and deleting cannot be undone, so hiding is usually
  the safer choice.

Remember to **Save** after any of these.

## Clear a Review flag

Open the section, untick **Flag for review** (and clear the **Review note** if you like), then **Save**. The item
disappears from *Needs your review* on the dashboard.

::: warning
Before clearing a flag, make sure the content is accurate. Flags mark text that was summarised from the old
website or still needs checking – for example dates, job details or figures.
:::

::: checklist
- [ ] I can open a page in the editor
- [ ] I have edited a section and saved it
- [ ] I have used Preview to check the result
- [ ] I know the difference between hiding and deleting a section
:::

::: quiz
**You edited the About page and selected Preview, but the page shows the old text. Why?**

- [ ] Preview only works for draft pages
- [x] The change has not been saved yet
- [ ] Changes take an hour to appear

Preview shows the saved version. Select **Save** first, then **Preview**.
:::

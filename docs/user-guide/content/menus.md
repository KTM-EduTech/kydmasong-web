---
title: Change the menus
summary: Add, rename, reorder and nest links in the header menu (including mega menus) and the four footer menus.
time: 8 min
---

Open **Navigation** in the sidebar. The site has five menus: **Main menu (header)** and four footer menus –
**Resources**, **Quick links**, **Tools** and **Legal links**.

![The Navigation editor](images/navigation.jpg)

::: legend
1. **Menu tabs** – choose which menu to edit. If you have unsaved changes, you are asked before switching.
2. **Dropdown item** – an indented item appears in a dropdown under the item above it.
3. **Indent / Outdent** – moves an item into the dropdown above, or back out of it.
4. **Save menu** – saves this menu. It is greyed out until you change something.
5. **Edit item** – the settings for the selected item.
:::

## Add a link

::: steps
1. Choose the menu tab.
2. Select **Add item** under the list. A *New link* item is added at the end and selected.
3. In the **Edit item** panel, set the **Label** (the text people see).
4. Under **Links to**, choose **A page on this site** and pick the **Page**, or choose
   **A URL (external site or path)** and enter it – for example `/contact-us` or
   `https://github.com/KTM-EduTech`.
5. Drag the item into position. Use **Indent into dropdown** to place it under the item above.
6. Select **Save menu**. You will see *Menu saved. The website is updated.*
:::

## Make a mega menu

A mega menu is a wide panel with several columns of links. In the **Main menu (header)** you can nest
items three levels deep:

| Level | What it becomes on the site |
|---|---|
| 1 – top-level item | The menu button in the bar, e.g. *Projects* |
| 2 – indented once | A dropdown link, **or** a column heading if it has its own links under it |
| 3 – indented twice | A link inside that column |

::: steps
1. Under a top-level item, add the column heading (for example *EdTech tools*) and **Indent** it once.
2. Add the links for that column below it and **Indent** each of them twice (select **Indent** again).
3. As soon as one column has links, the top-level item shows a gold **Mega menu** badge and the heading
   a **Column** badge.
4. To show a heading as plain text instead of a link, choose **A URL** and enter `#`.
5. Select **Save menu**.
:::

Level-2 items without links under them are shown together as the first column. Moving an item in or out
also moves the items nested under it. A top-level item whose dropdown has no third level keeps the
original simple dropdown. On phones, mega menus open as accordions, one column at a time.

::: note
If a column heading links to an unpublished page, the whole column is hidden. Use `#` for headings that
are only labels.
:::

## Item options

| Option | Effect |
|---|---|
| Enabled | Untick to keep the item but not show it |
| Open in a new tab | Useful for external sites |
| Show as gold button | Header menu only, top-level items only: shows the item as the gold button |

::: note
If a menu item links to a page that is unpublished, the link hides itself automatically. When you publish the
page again, the link reappears.
:::

## Remove a link

Select the red bin icon on the item, then **Save menu**. To hide a link temporarily, untick **Enabled** instead.

::: checklist
- [ ] Added a link to a page
- [ ] Moved an item into a dropdown and back out
- [ ] Built a mega menu column with two links
- [ ] Saved the menu and checked it on the site
:::

::: quiz
**You want a menu link to disappear for a few weeks and come back later. What is the best option?**

- [ ] Delete it and add it again later
- [x] Untick Enabled and save the menu
- [ ] Rename it to something else

Disabled items are kept but not shown, so you can switch them back on at any time.
:::

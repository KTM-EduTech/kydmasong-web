---
title: Change the menus
summary: Add, rename, reorder and nest links in the header menu (including three-level mega menus) and the four footer menus.
time: 12 min
---

Open **Navigation** in the sidebar. The site has five menus: **Main menu (header)** and four footer menus –
**Resources**, **Quick links**, **Tools** and **Legal links**.

![The Navigation editor, showing a sample menu](images/navigation.jpg)

::: legend
1. **Menu tabs** – choose which menu to edit. If you have unsaved changes, you are asked before switching.
2. **Drag handle** – drag it to reorder, or use the keyboard (see [Reorder items](#reorder-items)).
3. **Mega menu** label (gold) – this item opens a mega menu on the site.
4. **Column** label – this item is the heading of a mega menu column.
5. **Outdent** and **Indent** – move the item one level out or one level in.
6. **Gold button** label – this item is shown as the gold button in the header.
7. **Edit item** – the settings for the selected item.
8. **Save menu** – saves this menu. It is greyed out until you change something.
:::

## Add a link

::: steps
1. Choose the menu tab.
2. Select **Add item** under the list. A *New link* item is added at the end and selected.
3. In the **Edit item** panel, set the **Label** (the text people see).
4. Under **Links to**, choose **A page on this site** and pick the **Page**, or choose
   **A URL (external site or path)** and enter it – for example `/contact-us` or
   `https://github.com/KTM-EduTech`.
5. Move the item into position. In the main menu, use **Indent into dropdown** to place it under the item above.
6. Select **Save menu** and wait for *Menu saved. The website is updated.*
:::

Saving can take up to 15 seconds, because the website is refreshed as well. The button shows *Saving…*, and then
the time of the save appears next to it.

## Reorder items {#reorder-items}

**With a mouse or touch:** drag the handle (the six dots) at the left of the item.

**With the keyboard:**

::: steps
1. Press **Tab** until the item's drag handle is focused.
2. Press **Space** to pick the item up.
3. Press **Arrow Up** or **Arrow Down**. Each press moves it exactly one place.
4. Press **Space** to drop it, or **Escape** to cancel and put it back.
:::

The keyboard changes the order only. To change an item's level, use its **Indent** and **Outdent** buttons.

::: warning
Reordering moves **one row**, not the items nested under it. If you move a top-level item or a column heading, its
links stay where they were and may end up under a different item. Check the indentation, and move the nested items
too, before you save. **Indent** and **Outdent** do carry the nested items along.
:::

## Make a mega menu {#make-a-mega-menu}

A mega menu is a panel with columns of links. In the **Main menu (header)** you can nest items three levels deep.
Footer menus have one level only.

| Level | What it becomes on the site |
|---|---|
| 1 – top-level item | The menu button in the bar, e.g. *Projects* |
| 2 – indented once | A dropdown link, **or** a column heading if it has its own links under it |
| 3 – indented twice | A link inside that column |

For example, this menu gives *Projects* three columns:

```text
Projects                      level 1   Mega menu
    All projects              level 2   plain link, shown in the first column
    EdTech tools              level 2   Column (URL is #, so plain text)
        RespoTester           level 3
        Card Generator        level 3
    School systems            level 2   Column (has its own page, so a link)
        House Point System    level 3
```

::: steps
1. Under a top-level item, add the column heading (for example *EdTech tools*) and select **Indent** once.
2. Add the links for that column below it. Select **Indent** twice on each one.
3. As soon as one column has a link, the top-level item shows the gold **Mega menu** label and the heading
   shows **Column**.
4. Choose what the heading does: enter `#` as its URL for plain text, or link it to a page.
5. Select **Save menu**, then check the menu on the site.
:::

A top-level item becomes a mega menu only when it has a third level. Without one, it keeps the simple dropdown.

### Column headings: text or link {#column-headings}

- **Plain text** – under **Links to**, choose **A URL (external site or path)** and enter `#`. Use this when the
  heading is only a label.
- **Link** – choose a page or enter a real address. The heading then shows a small arrow and can be selected.

Level-2 items with no links under them are gathered into one column without a heading. It is always the first
column, wherever those items sit in the list.

::: note
If a column heading links to an unpublished page, or is not **Enabled**, the whole column is hidden, including its
links. Use `#` for headings that are only labels.
:::

### The "View all" overview link {#overview-link}

Once an item opens a mega menu, selecting it opens the panel instead of going to its page. So that the page can still
be reached, the panel starts with a **View all…** link, for example *View all Projects*.

- It appears when the top-level item links to a page or a real address.
- To remove it, set the top-level item's URL to `#`.
- Simple dropdowns do not have this link. Add the page as the first item in the dropdown if you need it.

## The gold button {#gold-button}

Select a top-level item in the main menu and turn on **Show as gold button**. The item gets a **Gold button** label in
the editor and appears as a gold button at the right of the header. On phones, find it in the mobile menu.

Keep it for one important action, such as *Contact*. Do not nest items under a gold button: they are not shown on
desktop.

## How the menus behave on the site

### On a computer

![A mega menu with three columns spans the header](images/mega-menu-wide.jpg)

![A mega menu with two columns opens as a narrower panel under its menu button](images/mega-menu-compact.jpg)

| Columns | Panel |
|---|---|
| 1–2 | A narrower panel, sized to its content, that opens under the menu button |
| 3–4 | A panel across the width of the header |
| 5 or more | The same wide panel, with the extra columns on a second row |

The column without a heading counts as a column. Hovering over a menu button opens its menu. Clicking the button
keeps it open until you click it again, click elsewhere or press **Escape**.

The section you are in has a short gold underline in the bar, and the current page is bold in the open panel.

### With the keyboard {#menu-keyboard}

| Key | What it does |
|---|---|
| **Enter** or **Space** | On a menu button: opens or closes the menu |
| **Arrow Down** | On a menu button: opens the menu at the first link. In the panel: moves to the next link |
| **Arrow Up** | On a menu button: opens the menu at the last link. In the panel: moves to the previous link |
| **Home**, **End** | In the panel: jumps to the first or last link |
| **Escape** | Closes the menu and returns to its button |
| **Tab** | Moves through the links. Tabbing out of the menu closes it |

The arrow keys go through every link in the panel, column by column, and start again at the end.

### On phones and small screens

![The mobile menu: closed groups on the left, and the current page highlighted on the right](images/mobile-menu.jpg)

On windows narrower than 1024 px, the bar is replaced by a menu button. Each menu is a group that opens and closes, and
each mega menu column is a group inside it. When a column heading has its own page, that page is the first link in the
group.

The current page is highlighted in **bold with a gold bar** at its left. The groups that contain it are bold too, so
visitors can see where they are before opening anything.

## Item options

| Option | Effect |
|---|---|
| Enabled | Turn off to keep the item but not show it. Items nested under it are hidden as well |
| Open in a new tab | Useful for external sites |
| Show as gold button | Main menu, top-level items only: see [The gold button](#gold-button) |

::: note
If a menu item links to a page that is unpublished, the link hides itself automatically. When you publish the
page again, the link reappears.
:::

To change the colours, height or position of the bar, see [Navbar style](#navbar-style).

## Remove a link

Select the red bin icon on the item, then **Save menu**. Items nested under it are removed too. To hide a link
temporarily, turn off **Enabled** instead.

::: checklist
- [ ] Added a link to a page
- [ ] Moved an item into a dropdown and back out
- [ ] Built a mega menu column with two links
- [ ] Reordered an item with the keyboard
- [ ] Saved the menu and checked it on a computer and a phone
:::

::: quiz
**You want a menu link to disappear for a few weeks and come back later. What is the best option?**

- [ ] Delete it and add it again later
- [x] Turn off Enabled and save the menu
- [ ] Rename it to something else

Disabled items are kept but not shown, so you can switch them back on at any time.
:::

::: quiz
**You want "EdTech tools" to be a plain column heading, not a link. What do you do?**

- [ ] Leave its label empty
- [ ] Turn off Enabled
- [x] Set its URL to #

A heading with the URL # is shown as text. Turning off Enabled would hide the whole column.
:::

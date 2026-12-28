# Navbar and mega menu: where to edit what

Branch `feature/mega-menu`. No database migration: menu items use the existing `nav_items` table and
style overrides live inside the existing `site_settings.data` JSON (key `navbar`).

## 1. Edit mega menu items (no code)

*Admin → Navigation → Main menu (header).* The header menu now nests three levels:

```
Projects                      ← level 1: button in the bar           (gold "Mega menu" badge)
  All projects                ← level 2 without children: first, unlabelled column
  EdTech tools  (URL "#")     ← level 2 with children: column heading ("Column" badge)
    RespoTester               ← level 3: link in that column
    Card Generator
  School systems (/projects)  ← heading with a real link: shown as a link with an arrow
    House Point System
```

- **Indent** once = dropdown link / column heading; **Indent** again = link inside the column.
  **Outdent** moves an item (and everything under it) one level out. Drag to reorder.
- A top-level item becomes a mega menu only when one of its level-2 items has level-3 items.
  Otherwise it keeps the original simple dropdown, so existing menus look exactly as before.
- Heading as plain text: set its URL to `#`.
- **"View all …" link:** when the top-level item of a mega menu has a real destination (a page or a URL
  other than `#`), its panel starts with a "View all *Label*" link to that page (desktop and mobile), so
  the page stays reachable after the item turns into a menu button. Set the item's URL to `#` to hide it.
- Columns per row: up to 4 (`--mega-max-columns` in `globals.css`), then they wrap.
- Footer menus stay flat (one level).

## 2. Change the navbar look

**Without code:** *Admin → Settings → Navbar style.* Every value is optional; "Default" keeps the design
system. Covers position (sticky / fixed / static), transparent-at-top, height, font size and weight, link
padding, spacing, background opacity, glass blur, and separate light/dark colours for the bar, links,
hover, accent, borders and the dropdown/mega panels.

Colour rules:

- **Link text** is enough on a custom bar: hover, the current-page link and the bar icons (theme toggle,
  mobile menu / close icons, site name) follow it unless they have their own colour. The icons use the
  *Current page link* colour when that is set (`--nav-tool`).
- **The mobile menu uses the bar colours** (bar background, link text, hover, current page, borders,
  accent). The *Panel* colours apply to the desktop dropdown and mega menu panels only.
- A **contrast warning** (WCAG AA, 4.5:1) lists low-contrast pairs for either mode. It never blocks saving.
  The bar is slightly see-through, so the real result also depends on the page behind it.

**In code (the defaults):** `src/app/globals.css`, block *NAVBAR & MEGA MENU TOKENS*:

| Token | Default | Controls |
|---|---|---|
| `--nav-height` | `5rem` | Bar height |
| `--nav-link-px`, `--nav-gap` | `1rem`, `0.25rem` | Link padding and spacing |
| `--nav-font-size`, `--nav-font-weight` | `15px`, `500` | Link typography (Poppins) |
| `--nav-bg`, `--nav-bg-opacity`, `--nav-blur` | `var(--bg)`, `85%`, `24px` | Glass background |
| `--nav-border` | `var(--line)` | Bar and panel borders |
| `--nav-text`, `--nav-text-hover`, `--nav-text-active` | muted / ink / ink | Bar link colours |
| `--nav-hover-bg`, `--nav-accent` | `var(--bg-alt)`, `var(--gold)` | Hover pill, active underline, column rule |
| `--nav-tool` | `var(--nav-text-active)` | Theme toggle, menu / close icons, site name |
| `--mega-bg`, `--mega-text`, `--mega-text-hover`, `--mega-heading` | surface / muted / ink / ink | Dropdown and mega panels |
| `--mega-radius`, `--mega-shadow`, `--mega-max-columns` | `1.25rem`, soft shadow, `4` | Panel shape and columns |

Most defaults point at the theme tokens (`--bg`, `--ink`, `--muted`, `--line`…), so they follow light/dark
mode automatically. The CMS overrides win over these defaults.

## 3. Files

| File | Role |
|---|---|
| `src/components/site/Header.tsx` | Renders bar, simple dropdowns, mega menus, mobile accordions; keyboard handling |
| `src/app/globals.css` | Tokens (top) and `.site-header`, `.nav-*`, `.mega-*` rules (bottom) |
| `src/lib/navbar.ts` | Navbar settings schema, validation and CSS-variable output |
| `src/lib/settings.ts` | Adds `navbar` to the site settings |
| `src/app/(site)/layout.tsx` | Injects the override CSS and passes position/transparency to the header |
| `src/app/admin/(panel)/settings/NavbarStyleCard.tsx` | The *Navbar style* settings card |
| `src/app/admin/(panel)/navigation/NavEditor.tsx` | Three-level header menu editor |
| `src/app/admin/actions/site.ts` | `saveMenu`: validates nesting depth, inserts level by level |

To add a new editable style: add a field to `navbarSchema` and `navbarCss()` in `src/lib/navbar.ts`, give
its CSS variable a default in `globals.css`, and add a control in `NavbarStyleCard.tsx`.

## 4. Accessibility behaviour

Disclosure pattern: each menu trigger is a `<button>` with `aria-expanded` and `aria-controls`.
Enter/Space toggles, ArrowDown opens and focuses the first link, Escape closes and returns focus to the
trigger (or to the menu button on mobile), tabbing out closes the menu. Hover opens menus for mouse users
only (touch uses taps). Current-page links get `aria-current="page"` and the active styling on desktop and in the mobile menu
(the accordion that contains the current page is marked as well). Animations stop under
`prefers-reduced-motion`.

## 5. Known limitations

- **Keyboard reordering in the editors** (Space, Arrow Up / Down, Space) now moves exactly one place per
  arrow press (`src/components/admin/Sortable.tsx`). Indenting and outdenting still use the buttons.
- **Saving the menu takes several seconds** (database write plus a website refresh). The editor shows
  "Saving…" and then "Saved at HH:MM" next to the button.

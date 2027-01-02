# KTM EduTech CMS user guide – sources and build

This folder holds the **Getting Started Guide and User Documentation** for the kydmasong.net content
manager. One set of Markdown sources produces three editions:

| Edition | Where it appears | Built file |
| --- | --- | --- |
| Interactive web guide | `/admin/help` (*Help & guides* in the admin sidebar, administrators only) | `src/generated/user-guide.json` |
| PDF (print) | *Download PDF* on the guide home page | `dist/ktm-edutech-cms-user-guide.pdf` |
| EPUB 3 (e-readers) | *Download EPUB* on the guide home page | `dist/ktm-edutech-cms-user-guide.epub` |

The built files are committed. Netlify never runs the guide build; it only serves what is in the repository.

## Folder layout

```text
docs/user-guide/
  guide.json               parts, chapter order, title, version
  content/<chapter>.md     one file per chapter (the file name is the chapter id and URL)
  images/raw/<name>.jpg    original screenshots (1366 px wide): the live admin, or a local copy with sample data
  images/annotations.json  per screenshot: crop, privacy masks and numbered markers
  images/*.svg             diagrams (copied as they are)
  assets/print.css         PDF and cover styles     assets/epub.css   EPUB styles
  assets/fonts/            Poppins and Anton (SIL Open Font Licence, licences included)
  assets/logo-on-navy.png  official logo (ktm-logo gs.png) on navy, for the cover
  dist/                    generated: annotated images, PDF, EPUB, cover.png
scripts/user-guide/
  annotate.py              screenshots → dist/images (masks + gold numbered markers)
  build.mjs                Markdown → web JSON, PDF and EPUB
```

The web pages live in `src/app/admin/(panel)/help/` and `src/components/admin/help/`. Images and
downloads are served to signed-in administrators by `src/app/admin/help-files/[...path]/route.ts`.

## Requirements (maintainer's computer only)

- Node.js 22 (already used by the project)
- [Pandoc](https://pandoc.org/installing.html) 3.x
- Google Chrome or Chromium (set `CHROME=/path/to/chrome` if it is not found automatically)
- `pdftotext` from poppler-utils, for page numbers on the PDF contents page (optional – without it the
  contents page has no numbers and the build prints a warning)
- Python 3 with Pillow (`pip install pillow`), only when screenshots change

No npm packages are added for the guide.

## Rebuild after editing

```bash
python3 scripts/user-guide/annotate.py   # only if screenshots or annotations.json changed
node scripts/user-guide/build.mjs        # web guide + PDF + EPUB
node scripts/user-guide/build.mjs --web-only   # quicker: web guide only
```

Then run the normal checks (`npx tsc --noEmit`, `npx eslint src`, `npm run build`) and commit the
sources **and** the regenerated files together. The build stops with a clear message on a broken
internal link, a missing image, or a knowledge check without exactly one correct answer.

## Writing a chapter

Each chapter starts with frontmatter:

```markdown
---
title: Change the menus
summary: One sentence shown under the title, on cards and in search results.
time: 8 min          # or "Reference" for look-up chapters
---
```

Write in British English, in the second person, naming buttons exactly as they appear in the admin
(in **bold**). Only document what exists: check the code and the live admin before writing, and put
anything planned in a `planned` block.

### Building blocks

```markdown
::: tip            (also: note, warning, important, planned)
Text of the callout.
:::

::: steps
1. Numbered instruction.
2. Next instruction.
:::

![Caption shown under the screenshot](images/media.jpg)

::: legend
1. Explains gold marker 1 on the screenshot above.
2. Explains marker 2.
:::

::: {.details summary="A question that expands"}
The answer, hidden until opened.
:::

::: checklist
- [ ] Something the reader can tick (remembered in their browser)
:::

::: quiz
**The question?**

- [ ] A wrong answer
- [x] The one correct answer
- [ ] Another wrong answer

One or two sentences explaining the answer.
:::
```

Blocks cannot be nested inside each other. Tables, code blocks and ordinary Markdown work as usual.

### Links

- To another chapter: `[Change the menus](#menus)` (the chapter id).
- To a heading: `[section types](#section-types)` – give the heading an explicit id with
  `## Section types {#section-types}` so the link survives wording changes.

The build turns these into the right links for each edition.

## Adding a chapter for a new feature

1. Create `content/<new-id>.md` with frontmatter.
2. Add `<new-id>` to the right part in `guide.json` (the order there is the reading order).
3. If the feature changes something already described, update those chapters too, and
   remove it from *Current limitations and planned work* (`content/limitations.md`) if it was listed.
4. Add screenshots if useful (below), then rebuild.
5. Increase `version` in `guide.json` and update `appliesTo` to the release it describes.

## Screenshots

1. Sign in to the admin at a window width of about 1366 px and open the screen.
2. Make sure no visitor's personal details (enquiries, emails) are visible.
3. Save the screenshot as `images/raw/<name>.jpg`.
4. In `images/annotations.json`, add an entry: `masks` hide personal details such as the signed-in email
   (they are replaced with *you@example.com*), `markers` place numbered gold circles at `[x, y, number]`
   in raw-image pixels, and `crop` trims the image.
5. Run `annotate.py`, check `dist/images/<name>.jpg`, and refer to it in the chapter as
   `images/<name>.jpg` followed by a `legend` block.

## Checking the editions

- **Web:** open `/admin/help` on the Deploy Preview, try search (`/` focuses it), a checklist, a knowledge
  check, *Mark as complete*, and a phone-width window.
- **PDF:** open it and check the cover, contents page numbers, running headers, page numbers and a few links.
- **EPUB:** validate with the official W3C checker:
  `java -jar epubcheck.jar dist/ktm-edutech-cms-user-guide.epub`
  ([EPUBCheck releases](https://github.com/w3c/epubcheck/releases)), and open it in an e-reader app.

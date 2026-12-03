---
title: Embed a website or embed code
summary: Show a Google Site, a published Google Doc, a video or a learning tool on a page, safely, with a fallback link.
time: 10 min
---

Two section types show content from another website inside your page:

| Section | Use it when you have… |
|---|---|
| **Website embed** | a web address, for example `https://sites.google.com/view/your-site` |
| **Embed code** | an `<iframe …>` code from a website's *Share* or *Embed* option |

Both are listed under **Embeds** in **Add a section**. The older **Embed** section (YouTube, Book Creator and
Google Maps links) still works as before.

::: important
Only websites on the approved list in **Settings → Embedded websites** can be shown. Anything else appears as an
**Open in a new tab** card instead. See [Approve a website](#approve-a-website).
:::

## Add a Website embed

::: steps
1. Open the page in the editor and select **Add section**. Under **Embeds**, choose **Website embed**.
2. Paste the full address into **Website address**.
3. Select **Check embedding**. The result appears under the address (see the table below).
4. Look at the **Preview**. Use **Desktop**, **Tablet** and **Mobile** to see each screen size.
5. Fill in the **Accessible title** – a short description for screen-reader users.
6. Adjust the size and frame settings if needed, then **Save** and **Preview** the page.
:::

### What the check means

| Result | What visitors see |
|---|---|
| *Can be embedded* | The website inside the page, with an optional "Open in a new tab" link |
| *Blocked by the website* | An **Open in a new tab** card. The website forbids being shown inside other sites; this cannot be changed from here |
| *Needs a sign-in* | An **Open in a new tab** card. The content is private or needs a Google sign-in |
| *Not available* | An **Open in a new tab** card. The page was not found or the address cannot be used |
| *Could not check* | The frame, plus the link. The website did not answer; try again later |
| *Not checked yet* | The frame, plus the link |

::: tip
A blank or grey frame in the preview usually means the website refused to be shown. Select **Check embedding**
to confirm – visitors will then see the friendly card instead of an empty box.
:::

## Embedding a Google Site

::: steps
1. In Google Sites, select **Publish** and make sure the site can be seen by **anyone on the web**. Private or
   domain-only sites cannot be embedded.
2. Copy the published address (it starts with `https://sites.google.com/view/…`) – not the editing address.
3. Paste it into a Website embed section and select **Check embedding**.
:::

::: note
Whether a Google Site can be shown inside another website depends on Google, not on this site. If the check says
*Blocked by the website*, visitors get a clear **Open in a new tab** button instead – nothing is broken. Published
Google Docs, Slides and Forms usually offer an **Embed** option (*File → Share → Publish to web → Embed*); paste
that code into an **Embed code** section.
:::

## Add an Embed code

::: steps
1. Copy the embed code from the other website. It should start with `<iframe`.
2. Add an **Embed code** section and paste the code into **Embed code**.
3. Select **Read embed code**. The section shows which website it embeds and its size.
4. Select **Check embedding**, look at the **Preview**, then **Save**.
:::

Only the `<iframe>` is used. If the code also contains scripts or other markup, they are removed and never run,
and you see a note saying so. Requests for the camera, microphone or location are removed too.

## Size and frame settings

| Setting | Options |
|---|---|
| Height | **Keep a shape** (16:9, 4:3, 1:1, 3:4, 9:16, or *same shape as the embed code*) or **Set heights per screen size** (desktop, tablet, mobile) |
| Minimum height | Optional, stops a short frame on small screens |
| Width | Page width, Reading width or Full width of the screen. Frames never cause sideways scrolling |
| Show a border / Corners | Frame style |
| Scrolling inside the frame | Allow or prevent scrolling within the embedded page |
| Permissions | **Standard**: the embedded site can run, submit its own forms and open links in a new tab. **Strict**: it can only run. Neither can leave your page or reach your admin |
| Show an "Open in a new tab" link | Recommended – it helps visitors on small screens |

## Approve a website {#approve-a-website}

::: steps
1. Open **Settings** and find **Embedded websites**.
2. Type the website's host name, for example `ictclickdigitalmedia.net`, or paste a full address – only the host
   name is kept. Press **Enter** or select **Add**.
3. Select **Save** at the top of Settings.
:::

Host names must match exactly: approving `example.org` does not approve `www.example.org`. Wildcards (`*`), IP
addresses and local names are not accepted. **Add the recommended Google, YouTube and Book Creator hosts** restores
the default list.

::: warning
Only approve websites you trust. An approved website can show anything inside its frame, although it cannot
reach your admin, your sign-in or the rest of your page.
:::

::: checklist
- [ ] The website is on the approved list
- [ ] **Check embedding** says *Can be embedded* (or you are happy with the fallback card)
- [ ] The accessible title is filled in
- [ ] Previewed at desktop, tablet and mobile sizes
:::

::: quiz
**You embed a Google Site and the check says "Blocked by the website". What will visitors see?**

- [ ] An empty grey box
- [ ] An error message
- [x] A card with an "Open in a new tab" button

Blocked websites are never shown as an empty frame. Visitors get a clear button to open the site instead.
:::

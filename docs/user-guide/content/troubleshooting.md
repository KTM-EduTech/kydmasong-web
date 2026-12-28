---
title: Troubleshooting
summary: What common messages mean and how to fix the most likely problems.
time: Reference
---

## Signing in

| Problem | What to do |
|---|---|
| *Incorrect email or password.* | Check the email address and Caps Lock. If you have forgotten the password, ask the other administrator to help you regain access. Never send a password by email or chat |
| *That code did not work. Try the latest code from your app.* | Wait for a new code and type it straight away. Check that your phone's clock is set automatically |
| You sign in but return to the sign-in page | The account may not be an administrator, or the two-factor step was not finished. Sign in again and complete the code step |
| Lost the phone with your authenticator | Sign in with the backup administrator account and set up two-factor again on your new phone |

## Saving and previewing

| Problem | What to do |
|---|---|
| *Save your changes first, then preview.* | Select **Save**, then **Preview** |
| The browser warns you when leaving a page | You have unsaved changes. Stay on the page and save |
| A change is saved but not on the live site | Check the page is **Published**, the section is not **Hidden**, and the menu link is **Enabled**. Then refresh the public page |
| *Unsaved changes* will not go away | Select **Save** and wait for the confirmation. If an error appears, read it – usually a required field is empty |
| *The homepage slug cannot be changed.* | The homepage must keep the address `home` |
| *The homepage cannot be deleted.* | Expected. Edit its sections instead |
| *Use lowercase letters, numbers and hyphens* | The URL slug contains spaces, capitals or symbols |

## Images and files

| Problem | What to do |
|---|---|
| *… files must be 10 MB or smaller* / *File is larger than 10 MB.* | Resize or compress the file and upload it again |
| *File type not allowed* | Use JPEG, PNG, WebP, GIF, AVIF, SVG or PDF |
| An image shows **· No alt** | Select it and add alternative text |
| An image shows **External link** | It is stored on another host. Use **Copy into library** to keep your own copy |
| *This item is already stored in the library.* | Nothing to do – it has already been copied |
| *Could not download the file.* | The other host refused or the address is wrong. Download it yourself and upload it |
| An image disappeared from a page | It may have been deleted from the media library. Choose another image in that section |

## Menus and redirects

| Problem | What to do |
|---|---|
| A menu link is missing on the site | Is the item **Enabled**? Is the linked page **Published**? Did you select **Save menu**? |
| A whole mega menu column is missing | Its heading links to an unpublished page or is not **Enabled**. Publish the page, or set the heading's URL to `#` |
| An item opens a simple dropdown, not a mega menu | It has no third level. **Indent** at least one link twice, so that it sits under a column heading |
| Links ended up under the wrong item after reordering | Moving a row does not move the items nested under it. Move them too, or leave the page without saving to start again |
| *… URLs must start with https://, / or mailto:* | Correct the item's URL. `#` is also accepted, for headings that are only labels |
| Menu links are hard to read at the top of the page | The bar is see-through there. Turn off **Transparent at the top of the page** under [Navbar style](#navbar-style), or change the link colour |
| A redirect does nothing | Redirects only work for addresses that do not match an existing page. Check the old address is not still used by a page |
| *Source must start with / and contain no spaces* | Write the old address as a path, such as `/old-page` |
| *Destination must start with / or https://* | Use a path or a full web address |
| *A redirect cannot point to itself.* | The *From* and *To* addresses are the same |

## Embeds

| Problem | What to do |
|---|---|
| *This website is not on the approved list…* | Add its host name under **Settings → Embedded websites**, save, then return to the section |
| The preview frame is blank or grey | The website probably refuses to be shown in other sites. Select **Check embedding**; if it is blocked, visitors see an "Open in a new tab" card |
| *Needs a sign-in* | The content is private. Publish it to everyone on the web (for Google Sites: **Publish**, visible to anyone), then check again |
| *No `<iframe>` was found* | Paste the embed code that starts with `<iframe`, or use a Website embed section with the plain address |
| *…more than one `<iframe>`* | Add one Embed code section per iframe |
| *Could not check: …took too long* | Try again later. The frame is still shown, with the link |

## Enquiries and email

| Problem | What to do |
|---|---|
| No notification email arrived | Check **Enquiries** first – messages are saved before the email is sent. Then check the spam folder of contact@kydmasong.net |
| A visitor says the form will not send | Ask them to reload the page, tick *I'm not a robot* and send again within two minutes. If it still fails, they can email the address shown under the form |
| *Too many messages…* | Wait ten minutes, then try again |

## Account & security

| Message | Meaning |
|---|---|
| *Use at least 12 characters.* | Choose a longer password |
| *The passwords do not match.* | Type the same new password in both boxes |
| *Could not check your two-factor status. Try again.* | A temporary connection problem. Select the retry button or reload |

## Still stuck?

::: steps
1. Note what you were doing, the exact message, and the time.
2. Do not repeat an action that might delete something.
3. Take a screenshot without personal details on screen.
4. Ask the site's developer for help. Never share passwords or authenticator codes.
:::

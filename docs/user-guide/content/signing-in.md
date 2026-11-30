---
title: Signing in and securing your account
summary: Open the content manager, sign in with two-factor authentication, and set a strong password.
time: 8 min
---

## Open the sign-in page

Go to **https://www.kydmasong.net/admin**. If you are not signed in, you are taken to the sign-in page
automatically. Bookmark it – there is deliberately no link to it from the public site.

::: steps
1. Enter the **email** and **password** for your administrator account and select **Sign in**.
2. If two-factor sign-in is turned on, a second screen asks for a **six-digit code**. Open your authenticator
   app and type the current code for *KTM EduTech* (or the name you gave it).
3. You arrive on the **Dashboard**.
:::

::: warning
Never share your password or your authenticator codes with anyone – including support staff, developers or AI
assistants. Nobody legitimate needs them to help you.
:::

### If sign-in fails

| Message | What it means |
|---|---|
| *Incorrect email or password.* | The email and password do not match an account. Check for typing errors and Caps Lock. |
| *That code did not work. Try the latest code from your app.* | The six-digit code was wrong or had expired. Codes change every 30 seconds; wait for a fresh one. |

If you are signed in but sent back to the sign-in page, your account may not have the administrator role, or the
two-factor step was not completed. See [Troubleshooting](#troubleshooting).

## Set a strong password

Open **Account & security** in the sidebar.

![The Account & security page](images/account.jpg)

::: legend
1. **Change password** – type a new password twice and select **Change password**. It must be at least
   12 characters long.
2. **Two-factor sign-in** – shows whether two-factor authentication is enabled for your account.
3. **Remove** – turns two-factor off for that authenticator, after a confirmation. Your account is then
   protected by your password only, so do this only when you are about to set up a new authenticator.
:::

::: tip
A passphrase of four or five unrelated words is long, strong and easy to remember. A password manager can
generate and store one for you.
:::

## Turn on two-factor sign-in

Two-factor sign-in means a stolen password alone cannot open your account. It is strongly recommended for every
administrator.

::: steps
1. In **Account & security**, under **Two-factor sign-in (recommended)**, select **Set up two-factor**.
2. Scan the QR code with your authenticator app. If you cannot scan it, type the key shown beneath it into the
   app instead.
3. Type the six-digit code the app shows into **6-digit code** and select **Verify and turn on**.
4. The card now reads **Two-factor authentication enabled**. From your next sign-in, you will be asked for a
   code.
:::

::: important
If you lose the phone that holds your authenticator app, you cannot complete sign-in on your own. Keep a second
administrator account (the site has a backup administrator) so that one account can always reach the content
manager.
:::

## Signing out

Select **Sign out** at the top right of any admin page. Always sign out on shared or school computers.

::: checklist
- [ ] I can open /admin and sign in
- [ ] My password is at least 12 characters and not used anywhere else
- [ ] Two-factor sign-in shows as enabled
- [ ] I know how to sign out
:::

::: quiz
**You type the correct password, but the six-digit code is rejected. What is the most likely cause?**

- [ ] Your account has been deleted
- [x] The code expired before you submitted it
- [ ] Your password needs to be changed

Authenticator codes change every 30 seconds. Wait for a fresh code and type it promptly.
:::

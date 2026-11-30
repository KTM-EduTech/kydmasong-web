---
title: How the contact form works
summary: What visitors fill in, how spam is blocked, where messages go, and the messages visitors may see.
time: Reference
---

Add the form to any page with a **Contact form** section. Every submission is checked, saved under
**Enquiries**, and then emailed to you.

## What visitors fill in

| Field | Rules |
|---|---|
| Full name | Required, 2–120 characters |
| Email address | Required, must be a valid address |
| Enquiry type | Required. The options come from **Settings → Contact & location → Contact form enquiry types** |
| Subject | Optional, up to 200 characters |
| Message | Required, 10–5000 characters |
| Privacy consent | Required tick box, linked to the Privacy Policy URL in Settings |
| I'm not a robot | Google reCAPTCHA checkbox. Required |

## What happens when someone sends it

```{.text}
Visitor sends the form
  → limits checked (too many messages?)
  → fields checked
  → Google reCAPTCHA checked on the server
  → message saved under Enquiries
  → notification emailed to contact@kydmasong.net (Reply-To: the visitor)
  → visitor sees "Thank you. Your message has been sent…"
```

The email is sent only **after** the message is safely saved, so a delivery problem never loses an enquiry –
check **Enquiries** if an email seems to be missing.

## Spam protection

- **Google reCAPTCHA v2** – visitors tick *I'm not a robot*. The answer is verified by Google on the server
  and must come from this website's own domain.
- **Hidden trap field** – a field people cannot see. Automated bots that fill it in are quietly ignored.
- **Rate limits** – more than 5 messages from the same connection within 10 minutes, or more than 3 from the
  same email address within 10 minutes, are refused.

## Messages visitors may see

| Message | Cause |
|---|---|
| *Thank you. Your message has been sent, and I will reply as soon as I can.* | Success |
| *Please check the highlighted fields.* | A field is missing or invalid; the reason appears under the field |
| *Please tick "I'm not a robot" before sending.* | The checkbox was not ticked |
| *The spam check expired. Please tick "I'm not a robot" again.* | The tick is valid for about two minutes |
| *The spam check failed…* / *…is unavailable right now…* | Google could not confirm the check |
| *Too many messages. Please try again in a few minutes.* | Rate limit reached |
| *This page has been updated since you opened it. Please reload the page…* | The page was open from before a website update. The visitor's text is kept so they can copy it |
| *Your message could not be sent. Please wait a few minutes or email directly.* | The message could not be saved (for example the per-email limit) |

When there is a problem, the form also offers your **Public email** from Settings as a fallback.

## Limitations

- The connection-based limit is counted separately on each server instance, so it is a burst guard rather
  than an exact count. The per-email limit is enforced by the database.
- The reCAPTCHA keys, email service and allowed domains are configured in Netlify, Google and Resend, not in
  the content manager.

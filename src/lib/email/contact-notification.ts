import "server-only"; // The build fails if this file is ever imported into browser code.

// Contact form notifications are sent through the Resend API (not Zoho SMTP).
// RESEND_API_KEY is a secret Netlify environment variable; it is read only here, on the server.
const RESEND_ENDPOINT = "https://api.resend.com/emails";
const FROM = "kydmasong.net website <website@kydmasong.net>";
const TO = "contact@kydmasong.net";
const TIMEOUT_MS = 8000;

export type ContactNotification = {
  full_name: string;
  email: string;
  enquiry_type: string;
  subject?: string;
  message: string;
};

const HTML_ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);
// Visitor text must never add line breaks to the subject line.
const oneLine = (s: string) => s.replace(/[\r\n\t]+/g, " ").replace(/\s{2,}/g, " ").trim();

/**
 * Emails a saved enquiry to contact@kydmasong.net, with Reply-To set to the visitor.
 * Returns true when Resend accepted the email. Never throws, and never logs the
 * API key or the visitor's details: failures are logged with the HTTP status only.
 */
export async function sendContactNotification(d: ContactNotification): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error("[contact] RESEND_API_KEY is not set; email notification skipped (enquiry is saved).");
    return false;
  }

  const subject = oneLine(
    `New enquiry: ${d.enquiry_type} from ${d.full_name}${d.subject ? ` (${d.subject})` : ""}`,
  ).slice(0, 200);

  const rows: [string, string][] = [
    ["Name", d.full_name],
    ["Email", d.email],
    ["Enquiry type", d.enquiry_type],
    ["Subject", d.subject || "(none)"],
  ];

  const text = [
    ...rows.map(([label, value]) => `${label}: ${value}`),
    "",
    "Message:",
    d.message,
    "",
    `Reply to this email to answer ${d.full_name} directly.`,
  ].join("\n");

  const html = `<table cellpadding="4" style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:14px">
${rows.map(([label, value]) => `<tr><th align="left" style="padding-right:16px">${label}</th><td>${escapeHtml(value)}</td></tr>`).join("\n")}
</table>
<p style="font-family:Arial,sans-serif;font-size:14px;white-space:pre-wrap">${escapeHtml(d.message)}</p>
<p style="font-family:Arial,sans-serif;font-size:12px;color:#666">Reply to this email to answer ${escapeHtml(d.full_name)} directly.</p>`;

  try {
    const res = await fetch(RESEND_ENDPOINT, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: FROM, to: [TO], reply_to: d.email, subject, text, html }),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) {
      console.error(`[contact] Resend returned HTTP ${res.status}; enquiry is saved but no email was sent.`);
      return false;
    }
    return true;
  } catch (err) {
    const reason = err instanceof Error ? err.name : "unknown error";
    console.error(`[contact] Resend request failed (${reason}); enquiry is saved but no email was sent.`);
    return false;
  }
}

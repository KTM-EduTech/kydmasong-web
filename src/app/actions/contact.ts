"use server";
import { headers } from "next/headers";
import { z } from "zod";
import { anonClient, isSupabaseConfigured } from "@/lib/supabase/clients";
import { getSettings } from "@/lib/data";
import { sendContactNotification } from "@/lib/email/contact-notification";

export type ContactState = {
  ok: boolean;
  message: string;
  errors?: Partial<Record<"full_name" | "email" | "enquiry_type" | "subject" | "message" | "consent", string>>;
  values?: Record<string, string>;
};

const schema = z.object({
  full_name: z.string().trim().min(2, "Please enter your full name.").max(120, "Name is too long."),
  email: z.string().trim().email("Please enter a valid email address.").max(200),
  enquiry_type: z.string().trim().min(1, "Please choose an enquiry type."),
  subject: z.string().trim().max(200, "Subject is too long.").optional(),
  message: z.string().trim().min(10, "Please write at least 10 characters.").max(5000, "Message is too long (5000 characters max)."),
  consent: z.literal("on", { message: "Please confirm you agree to the privacy policy." }),
});

// In-memory burst limiter per IP (per server instance). The database also
// enforces max 3 enquiries per email per 10 minutes.
const hits = new Map<string, number[]>();
function rateLimited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 10 * 60_000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > 5;
}

// Google reCAPTCHA v2 Checkbox. Verification is mandatory: without the secret, nothing is accepted.
// RECAPTCHA_SECRET_KEY is read only here, on the server; neither it nor the token is ever logged.
type CaptchaResult = "ok" | "missing" | "expired" | "failed" | "unavailable" | "outdated";
const RECAPTCHA_VERIFY_URL = "https://www.google.com/recaptcha/api/siteverify";

// A solved checkbox is only accepted if Google says it was solved on one of our own sites,
// so a token obtained on another website can never be replayed against this form.
const ALLOWED_HOSTNAMES = new Set(["www.kydmasong.net", "kydmasong.net", "kydmasong-web.netlify.app", "localhost", "127.0.0.1"]);
// Netlify deploy previews, branch deploys and deploy permalinks of this project only.
const NETLIFY_DEPLOY_HOST = /^[a-z0-9-]+--kydmasong-web\.netlify\.app$/;
export async function isAllowedRecaptchaHost(hostname: unknown): Promise<boolean> {
  if (typeof hostname !== "string") return false;
  const h = hostname.toLowerCase();
  return ALLOWED_HOSTNAMES.has(h) || NETLIFY_DEPLOY_HOST.test(h);
}

async function verifyRecaptcha(token: string, ip: string): Promise<CaptchaResult> {
  const secret = process.env.RECAPTCHA_SECRET_KEY;
  if (!secret) {
    console.error("[contact] RECAPTCHA_SECRET_KEY is not set; submission rejected.");
    return "unavailable";
  }
  if (!token) return "missing";
  try {
    const body = new URLSearchParams({ secret, response: token });
    if (ip !== "unknown") body.set("remoteip", ip);
    const res = await fetch(RECAPTCHA_VERIFY_URL, {
      method: "POST",
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      console.error(`[contact] reCAPTCHA verify returned HTTP ${res.status}.`);
      return "unavailable";
    }
    const json = (await res.json()) as { success?: boolean; hostname?: string; "error-codes"?: string[] };
    if (json.success === true) {
      if (await isAllowedRecaptchaHost(json.hostname)) return "ok";
      // Log only the (public) hostname, never the token.
      console.error(`[contact] reCAPTCHA solved on an unexpected hostname (${String(json.hostname).slice(0, 100)}); rejected.`);
      return "failed";
    }
    const codes = (json["error-codes"] ?? []).filter((c) => /^[a-z-]+$/.test(c));
    if (codes.includes("timeout-or-duplicate")) return "expired";
    console.error(`[contact] reCAPTCHA verification failed: ${codes.join(", ") || "no error code"}.`);
    return codes.includes("invalid-input-secret") || codes.includes("missing-input-secret") ? "unavailable" : "failed";
  } catch (err) {
    console.error(`[contact] reCAPTCHA verify request failed (${err instanceof Error ? err.name : "unknown error"}).`);
    return "unavailable";
  }
}

const CAPTCHA_MESSAGES: Record<Exclude<CaptchaResult, "ok">, string> = {
  missing: "Please tick \u201cI\u2019m not a robot\u201d before sending.",
  expired: "The spam check expired. Please tick \u201cI\u2019m not a robot\u201d again.",
  failed: "The spam check failed. Please tick \u201cI\u2019m not a robot\u201d and try again.",
  unavailable: "The spam check is unavailable right now. Please try again shortly or email me directly.",
  outdated: "This page has been updated since you opened it. Please reload the page and send your message again.",
};

export async function submitContact(_prev: ContactState, formData: FormData): Promise<ContactState> {
  // Honeypot: real people never fill this hidden field.
  // Bot trap ("kx_hp_note", hidden from people and from autofill). Bots get a normal-looking reply.
  // Logged (without any submitted content) so a real visitor being caught can never go unnoticed.
  if (String(formData.get("kx_hp_note") ?? "").length > 0) {
    console.warn("[contact] Bot trap field was filled; submission ignored (not saved, not emailed).");
    return { ok: true, message: "Thank you. Your message has been sent, and I will reply as soon as I can." };
  }

  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  if (rateLimited(ip)) return { ok: false, message: "Too many messages. Please try again in a few minutes." };

  const raw = {
    full_name: formData.get("full_name"),
    email: formData.get("email"),
    enquiry_type: formData.get("enquiry_type"),
    subject: formData.get("subject") || undefined,
    message: formData.get("message"),
    consent: formData.get("consent"),
  };
  const values = Object.fromEntries(
    ["full_name", "email", "enquiry_type", "subject", "message"].map((k) => [k, String(formData.get(k) ?? "").slice(0, 5000)]),
  );
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const errors: ContactState["errors"] = {};
    for (const issue of parsed.error.issues) {
      const k = issue.path[0] as keyof NonNullable<ContactState["errors"]>;
      errors[k] ??= issue.message;
    }
    return { ok: false, message: "Please check the highlighted fields.", errors, values };
  }

  const settings = await getSettings();
  if (!settings.enquiry_types.includes(parsed.data.enquiry_type)) {
    return { ok: false, message: "Please check the highlighted fields.", errors: { enquiry_type: "Please choose an enquiry type." }, values };
  }

  // A form without the reCAPTCHA field at all comes from an outdated copy of this page (for example the
  // old Turnstile form left open in a tab) or one where Google's script never ran: ask for a reload.
  const captcha = formData.has("g-recaptcha-response")
    ? await verifyRecaptcha(String(formData.get("g-recaptcha-response") ?? ""), ip)
    : "outdated";
  if (captcha !== "ok") return { ok: false, message: CAPTCHA_MESSAGES[captcha], values };

  if (!isSupabaseConfigured) return { ok: false, message: "The form is not connected yet. Please email instead." };

  const { error } = await anonClient().from("contact_submissions").insert({
    full_name: parsed.data.full_name,
    email: parsed.data.email,
    enquiry_type: parsed.data.enquiry_type,
    subject: parsed.data.subject || null,
    message: parsed.data.message,
    consent: true,
  });
  if (error) {
    // RLS rejects when the per-email rate limit is hit.
    return { ok: false, message: "Your message could not be sent. Please wait a few minutes or email directly.", values };
  }
  // Email only after the enquiry is safely stored, so every protection above also guards the inbox.
  // A failed email does not fail the submission: the enquiry is already in the admin inbox.
  await sendContactNotification(parsed.data);
  return { ok: true, message: "Thank you. Your message has been sent, and I will reply as soon as I can." };
}

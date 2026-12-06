/**
 * Rules shared by the Website embed and Embed code sections (admin editor, server check and public renderer).
 * Pure functions only, so they run in the browser, on the server and in tests.
 *
 * Security model (see docs/DEPLOYMENT.md, "Embedded websites"):
 *  - Only hosts on the approved list (Settings → Embedded websites) are ever framed. The list holds exact host
 *    names; wildcards are not accepted. It can only contain hosts from FRAME_ALLOWED_HOSTS (frame-hosts.ts), the
 *    same list that builds the site's Content-Security-Policy, so the browser enforces it too.
 *  - Only https addresses, without user names, passwords or custom ports.
 *  - Every frame is sandboxed. Top-level navigation of this site is never allowed.
 *  - Embed code is never inserted as HTML: only the iframe's address and a filtered set of attributes are kept.
 */

import { FRAME_ALLOWED_HOSTS, isFrameAllowedHost } from "./frame-hosts";
export { FRAME_ALLOWED_HOSTS, isFrameAllowedHost };

/** Approved by default: every trusted host (Settings can switch any of them off). */
export const DEFAULT_EMBED_DOMAINS: string[] = [...FRAME_ALLOWED_HOSTS];

export const NOT_ALLOWLISTED_MESSAGE =
  "isn't one of the websites this site's security settings allow in frames. Adding a new website needs a reviewed code change (src/lib/frame-hosts.ts).";

export const MAX_EMBED_DOMAINS = 50;

const HOST_RE = /^(?=.{1,253}$)(?!-)[a-z0-9-]{1,63}(?<!-)(\.(?!-)[a-z0-9-]{1,63}(?<!-))+$/;

/** Turns "https://Sites.Google.com/view/x" or "sites.google.com" into "sites.google.com"; null if not a valid host name. */
export function normaliseDomain(input: string): string | null {
  let s = input.trim().toLowerCase();
  if (!s) return null;
  if (s.includes("*")) return null; // wildcards are deliberately not supported
  if (/^[a-z][a-z0-9+.-]*:\/\//.test(s)) {
    try {
      const u = new URL(s);
      if (u.username || u.password || u.port) return null;
      s = u.hostname;
    } catch {
      return null;
    }
  }
  s = s.replace(/\.$/, "");
  if (!HOST_RE.test(s)) return null;
  if (/^[0-9.]+$/.test(s)) return null; // IPv4 literal
  if (s === "localhost" || s.endsWith(".localhost") || s.endsWith(".local") || s.endsWith(".internal")) return null;
  return s;
}

export type UrlProblem = "invalid" | "not-https" | "credentials" | "port" | "not-approved";

/** Parses an address an editor typed and checks it against the approved list. */
export function parseEmbedUrl(raw: string, approved: string[]): { ok: true; url: URL } | { ok: false; problem: UrlProblem; host?: string } {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return { ok: false, problem: "invalid" };
  }
  if (u.protocol !== "https:") return { ok: false, problem: "not-https" };
  if (u.username || u.password) return { ok: false, problem: "credentials" };
  if (u.port && u.port !== "443") return { ok: false, problem: "port" };
  const host = normaliseDomain(u.hostname);
  if (!host) return { ok: false, problem: "invalid" };
  // Both lists must agree: the Settings list (switched on) and the security allowlist (frame-hosts.ts).
  if (!approved.includes(host) || !isFrameAllowedHost(host)) return { ok: false, problem: "not-approved", host };
  return { ok: true, url: u };
}

export const URL_PROBLEM_TEXT: Record<UrlProblem, string> = {
  invalid: "That is not a valid web address.",
  "not-https": "Only secure https:// addresses can be embedded.",
  credentials: "Addresses containing a user name or password cannot be embedded.",
  port: "Addresses with a custom port number cannot be embedded.",
  "not-approved": "This website is not on the approved list. An administrator can add it under Settings → Embedded websites.",
};

/* ------------------------------------------------------------ sandbox and permissions */

export type EmbedPermissions = "standard" | "strict";

/**
 * Sandbox tokens. allow-scripts + allow-same-origin is safe here because approved embeds are always on another
 * site: the frame keeps its own origin and cannot reach this site's pages, cookies or storage.
 * Never granted: allow-top-navigation (could replace this page), allow-modals, allow-downloads, allow-storage-access-by-user-activation.
 */
export function sandboxFor(level: EmbedPermissions): string {
  return level === "strict"
    ? "allow-scripts allow-same-origin"
    : "allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-presentation";
}

/** Browser features an embed may ask for. Camera, microphone, location, payment, USB and the like are never passed on. */
export const SAFE_ALLOW_FEATURES = ["accelerometer", "autoplay", "clipboard-write", "encrypted-media", "fullscreen", "gyroscope", "picture-in-picture", "web-share"];
export const DEFAULT_ALLOW = "fullscreen; clipboard-write; encrypted-media; picture-in-picture";

/** Keeps only safe features from an iframe allow="" attribute, without origin lists. */
export function filterAllow(allow: string | undefined | null): string {
  if (!allow) return DEFAULT_ALLOW;
  const kept = allow
    .split(";")
    .map((p) => p.trim().split(/\s+/)[0]?.toLowerCase())
    .filter((f): f is string => Boolean(f) && SAFE_ALLOW_FEATURES.includes(f!));
  return Array.from(new Set(kept)).join("; ") || DEFAULT_ALLOW;
}

/* ------------------------------------------------------------ embed code (iframe snippets) */

export type SnippetFrame = { src: string; title: string; allow: string; width: number | null; height: number | null; allowfullscreen: boolean };
export type SnippetResult = { ok: true; frame: SnippetFrame; notes: string[] } | { ok: false; error: string };

type ParsedElement = { tag: string; attrs: Record<string, string> };

/**
 * Reads an embed snippet. `elements` is the list of elements found in it, in order (the browser editor uses DOMParser,
 * tests pass them directly). Exactly one iframe is required; scripts and other markup are ignored, never run.
 */
export function readSnippet(elements: ParsedElement[]): SnippetResult {
  const frames = elements.filter((e) => e.tag === "iframe");
  if (frames.length === 0) return { ok: false, error: "No <iframe> was found. Paste the embed code that starts with <iframe …>, or use a Website embed section with a plain address." };
  if (frames.length > 1) return { ok: false, error: "This code contains more than one <iframe>. Add one Embed code section for each." };
  const a = frames[0].attrs;
  if (!a.src) return { ok: false, error: "The <iframe> has no src address." };
  const notes: string[] = [];
  const others = Array.from(new Set(elements.filter((e) => e.tag !== "iframe").map((e) => e.tag)));
  if (others.includes("script")) notes.push("Scripts in the code were removed. Only the iframe is used.");
  else if (others.length) notes.push(`Other markup (${others.map((t) => `<${t}>`).join(", ")}) was removed. Only the iframe is used.`);
  const num = (v?: string) => {
    const n = v ? parseInt(v, 10) : NaN;
    return Number.isFinite(n) && n > 0 && n <= 5000 && !/%/.test(v!) ? n : null;
  };
  const allow = filterAllow(a.allow);
  if (a.allow && allow.split("; ").length < a.allow.split(";").filter((x) => x.trim()).length) {
    notes.push("Some browser permissions requested by the code (such as camera, microphone or location) are not allowed and were removed.");
  }
  return {
    ok: true,
    frame: {
      src: a.src.trim(),
      title: (a.title ?? "").trim().slice(0, 200),
      allow,
      width: num(a.width),
      height: num(a.height),
      allowfullscreen: "allowfullscreen" in a || /fullscreen/.test(allow),
    },
    notes,
  };
}

/* ------------------------------------------------------------ embedding check (response headers) */

export type FrameVerdict = { status: "embeddable" | "blocked"; reason: string };

function sourceAllows(source: string, ourHost: string): boolean {
  const s = source.trim().toLowerCase();
  if (s === "*" || s === "https:") return true;
  if (s.startsWith("'")) return false; // 'self', 'none' and other keywords don't cover this site
  const m = s.match(/^(?:(https?):\/\/)?([^/:]+)(?::(\d+|\*))?/);
  if (!m) return false;
  if (m[1] === "http") return false;
  const host = m[2];
  if (host === ourHost) return true;
  if (host.startsWith("*.")) return ourHost.endsWith(host.slice(1));
  return false;
}

/**
 * Decides from response headers whether a page may be shown in a frame on `ourHost` (e.g. www.kydmasong.net).
 * CSP frame-ancestors (enforced policies only) takes precedence over X-Frame-Options, as in browsers.
 */
export function analyseFrameHeaders(headers: { get(name: string): string | null }, ourHost: string): FrameVerdict {
  const csp = headers.get("content-security-policy");
  if (csp) {
    // Several policies may be combined with commas; every one must allow framing.
    const ancestors = csp
      .split(",")
      .map((p) => p.split(";").map((d) => d.trim()).find((d) => d.toLowerCase().startsWith("frame-ancestors")))
      .filter((d): d is string => Boolean(d));
    if (ancestors.length) {
      for (const d of ancestors) {
        const sources = d.split(/\s+/).slice(1);
        if (sources.length === 0 || sources.some((x) => x.toLowerCase() === "'none'")) return { status: "blocked", reason: "The website does not allow any other site to show it (frame-ancestors 'none')." };
        if (!sources.some((x) => sourceAllows(x, ourHost))) return { status: "blocked", reason: "The website only allows itself, or specific other sites, to show it in a frame." };
      }
      return { status: "embeddable", reason: "The website allows this site to show it in a frame." };
    }
  }
  const xfo = headers.get("x-frame-options")?.trim().toUpperCase();
  if (xfo === "DENY") return { status: "blocked", reason: "The website forbids being shown in a frame (X-Frame-Options: DENY)." };
  if (xfo === "SAMEORIGIN") return { status: "blocked", reason: "The website only allows itself to show its pages in a frame (X-Frame-Options: SAMEORIGIN)." };
  return { status: "embeddable", reason: "The website does not restrict being shown in a frame." };
}

/* ------------------------------------------------------------ stored check result */

export type EmbedCheck = {
  status: "embeddable" | "blocked" | "sign-in" | "unavailable" | "unknown";
  reason: string;
  checked_at: string;
  final_url?: string;
};

export const CHECK_LABEL: Record<EmbedCheck["status"], string> = {
  embeddable: "Can be embedded",
  blocked: "Blocked by the website",
  "sign-in": "Needs a sign-in",
  unavailable: "Not available",
  unknown: "Could not check",
};

/** Whether the public site should show the frame (true) or only the "Open in a new tab" card (false). */
export function shouldShowFrame(check: EmbedCheck | null | undefined): boolean {
  return !check || check.status === "embeddable" || check.status === "unknown";
}

/* ------------------------------------------------------------ what to show (editor preview = published page) */

export type EmbedLayout = {
  sizing: "ratio" | "fixed";
  aspect: string; // "16/9" etc. or "code"
  height_desktop: number;
  height_tablet: number;
  height_mobile: number;
  min_height: number | null;
  width: "wide" | "reading" | "full";
  border: boolean;
  radius: "large" | "small" | "none";
  scrolling: "auto" | "no";
  permissions: EmbedPermissions;
  show_link: boolean;
};

export type ResolvedEmbed =
  | { kind: "frame"; src: string; title: string; allow: string; sandbox: string; aspect: string | null; layout: EmbedLayout; link: string | null }
  | { kind: "link"; url: string; host: string; message: string }
  | { kind: "empty"; message: string };

const ASPECTS = new Set(["16/9", "4/3", "1/1", "3/4", "9/16"]);
const num = (v: unknown, min: number, max: number, fallback: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : fallback);
const pick = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T => (allowed.includes(v as T) ? (v as T) : fallback);

export function readLayout(d: Record<string, unknown>): EmbedLayout {
  return {
    sizing: pick(d.sizing, ["ratio", "fixed"], "ratio"),
    aspect: typeof d.aspect === "string" && (ASPECTS.has(d.aspect) || d.aspect === "code") ? d.aspect : "16/9",
    height_desktop: num(d.height_desktop, 200, 2400, 720),
    height_tablet: num(d.height_tablet, 200, 2400, 640),
    height_mobile: num(d.height_mobile, 200, 2400, 560),
    min_height: typeof d.min_height === "number" && d.min_height > 0 ? num(d.min_height, 0, 2400, 0) : null,
    width: pick(d.width, ["wide", "reading", "full"], "wide"),
    border: d.border !== false,
    radius: pick(d.radius, ["large", "small", "none"], "large"),
    scrolling: pick(d.scrolling, ["auto", "no"], "auto"),
    permissions: pick(d.permissions, ["standard", "strict"], "standard"),
    show_link: d.show_link !== false,
  };
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

/**
 * Decides what a Website embed or Embed code section shows, re-validating everything stored in the section
 * against the current approved list. Used by both the admin preview and the public page.
 */
export function resolveEmbed(type: "website_embed" | "embed_code", d: Record<string, unknown>, approved: string[]): ResolvedEmbed {
  const layout = readLayout(d);
  const check = (d.check && typeof d.check === "object" ? d.check : null) as EmbedCheck | null;
  let src = "";
  let title = typeof d.title === "string" ? d.title.trim() : "";
  let allow = DEFAULT_ALLOW;
  let aspect: string | null = layout.sizing === "ratio" ? (layout.aspect === "code" ? "16/9" : layout.aspect) : null;

  if (type === "website_embed") {
    src = typeof d.url === "string" ? d.url.trim() : "";
    if (!src) return { kind: "empty", message: "Add a website address." };
  } else {
    const f = (d.frame && typeof d.frame === "object" ? d.frame : null) as Partial<SnippetFrame> | null;
    if (!f?.src) return { kind: "empty", message: "Paste an embed code." };
    src = String(f.src);
    if (!title && typeof f.title === "string") title = f.title.slice(0, 200);
    allow = filterAllow(typeof f.allow === "string" ? f.allow : null);
    if (layout.sizing === "ratio" && layout.aspect === "code" && typeof f.width === "number" && typeof f.height === "number" && f.width > 0 && f.height > 0) {
      aspect = `${f.width}/${f.height}`;
    }
  }

  const parsed = parseEmbedUrl(src, approved);
  if (!parsed.ok) {
    const host = parsed.host ?? hostOf(src);
    return parsed.problem === "not-approved"
      ? { kind: "link", url: src.startsWith("https://") ? src : "", host, message: "This website is not on the approved list, so it opens in a new tab instead." }
      : { kind: "empty", message: URL_PROBLEM_TEXT[parsed.problem] };
  }
  const url = parsed.url.toString();
  if (!shouldShowFrame(check)) {
    const message =
      check?.status === "sign-in"
        ? "This content needs a sign-in, so it opens in a new tab."
        : check?.status === "unavailable"
          ? "This content could not be loaded here. You can try opening it in a new tab."
          : "This website does not allow itself to be shown inside other websites, so it opens in a new tab.";
    return { kind: "link", url, host: parsed.url.hostname, message };
  }
  return { kind: "frame", src: url, title: title || `Embedded content from ${parsed.url.hostname}`, allow, sandbox: sandboxFor(layout.permissions), aspect, layout, link: layout.show_link ? url : null };
}

import "server-only";
import dns from "node:dns";
import https from "node:https";
import net from "node:net";
import { analyseFrameHeaders, parseEmbedUrl, URL_PROBLEM_TEXT, type EmbedCheck } from "./embeds";

/**
 * Server-side "Can this website be embedded?" check for the admin editor.
 *
 * SSRF protection:
 *  - https only, port 443, no credentials, and the host must be on the approved list (Settings → Embedded websites);
 *  - every address the host resolves to must be public: private, loopback, link-local, carrier-grade NAT,
 *    multicast, reserved and documentation ranges (IPv4 and IPv6, including IPv4-mapped IPv6) are refused;
 *  - the address check runs inside the connection's DNS lookup, so the connection uses exactly the address that
 *    was checked (no DNS-rebinding gap);
 *  - redirects are followed manually (at most 5), and every hop is checked again; a redirect to a host that is not
 *    approved is reported, not followed;
 *  - only response headers are read: the body is discarded, there is an overall time limit, no cookies are sent,
 *    and nothing from the response is shown other than the verdict.
 */

const MAX_REDIRECTS = 5;
const TIMEOUT_MS = 6000;

/* ------------------------------------------------------------------ IP classification */

function v4ToInt(ip: string): number {
  return ip.split(".").reduce((n, o) => (n << 8) + Number(o), 0) >>> 0;
}

const V4_BLOCKED: [string, number][] = [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15],
  ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
];

function isPublicV4(ip: string): boolean {
  const n = v4ToInt(ip);
  return !V4_BLOCKED.some(([base, bits]) => {
    const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
    return (n & mask) === (v4ToInt(base) & mask);
  });
}

function expandV6(ip: string): number[] | null {
  let s = ip.toLowerCase().split("%")[0];
  // Trailing dotted IPv4 (e.g. ::ffff:10.0.0.1)
  const v4 = s.match(/(\d+\.\d+\.\d+\.\d+)$/);
  if (v4) {
    const n = v4ToInt(v4[1]);
    s = s.slice(0, -v4[1].length) + `${(n >>> 16).toString(16)}:${(n & 0xffff).toString(16)}`;
  }
  const [head, tail] = s.split("::");
  const h = head ? head.split(":") : [];
  const t = tail !== undefined ? (tail ? tail.split(":") : []) : [];
  const fill = tail !== undefined ? 8 - h.length - t.length : 0;
  const parts = [...h, ...Array(Math.max(fill, 0)).fill("0"), ...t];
  if (parts.length !== 8) return null;
  const nums = parts.map((p) => parseInt(p || "0", 16));
  return nums.some((x) => Number.isNaN(x) || x < 0 || x > 0xffff) ? null : nums;
}

function isPublicV6(ip: string): boolean {
  const p = expandV6(ip);
  if (!p) return false;
  const [a, b] = p;
  if (p.every((x) => x === 0)) return false; // ::
  if (p.slice(0, 7).every((x) => x === 0) && p[7] === 1) return false; // ::1
  // IPv4-mapped / IPv4-compatible / NAT64: judge the embedded IPv4 address
  const embedded = `${p[6] >> 8}.${p[6] & 255}.${p[7] >> 8}.${p[7] & 255}`;
  if (p.slice(0, 5).every((x) => x === 0) && (p[5] === 0xffff || p[5] === 0)) return isPublicV4(embedded);
  if (a === 0x64 && b === 0xff9b) return isPublicV4(embedded);
  if ((a & 0xfe00) === 0xfc00) return false; // fc00::/7 unique local
  if ((a & 0xffc0) === 0xfe80) return false; // fe80::/10 link-local
  if ((a & 0xffc0) === 0xfec0) return false; // fec0::/10 site-local (deprecated)
  if ((a & 0xff00) === 0xff00) return false; // ff00::/8 multicast
  if (a === 0x2001 && b === 0x0db8) return false; // documentation
  if (a === 0x0100 && p[1] === 0 && p[2] === 0 && p[3] === 0) return false; // 100::/64 discard
  if (a === 0x2002) return isPublicV4(`${p[1] >> 8}.${p[1] & 255}.${p[2] >> 8}.${p[2] & 255}`); // 6to4
  return (a & 0xe000) === 0x2000; // only global unicast 2000::/3
}

/** True only for public, globally routable addresses. */
export function isPublicAddress(ip: string): boolean {
  const kind = net.isIP(ip);
  if (kind === 4) return isPublicV4(ip);
  if (kind === 6) return isPublicV6(ip);
  return false;
}

/* ------------------------------------------------------------------ guarded request */

type Lookup = (host: string, cb: (err: Error | null, addresses: { address: string; family: number }[]) => void) => void;
const systemLookup: Lookup = (host, cb) => dns.lookup(host, { all: true, verbatim: true }, (err, addrs) => cb(err, addrs ?? []));

export class BlockedAddressError extends Error {}

type HeadResult = { status: number; headers: { get(name: string): string | null }; location: string | null };

/** One GET request that reads headers only, connecting solely to a verified public address. */
function headersOnly(url: URL, lookup: Lookup, signal: AbortSignal): Promise<HeadResult> {
  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        protocol: "https:",
        hostname: url.hostname,
        port: 443,
        path: url.pathname + url.search,
        method: "GET",
        headers: { "User-Agent": "KTM-EduTech-CMS-EmbedCheck/1.0 (+https://www.kydmasong.net)", Accept: "text/html,*/*;q=0.5", "Accept-Encoding": "identity" },
        signal,
        agent: false,
        // Runs at connect time: the socket only ever goes to an address that passed the check.
        lookup: (host: string, options: unknown, cb: (err: Error | null, address: string | { address: string; family: number }[], family?: number) => void) => {
          lookup(host, (err, addrs) => {
            if (err) return cb(err, "", 4);
            if (!addrs.length) return cb(new Error("No address"), "", 4);
            if (addrs.some((a) => !isPublicAddress(a.address))) return cb(new BlockedAddressError(`Refusing non-public address for ${host}`), "", 4);
            const wantsAll = typeof options === "object" && options !== null && (options as { all?: boolean }).all;
            if (wantsAll) return cb(null, addrs);
            cb(null, addrs[0].address, addrs[0].family);
          });
        },
      },
      (res) => {
        const raw = res.headers;
        const get = (name: string) => {
          const v = raw[name.toLowerCase()];
          return v === undefined ? null : Array.isArray(v) ? v.join(", ") : String(v);
        };
        res.destroy(); // never read the body
        resolve({ status: res.statusCode ?? 0, headers: { get }, location: get("location") });
      },
    );
    req.on("error", reject);
    req.end();
  });
}

/* ------------------------------------------------------------------ the check */

export type CheckDeps = { lookup?: Lookup; request?: typeof headersOnly; ourHost?: string; timeoutMs?: number };

export async function checkEmbeddable(rawUrl: string, approved: string[], deps: CheckDeps = {}): Promise<EmbedCheck> {
  const now = new Date().toISOString();
  const ourHost = deps.ourHost ?? new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://www.kydmasong.net").hostname;
  const request = deps.request ?? headersOnly;
  const lookup = deps.lookup ?? systemLookup;
  const first = parseEmbedUrl(rawUrl, approved);
  if (!first.ok) return { status: "unavailable", reason: URL_PROBLEM_TEXT[first.problem], checked_at: now };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), deps.timeoutMs ?? TIMEOUT_MS);
  let url = first.url;
  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const res = await request(url, lookup, controller.signal);
      if (res.status >= 300 && res.status < 400 && res.location) {
        let next: URL;
        try {
          next = new URL(res.location, url);
        } catch {
          return { status: "unknown", reason: "The website answered with an invalid redirect.", checked_at: now };
        }
        if (next.hostname === "accounts.google.com" || next.hostname.endsWith(".accounts.google.com")) {
          return { status: "sign-in", reason: "Google asks visitors to sign in. Publish the site (or file) to everyone on the web, then check again.", checked_at: now };
        }
        const ok = parseEmbedUrl(next.toString(), approved);
        if (!ok.ok) {
          return {
            status: "unknown",
            reason: ok.problem === "not-approved" ? `The address redirects to ${next.hostname}, which is not on the approved list.` : `The address redirects somewhere that cannot be checked (${URL_PROBLEM_TEXT[ok.problem]})`,
            checked_at: now,
          };
        }
        url = ok.url;
        continue;
      }
      if (res.status === 401 || res.status === 403) return { status: "sign-in", reason: "The website refused access (it may need a sign-in or be private).", checked_at: now, final_url: url.toString() };
      if (res.status === 404 || res.status === 410) return { status: "unavailable", reason: "The page was not found. Check the address.", checked_at: now };
      if (res.status >= 500) return { status: "unknown", reason: `The website reported an error (${res.status}). Try again later.`, checked_at: now };
      if (res.status < 200 || res.status >= 300) return { status: "unknown", reason: `Unexpected response (${res.status}).`, checked_at: now };
      const verdict = analyseFrameHeaders(res.headers, ourHost);
      return { ...verdict, checked_at: now, final_url: url.toString() };
    }
    return { status: "unknown", reason: "Too many redirects.", checked_at: now };
  } catch (e) {
    if (e instanceof BlockedAddressError) return { status: "unavailable", reason: "This address points to a private or reserved network and cannot be embedded.", checked_at: now };
    if (controller.signal.aborted) return { status: "unknown", reason: "The website took too long to answer. Try again later.", checked_at: now };
    return { status: "unknown", reason: "The website could not be reached. Check the address and try again.", checked_at: now };
  } finally {
    clearTimeout(timer);
  }
}

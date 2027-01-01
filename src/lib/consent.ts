// Opt-in analytics consent, and the only place Google Analytics is started or stopped.
// Nothing is requested from Google until the visitor accepts. Browser only.

export const CONSENT_KEY = "ktm-analytics-consent";
export type Choice = "granted" | "denied";

type GaWindow = Window & { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void } & Record<`ga-disable-${string}`, boolean>;

let fallback: Choice | null = null; // used for this page view only when browser storage is blocked
let running = false;
let settingsOpen = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("storage", listener); // a choice made in another tab
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function getChoice(): Choice | null {
  try {
    const saved = window.localStorage.getItem(CONSENT_KEY);
    return saved === "granted" || saved === "denied" ? saved : fallback;
  } catch {
    return fallback;
  }
}

export function saveChoice(choice: Choice): void {
  fallback = choice;
  try {
    window.localStorage.setItem(CONSENT_KEY, choice);
  } catch {}
  settingsOpen = false;
  notify();
}

export const isSettingsOpen = () => settingsOpen;
export function setSettingsOpen(open: boolean): void {
  settingsOpen = open;
  notify();
}

export const isAnalyticsRunning = () => running;

export function startAnalytics(gaId: string): void {
  if (running) return;
  const w = window as unknown as GaWindow;
  w[`ga-disable-${gaId}`] = false;
  if (!w.gtag) {
    w.dataLayer = w.dataLayer || [];
    w.gtag = function () {
      // gtag.js only understands the real `arguments` object, not an array.
      // eslint-disable-next-line prefer-rest-params
      w.dataLayer!.push(arguments);
    };
    // The visitor agreed to analytics only, never to advertising.
    w.gtag("consent", "default", { analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });
    w.gtag("js", new Date());
    w.gtag("config", gaId, { allow_google_signals: false, allow_ad_personalization_signals: false });
    const s = document.createElement("script");
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${gaId}`;
    document.head.appendChild(s);
  }
  running = true;
  notify();
}

/** Stops GA4 at once (Google's documented opt-out flag) and deletes its cookies. */
export function stopAnalytics(gaId: string): void {
  (window as unknown as GaWindow)[`ga-disable-${gaId}`] = true;
  const host = window.location.hostname;
  const domains = ["", host, host.split(".").slice(-2).join(".")];
  for (const name of ["_ga", `_ga_${gaId.replace(/^G-/, "")}`]) {
    for (const d of domains) document.cookie = `${name}=; Max-Age=0; path=/${d ? `; domain=${d}` : ""}`;
  }
  if (!running) return;
  running = false;
  notify();
}

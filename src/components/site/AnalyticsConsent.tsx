"use client";

import Link from "next/link";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { X } from "@/components/icons";
import { getChoice, isSettingsOpen, saveChoice, setSettingsOpen, startAnalytics, stopAnalytics, subscribe, type Choice } from "@/lib/consent";

const PRODUCTION_HOST = "www.kydmasong.net";
const SETTINGS_BUTTON_ID = "cookie-settings";

/** Real visits only: not pages framed by RespoTester and, for GA itself, not *.netlify.app. */
function isActive(gaId: string | null): boolean {
  if (window.self !== window.top) return false;
  return gaId === null || window.location.hostname === PRODUCTION_HOST;
}

// Accept and Reject share one style on purpose, so neither is easier to choose.
const choiceButton =
  "min-h-11 flex-1 rounded-full bg-gold px-6 py-2 text-[15px] md:w-28 md:flex-none font-semibold text-navy transition hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:hover:translate-y-0";

/** Cookie banner. Starts GA4 only after "Accept". gaId is null on Deploy Previews: the banner shows, GA never loads. */
export function AnalyticsConsent({ gaId }: { gaId: string | null }) {
  const active = useSyncExternalStore(subscribe, () => isActive(gaId), () => false);
  const choice = useSyncExternalStore(subscribe, getChoice, () => null);
  const settingsOpen = useSyncExternalStore(subscribe, isSettingsOpen, () => false);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!active || !gaId) return;
    if (choice === "granted") startAnalytics(gaId);
    else if (choice === "denied") stopAnalytics(gaId);
  }, [active, gaId, choice]);

  // Opened from the footer: move focus here, and let Escape close it.
  useEffect(() => {
    if (!settingsOpen) return;
    heading.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [settingsOpen]);

  if (!active || (choice !== null && !settingsOpen)) return null;

  const choose = (c: Choice) => {
    saveChoice(c);
    if (settingsOpen) document.getElementById(SETTINGS_BUTTON_ID)?.focus();
  };

  return (
    <section
      aria-labelledby="cookie-banner-title"
      className="consent-bar fixed inset-x-0 bottom-0 z-[55] border-t border-line bg-surface text-ink shadow-[0_-8px_24px_-12px_rgb(0_0_0/0.25)] print:hidden"
    >
      <div className="container-site flex flex-col gap-3 py-3 md:flex-row md:items-center md:justify-between md:gap-8">
        <div className="text-sm leading-snug">
          <h2 id="cookie-banner-title" ref={heading} tabIndex={-1} className="inline font-semibold outline-none">
            Analytics cookies{choice !== null && ` (currently ${choice === "granted" ? "accepted" : "rejected"})`}
          </h2>
          <p className="text-muted">
            May we use Google Analytics to see which pages are useful? It stays off unless you accept. Change this at any time under “Cookie settings” at the bottom of the page.{" "}
            <Link href="/cookie-policy" className="font-semibold text-ink underline underline-offset-2">
              Cookie Policy
            </Link>
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <button type="button" onClick={() => choose("denied")} className={choiceButton}>
            Reject
          </button>
          <button type="button" onClick={() => choose("granted")} className={choiceButton}>
            Accept
          </button>
          {settingsOpen && choice !== null && (
            <button type="button" onClick={close} aria-label="Close cookie settings" className="grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-bg-alt">
              <X size={18} aria-hidden />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

function close() {
  setSettingsOpen(false);
  document.getElementById(SETTINGS_BUTTON_ID)?.focus();
}

/** Footer control that reopens the banner. Hidden wherever the banner is not in use. */
export function CookieSettingsButton({ gaId }: { gaId: string | null }) {
  const active = useSyncExternalStore(subscribe, () => isActive(gaId), () => false);
  if (!active) return null;
  return (
    <button id={SETTINGS_BUTTON_ID} type="button" onClick={() => setSettingsOpen(true)} className="text-sm text-on-band/75 hover:text-on-band">
      Cookie settings
    </button>
  );
}

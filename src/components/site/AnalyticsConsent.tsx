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
  "min-h-11 flex-1 rounded-full bg-gold px-5 py-2.5 text-[15px] font-semibold text-navy transition hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:hover:translate-y-0";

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
      className="fixed inset-x-3 bottom-3 z-[55] max-h-[80vh] overflow-y-auto rounded-3xl border border-line bg-surface p-5 text-ink shadow-2xl sm:inset-x-auto sm:bottom-5 sm:left-5 sm:max-w-md sm:p-6 print:hidden"
    >
      <div className="flex items-start justify-between gap-3">
        <h2 id="cookie-banner-title" ref={heading} tabIndex={-1} className="text-lg font-semibold outline-none">
          Analytics cookies
        </h2>
        {settingsOpen && choice !== null && (
          <button type="button" onClick={close} aria-label="Close cookie settings" className="-mr-2 -mt-2 grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-bg-alt">
            <X size={18} aria-hidden />
          </button>
        )}
      </div>
      <p className="mt-2 text-[15px] leading-relaxed text-muted">
        May we use Google Analytics cookies to see which pages and tools are useful? They stay off unless you accept, and the website works the same either way.
      </p>
      {choice !== null && (
        <p className="mt-2 text-[15px] font-medium">Your current choice: {choice === "granted" ? "accepted" : "rejected"}.</p>
      )}
      <div className="mt-4 flex gap-3">
        <button type="button" onClick={() => choose("denied")} className={choiceButton}>
          Reject
        </button>
        <button type="button" onClick={() => choose("granted")} className={choiceButton}>
          Accept
        </button>
      </div>
      <p className="mt-3 text-sm text-muted">
        You can change this at any time under “Cookie settings” at the bottom of the page.{" "}
        <Link href="/cookie-policy" className="font-semibold text-ink underline underline-offset-2">
          Cookie Policy
        </Link>
      </p>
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

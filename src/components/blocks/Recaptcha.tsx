"use client";
import Script from "next/script";
import { useCallback, useEffect, useRef } from "react";

// Google reCAPTCHA v2 ("I'm not a robot" checkbox), rendered explicitly so it
// survives the contact form re-mounting after a failed submission.
// Only the public site key is used here; the secret stays in the server action.

type Grecaptcha = {
  ready: (cb: () => void) => void;
  render: (
    el: HTMLElement,
    opts: {
      sitekey: string;
      theme?: "light" | "dark";
      callback?: (token: string) => void;
      "expired-callback"?: () => void;
      "error-callback"?: () => void;
    },
  ) => number;
  reset: (widgetId?: number) => void;
};

declare global {
  interface Window {
    grecaptcha?: Grecaptcha;
  }
}

export type RecaptchaStatus = "loading" | "ready" | "solved" | "expired" | "error";

export function Recaptcha({
  siteKey,
  resetKey,
  onStatusChange,
}: {
  siteKey: string;
  /** Changes after every server response, so a used (single-use) token is cleared. */
  resetKey: unknown;
  onStatusChange: (status: RecaptchaStatus) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const widgetId = useRef<number | null>(null);
  const statusRef = useRef(onStatusChange);
  useEffect(() => {
    statusRef.current = onStatusChange;
  }, [onStatusChange]);

  const renderWidget = useCallback(() => {
    const g = window.grecaptcha;
    if (!g || !container.current) return;
    g.ready(() => {
      // Render once per mounted container.
      if (!container.current || widgetId.current !== null || container.current.childElementCount > 0) return;
      const dark = document.documentElement.getAttribute("data-theme") === "dark";
      widgetId.current = g.render(container.current, {
        sitekey: siteKey,
        theme: dark ? "dark" : "light",
        callback: () => statusRef.current("solved"),
        "expired-callback": () => statusRef.current("expired"),
        "error-callback": () => statusRef.current("error"),
      });
      statusRef.current("ready");
    });
  }, [siteKey]);

  // A token can be verified only once, so reset the widget after each server response.
  useEffect(() => {
    if (widgetId.current === null || !window.grecaptcha) return;
    window.grecaptcha.reset(widgetId.current);
    statusRef.current("ready");
  }, [resetKey]);

  return (
    <>
      <Script src="https://www.google.com/recaptcha/api.js?render=explicit" onReady={renderWidget} onError={() => statusRef.current("error")} />
      <div ref={container} id="recaptcha" className="min-h-[78px]" />
    </>
  );
}

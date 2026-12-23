"use client";

import { useEffect } from "react";

import { ANALYTICS_SCRIPT_SRC, prepareAnalyticsEvent } from "@/lib/analytics";
import { statisticsAllowed, subscribeCookieConsent } from "@/lib/cookie-consent";

type VaQueue = ((...args: unknown[]) => void) & { q?: unknown[] };

declare global {
  interface Window {
    va?: VaQueue;
    vaq?: unknown[][];
  }
}

function load() {
  if (document.querySelector(`script[src="${ANALYTICS_SCRIPT_SRC}"]`)) return;
  window.va =
    window.va ||
    function (...args: unknown[]) {
      (window.vaq = window.vaq || []).push(args);
    };
  // Re-checks the choice on every event, so "Necessary only" later stops
  // sending even though the script stays loaded until the next page load.
  window.va("beforeSend", (event: { url: string }) =>
    prepareAnalyticsEvent(event, statisticsAllowed()),
  );
  const script = document.createElement("script");
  script.src = ANALYTICS_SCRIPT_SRC;
  script.defer = true;
  document.head.appendChild(script);
}

/**
 * Loads cookieless visit statistics on the production site for every
 * visitor, unless they chose "Necessary only" on the cookie banner (or on
 * /cookies) or the browser sends Global Privacy Control.
 */
export function ConsentedAnalytics() {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_VERCEL_ENV !== "production") return;
    const check = () => {
      if (statisticsAllowed()) load();
    };
    check();
    return subscribeCookieConsent(check);
  }, []);

  return null;
}

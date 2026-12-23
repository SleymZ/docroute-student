/**
 * The visitor's cookie choice. DocRoute stores only strictly necessary
 * items. The one extra is cookieless visit statistics (owner decision
 * 2026-12-07): they run for everyone unless the visitor chose "Necessary
 * only" or the browser sends Global Privacy Control (`statisticsAllowed()`).
 * Any tool added later that sets cookies or stores data on the device must
 * check `hasOptionalConsent()` first and load only when it returns true.
 */

export type CookieConsent = "all" | "necessary";

export const COOKIE_CONSENT_STORAGE_KEY = "docroute-cookie-consent";
export const COOKIE_CONSENT_EVENT = "docroute-cookie-consent-change";

export function parseCookieConsent(value: string | null): CookieConsent | null {
  return value === "all" || value === "necessary" ? value : null;
}

export function readCookieConsent(): CookieConsent | null {
  if (typeof window === "undefined") return null;
  try {
    return parseCookieConsent(
      window.localStorage.getItem(COOKIE_CONSENT_STORAGE_KEY),
    );
  } catch {
    return memoryConsent;
  }
}

let memoryConsent: CookieConsent | null = null;

export function saveCookieConsent(consent: CookieConsent) {
  memoryConsent = consent;
  try {
    window.localStorage.setItem(COOKIE_CONSENT_STORAGE_KEY, consent);
  } catch {
    // Storage unavailable: the choice lasts for this visit only.
  }
  window.dispatchEvent(new Event(COOKIE_CONSENT_EVENT));
}

export function hasOptionalConsent() {
  return readCookieConsent() === "all";
}

/**
 * Cookieless visit statistics: on unless the visitor turned them off with
 * "Necessary only" or the browser asks sites not to share data (Global
 * Privacy Control).
 */
export function statisticsAllowed() {
  if (readCookieConsent() === "necessary") return false;
  try {
    const nav = window.navigator as Navigator & { globalPrivacyControl?: boolean };
    if (nav.globalPrivacyControl === true) return false;
  } catch {
    // No navigator: count as usual.
  }
  return true;
}

export function subscribeCookieConsent(onChange: () => void) {
  window.addEventListener(COOKIE_CONSENT_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(COOKIE_CONSENT_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

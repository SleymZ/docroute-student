"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";

import {
  readCookieConsent,
  saveCookieConsent,
  subscribeCookieConsent,
} from "@/lib/cookie-consent";

import styles from "./CookieNotice.module.css";

/**
 * Cookie choice shown until the visitor picks one. Both buttons have the
 * same weight, so refusing is as easy as accepting. The server renders
 * nothing, so the banner never flashes for someone who already chose.
 */
export function CookieNotice() {
  const chosen = useSyncExternalStore(
    subscribeCookieConsent,
    () => readCookieConsent() !== null,
    () => true,
  );

  if (chosen) return null;

  return (
    <aside
      className={styles.notice}
      aria-labelledby="cookie-notice-title"
      role="region"
    >
      <div className={styles.text}>
        <p id="cookie-notice-title" className={styles.title}>
          Cookies on DocRoute
        </p>
        <p className={styles.long}>
          We use only necessary cookies, to keep you signed in and remember
          your progress. To improve the site we count visits with anonymous
          statistics that use no cookies (Vercel Web Analytics); choose
          &ldquo;Necessary only&rdquo; to turn them off. No ads, no tracking
          across sites. <Link href="/cookies">Details and settings</Link>
        </p>
        {/* Phones: the same facts in one line, so the banner does not cover
            a third of the screen. */}
        <p className={styles.short}>
          Necessary cookies only, plus anonymous statistics without cookies.
          No ads. <Link href="/cookies">Details</Link>
        </p>
      </div>
      <div className={styles.buttons}>
        <button type="button" onClick={() => saveCookieConsent("necessary")}>
          Necessary only
        </button>
        <button type="button" onClick={() => saveCookieConsent("all")}>
          Accept all
        </button>
      </div>
    </aside>
  );
}

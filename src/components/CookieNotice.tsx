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
    <aside className={styles.notice} aria-label="Cookies on DocRoute" role="region" data-cookie-notice="">
      {/* One line, so it does not cover the timetable. The Cookies page
          explains both choices and lets people change them. */}
      <p className={styles.text}>
        Necessary cookies only, plus anonymous statistics without cookies. No ads. <Link href="/cookies">Details</Link>
      </p>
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

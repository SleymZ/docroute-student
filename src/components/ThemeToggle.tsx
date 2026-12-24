"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";

import {
  THEME_CHANGE_EVENT,
  THEME_STORAGE_KEY,
  type Theme,
  oppositeTheme,
  readStoredTheme,
  resolveTheme,
} from "@/lib/theme";

import styles from "./ThemeToggle.module.css";

const DARK_QUERY = "(prefers-color-scheme: dark)";

function subscribe(onChange: () => void) {
  const media = window.matchMedia(DARK_QUERY);

  media.addEventListener("change", onChange);
  window.addEventListener(THEME_CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);

  return () => {
    media.removeEventListener("change", onChange);
    window.removeEventListener(THEME_CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function getSnapshot(): Theme {
  const attribute = document.documentElement.dataset.theme;

  if (attribute === "light" || attribute === "dark") {
    return attribute;
  }

  return resolveTheme(
    readStoredTheme(window.localStorage),
    window.matchMedia(DARK_QUERY).matches,
  );
}

function getServerSnapshot(): Theme | null {
  return null;
}

function applyTheme(theme: Theme) {
  const root = document.documentElement;

  // The lights of the house go on once, when the page opens. The pictures of
  // the other theme must not start that over (OpenWindows.module.css).
  root.dataset.turned = "";
  root.dataset.theme = theme;

  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Storage can be blocked (private mode); the choice then lasts
    // until the page is reloaded.
  }

  window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
}

/** Day turns into evening: the old and the new page fade into each other,
 *  where the browser can do that and the visitor does not mind motion. */
function turn(theme: Theme) {
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (calm || typeof document.startViewTransition !== "function") {
    applyTheme(theme);
    return;
  }

  document.startViewTransition(async () => {
    applyTheme(theme);
    // The other half of the pictures was never loaded. Wait a moment for the
    // ones on the screen, so that the windows do not appear one by one.
    const seen = [...document.querySelectorAll<HTMLImageElement>("img[data-light]")].filter((image) => {
      const { top, bottom, width } = image.getBoundingClientRect();
      return width > 0 && bottom > 0 && top < window.innerHeight;
    });
    const ready = seen.map((image) => {
      image.loading = "eager";
      return image.decode().catch(() => undefined);
    });
    await Promise.race([Promise.all(ready), new Promise((done) => window.setTimeout(done, 900))]);
  });
}

export function ThemeToggle({ className }: { className?: string }) {
  const theme = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );

  const next = theme ? oppositeTheme(theme) : null;
  const label =
    next === "dark" ? "Switch to the dark theme" : next === "light" ? "Switch to the light theme" : "Switch colour theme";

  return (
    <button
      type="button"
      className={`${styles.toggle} ${className ?? ""}`}
      aria-label={label}
      title={label}
      onClick={() => turn(oppositeTheme(getSnapshot()))}
    >
      {/* Both icons are rendered and CSS shows the one for the theme the
          button switches to, so the server HTML already shows the right
          icon before React hydrates. */}
      <Sun
        size={17}
        strokeWidth={1.8}
        aria-hidden="true"
        className={styles.sun}
      />
      <Moon
        size={17}
        strokeWidth={1.8}
        aria-hidden="true"
        className={styles.moon}
      />
    </button>
  );
}

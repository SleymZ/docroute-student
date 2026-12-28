"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";

import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import styles from "./Header.module.css";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { ThemeToggle } from "./ThemeToggle";

const navigation = [
  { label: "Deadlines", href: "/deadlines" },
  { label: "Universities", href: "/explore" },
  { label: "Countries", href: "/countries" },
  { label: "Find my country", href: "/match" },
  { label: "Check my papers", href: "/check" },
];

/** The menu and the account link. On phones and tablets the links move into
 *  a panel behind one button, so the header stays one row. */
export function AuthNavigation() {
  const [signedIn, setSignedIn] = useState(false);
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;

    const supabase = createSupabaseBrowserClient();
    let active = true;
    void supabase.auth.getUser().then(({ data }) => {
      if (active) setSignedIn(Boolean(data.user));
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSignedIn(Boolean(session?.user));
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    function closeOutside(event: PointerEvent) {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) setOpen(false);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    }
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  const close = () => setOpen(false);

  return (
    <div className={styles.menu} ref={rootRef}>
      <div className={styles.panel} id={panelId} data-open={open || undefined}>
        <nav className={styles.navigation} aria-label="Main navigation">
          {navigation.map(({ label, href }) => (
            <Link key={href} href={href} className={styles.navLink} onClick={close}>
              {label}
            </Link>
          ))}
          {signedIn ? (
            <Link href="/my-route" className={styles.navLink} onClick={close}>
              My route
            </Link>
          ) : null}
        </nav>
        <div className={styles.actions}>
          <ThemeToggle className={styles.themeToggle} />
          {signedIn ? (
            <Link href="/account" className={styles.login} onClick={close}>
              My profile
            </Link>
          ) : (
            <Link href="/auth?mode=login" className={styles.login} onClick={close}>
              Log in
            </Link>
          )}
        </div>
      </div>
      <LanguageSwitcher compact />
      <button
        ref={buttonRef}
        type="button"
        className={styles.menuButton}
        // The word is hidden on narrow phones, so the button is also named.
        aria-label="Menu"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
        <span>Menu</span>
      </button>
    </div>
  );
}

"use client";

import { useState } from "react";
import { Check, Share2 } from "lucide-react";

import { useT } from "@/i18n/client";

import styles from "./Timetable.module.css";

/** Opens the phone's share sheet, or copies the link where there is none. */
export function ShareTimetable({ path, title }: { path: string; title: string }) {
  const t = useT();
  const [copied, setCopied] = useState(false);

  async function share() {
    const url = new URL(path, window.location.origin).toString();
    if (typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ title: t(title), url });
        return;
      } catch (error) {
        // Closed without choosing: nothing to do. Anything else: copy.
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt(t("Copy this link"), url);
    }
  }

  return (
    <button type="button" className={styles.secondary} onClick={() => void share()}>
      {copied ? <Check size={18} aria-hidden="true" /> : <Share2 size={18} aria-hidden="true" />}
      <span aria-live="polite">{copied ? "Link copied" : "Share"}</span>
    </button>
  );
}

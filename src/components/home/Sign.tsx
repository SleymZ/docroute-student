"use client";

import type { ReactNode } from "react";
import { useLinkStatus } from "next/link";

import styles from "./Street.module.css";

/** The word under a window. It turns into an enamel plate when the window is
 *  chosen, and already at the click, while the plan is being counted. */
export function Sign({ current, children }: { current: boolean; children: ReactNode }) {
  const { pending } = useLinkStatus();
  return (
    <span className={styles.label} data-on={current || pending || undefined}>
      {children}
    </span>
  );
}

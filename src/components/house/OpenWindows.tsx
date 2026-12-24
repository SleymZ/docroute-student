import Link from "next/link";
import type { CSSProperties } from "react";

import type { Locale } from "@/i18n/config";
import type { FacultyDeadline } from "@/lib/deadline-list";
import { flatAt, unlitAt } from "@/lib/house";
import { daysText, shortDay } from "@/lib/timetable-format";

import { HouseWindow } from "./HouseWindow";
import house from "./House.module.css";
import styles from "./OpenWindows.module.css";

/** Windows on one floor of the house on a wide screen. */
export const FLOOR = 14;

/**
 * Floors of the house. Every lit window is a faculty whose last day to
 * apply has not passed, the soonest first; its plate says where and until
 * when. A floor that is not full is filled up with unlit windows.
 */
export function OpenWindows({
  rows,
  start,
  floors,
  locale,
  label,
}: {
  /** All open deadlines, soonest first (upcomingFacultyDeadlines). */
  rows: readonly FacultyDeadline[];
  /** The first of them on these floors. */
  start: number;
  floors: number;
  locale: Locale;
  label: string;
}) {
  const bays = FLOOR * floors;
  const lit = rows.slice(start, start + bays);
  return (
    <ul className={styles.floors} data-floors={floors} aria-label={label}>
      {lit.map((row, index) => (
        <li key={row.key} className={styles.bay} style={{ "--i": start + index } as CSSProperties}>
          {/* Forty links at once: load a page only when it is opened. */}
          <Link href={row.universityHref} prefetch={false} className={styles.link}>
            <HouseWindow set="house" name={flatAt(start + index)} sizes="(max-width: 1099px) 96px, 7vw" className={styles.lamp} />
            <span className={`${house.plate} ${styles.plate}`}>
              <span>{row.city}</span>
              <b translate="no">{shortDay(row.deadline, locale)}</b>
            </span>
            <span className={styles.note}>
              <strong translate="no">{row.universityName}</strong>
              <span>{row.category}</span>
              <span translate="no">{daysText(row.daysLeft, locale)}</span>
            </span>
          </Link>
        </li>
      ))}
      {Array.from({ length: Math.max(0, bays - lit.length) }, (_, index) => (
        <li key={`unlit-${index}`} className={styles.bay} aria-hidden="true" data-unlit="">
          <HouseWindow set="closed" name={unlitAt(index)} sizes="(max-width: 1099px) 96px, 7vw" />
        </li>
      ))}
    </ul>
  );
}

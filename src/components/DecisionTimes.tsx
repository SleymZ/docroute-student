import type { CSSProperties } from "react";
import Image from "next/image";

import type { Locale } from "@/i18n/config";
import { decisionTimes, longestDecision } from "@/lib/decision-times";
import { flagSrc } from "@/lib/flags";
import { daysText, fullDay } from "@/lib/timetable-format";

import styles from "./DecisionTimes.module.css";

/** Days one small window of the chart stands for. */
const DAYS_A_WINDOW = 10;

/** Why the dates matter: the longest decision time of each authority, as
 *  lit windows in a row. */
export function DecisionTimes({ locale }: { locale: Locale }) {
  return (
    <div className={styles.waiting} style={{ "--most": longestDecision / DAYS_A_WINDOW } as CSSProperties}>
      {decisionTimes.map((country) => (
        <table key={country.code} className={styles.chart}>
          <caption>
            <Image src={flagSrc(country.code)} alt="" width={28} height={21} unoptimized />
            <span>{country.name}</span>
          </caption>
          <thead className="sr-only">
            <tr>
              <th scope="col">What for</th>
              <th scope="col">Days to decide</th>
            </tr>
          </thead>
          <tbody>
            {country.times.map((time) => (
              <tr key={time.id}>
                <th scope="row">{time.label}</th>
                <td>
                  <span className={styles.lights} style={{ "--n": time.days / DAYS_A_WINDOW } as CSSProperties} aria-hidden="true" />
                  <span className={styles.value} translate="no">
                    {daysText(time.days, locale)}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={2}>
                <a href={country.source.url} target="_blank" rel="noreferrer">
                  {country.source.publisher}
                </a>
                , <span>checked</span> <span translate="no">{fullDay(country.source.checkedAt, locale)}</span>
              </td>
            </tr>
          </tfoot>
        </table>
      ))}
    </div>
  );
}

import Image from "next/image";
import Link from "next/link";
import { Fragment } from "react";

import house from "@/components/house/House.module.css";
import { regionName } from "@/data/region-names";
import type { Locale } from "@/i18n/config";
import type { FacultyDeadline } from "@/lib/deadline-list";
import { flagSrc } from "@/lib/flags";
import { daysText, shortDay } from "@/lib/timetable-format";

import styles from "./ClosingList.module.css";

/** Every name is its own piece of text, so it is translated on its own. */
function Names({ names }: { names: readonly string[] }) {
  return names.map((name, index) => (
    <Fragment key={name}>
      {index > 0 ? ", " : null}
      <span>{name}</span>
    </Fragment>
  ));
}

/** Faculties by their last day to apply, with everything one needs to tell
 *  whether it is worth opening the page. */
export function ClosingList({
  rows,
  locale,
  country = true,
}: {
  rows: readonly FacultyDeadline[];
  locale: Locale;
  /** Name the country, where the page is not about one. */
  country?: boolean;
}) {
  return (
    <ul className={styles.list}>
      {rows.map((row) => (
        <li key={row.key}>
          <p className={`${house.plate} ${styles.last}`} translate="no">
            <b>{shortDay(row.deadline, locale)}</b>
            <small>{daysText(row.daysLeft, locale)}</small>
          </p>
          <div>
            <h3 translate="no">
              <Link href={row.universityHref}>{row.universityName}</Link>
            </h3>
            {country ? (
              <p className={styles.quiet}>
                <Image src={flagSrc(row.countryCode)} alt="" width={20} height={15} unoptimized />
                <span>{regionName(row.countryCode)}</span>, <span>{row.city}</span>
              </p>
            ) : (
              <p className={styles.quiet}>
                <span>{row.city}</span>, <span translate="no">{row.faculty}</span>
              </p>
            )}
            <p>
              <Names names={row.programmes} />
            </p>
            <p className={styles.quiet}>Taught in {row.languages.join(", ")}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

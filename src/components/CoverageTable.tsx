import Image from "next/image";
import Link from "next/link";

import { countryHref } from "@/lib/country-list";
import { coverageNames, coveragePurposes, type CoverageLevel, type CoveragePurpose, type CoverageRow } from "@/lib/coverage";
import { flagSrc } from "@/lib/flags";
import { purposeHref } from "@/lib/purpose-href";

import styles from "./CoverageTable.module.css";

const purposeNames: Record<CoveragePurpose, string> = {
  study: "Study",
  work: "Work",
  family: "Family",
  business: "Business",
};

/** The sign of a level: a lit window, a dark window or a dash. */
export function CoverageSign({ level }: { level: CoverageLevel }) {
  return (
    <span className={styles.level} data-level={level}>
      <span>{coverageNames[level]}</span>
    </span>
  );
}

/** What is checked in each country, without rounding up. Every sign leads to
 *  its plan. `universities` adds how many the directory has there. */
export function CoverageTable({
  rows,
  universities,
}: {
  rows: readonly CoverageRow[];
  universities?: Readonly<Record<string, number>>;
}) {
  return (
    <div className={styles.wrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">Country</th>
            {coveragePurposes.map((purpose) => (
              <th key={purpose} scope="col">
                {purposeNames[purpose]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.code}>
              <th scope="row">
                <Link href={countryHref(row.code)}>
                  <Image src={flagSrc(row.code)} alt="" width={26} height={19} unoptimized />
                  <span>{row.name}</span>
                </Link>
                {universities?.[row.code] || row.programmes ? (
                  <span className={styles.count}>
                    {universities?.[row.code] ? (
                      <span>
                        <span>Universities:</span> <span translate="no">{universities[row.code]}</span>
                      </span>
                    ) : null}
                    {row.programmes ? (
                      <span>
                        <span>Programmes:</span> <span translate="no">{row.programmes}</span>
                      </span>
                    ) : null}
                  </span>
                ) : null}
              </th>
              {coveragePurposes.map((purpose) => {
                const href = purposeHref(row.code, purpose, row.name);
                const sign = <CoverageSign level={row.levels[purpose]} />;
                return (
                  <td key={purpose}>
                    {!href ? (
                      sign
                    ) : href.startsWith("http") ? (
                      <a href={href} target="_blank" rel="noreferrer">
                        {sign}
                      </a>
                    ) : (
                      <Link href={href}>{sign}</Link>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

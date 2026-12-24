import Image from "next/image";
import Link from "next/link";

import { countryHref } from "@/lib/country-list";
import { coverageNames, coveragePurposes, type CoverageLevel, type CoveragePurpose, type CoverageRow } from "@/lib/coverage";
import { flagSrc } from "@/lib/flags";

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

/** What is checked in each country, without rounding up. `universities`
 *  adds how many universities the directory has there. */
export function CoverageTable({
  rows,
  universities,
}: {
  rows: readonly CoverageRow[];
  universities?: Readonly<Record<string, number>>;
}) {
  return (
    <div className={styles.wrap}>
      {/* Phones show the signs alone, so they need the key. */}
      <div className={styles.legend} aria-hidden="true">
        {(Object.keys(coverageNames) as CoverageLevel[]).map((level) => (
          <CoverageSign key={level} level={level} />
        ))}
      </div>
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
              {coveragePurposes.map((purpose) => (
                <td key={purpose}>
                  <CoverageSign level={row.levels[purpose]} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

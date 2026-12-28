import Image from "next/image";
import Link from "next/link";

import { flagSrc } from "@/lib/flags";

import styles from "./CountryIndex.module.css";

/** Countries by name, each with how many universities we list there. */
export function CountryIndex({
  countries,
}: {
  countries: ReadonlyArray<{ code: string; name: string; href: string; universities: number }>;
}) {
  return (
    <ul className={styles.list}>
      {countries.map((country) => (
        <li key={country.code}>
          <Link href={country.href}>
            <Image src={flagSrc(country.code)} alt="" width={24} height={18} unoptimized />
            <span>{country.name}</span>
            <small translate="no">{country.universities}</small>
          </Link>
        </li>
      ))}
    </ul>
  );
}

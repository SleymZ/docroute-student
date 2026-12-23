import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";

import { universityPhotos } from "@/data/university-photos";
import { verifiedPrograms } from "@/data/verified-programs";
import { LOCALE_TAGS, type Locale } from "@/i18n/config";
import { countryHref, countryPages, findCountryPage, purposeRoute, type CountryPurpose } from "@/lib/country-list";
import { upcomingFacultyDeadlines } from "@/lib/deadline-list";
import { flagSrc } from "@/lib/flags";

import styles from "./HomeBrowse.module.css";

// Owner decision 2026-12-06 (mockup "Variant 4 B", like Airbnb): under the
// search bar, the soonest deadlines as picture cards, the countries with a
// checked route, and the numbers. Everything comes from the verified data.

// Simple city skylines, drawn in the card's own colour (no photos).
const skylines = [
  "M0 190v-50h30v-8h10v8h20v-34h12v-12h6v12h12v34h18v-16h14v16h30v-12h10v12h38v50Z",
  "M0 190v-40h20v-18l8-22 8 22v18h18v-30l6-24 6 24v30h20v-14h16v-28l10-30 10 30v28h16v14h20v-24l8-20 8 20v24h26v40Z",
  "M0 190v-36h26v-30h40v-18h20v18h26v-44l12-16 12 16v44h20v30h44v36Z",
  "M0 190v-44h24v-20h30v20h22v-36l14-20 14 20v36h26v-26h30v26h40v44Z",
];

function dateFormat(locale: Locale) {
  const tag = locale === "en" ? "en-GB" : LOCALE_TAGS[locale];
  return (iso: string) =>
    new Intl.DateTimeFormat(tag, { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" }).format(
      new Date(`${iso}T00:00:00Z`),
    );
}

export function HomeUniversities({ today, locale }: { today: string; locale: Locale }) {
  // One card per university (its soonest deadline), so no photo repeats.
  const seen = new Set<string>();
  const rows = upcomingFacultyDeadlines(verifiedPrograms, today)
    .filter((row) => !seen.has(row.universityId) && seen.add(row.universityId))
    .slice(0, 4);
  if (!rows.length) return null;
  const dateOf = dateFormat(locale);

  return (
    <section className={styles.section} aria-labelledby="home-soonest">
      <div className={styles.heading}>
        <div>
          <h2 id="home-soonest">Applications that close soonest</h2>
          <p>Checked on each faculty&apos;s official page. No account needed.</p>
        </div>
        <Link href="/deadlines" className={styles.more}>
          All deadlines
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </div>
      <ul className={styles.cards}>
        {rows.map((row, index) => {
          const photo = universityPhotos[row.universityId];
          return (
            <li key={row.key} className={styles.item}>
              <Link href={row.universityHref} className={styles.card}>
                <span className={`${styles.picture} ${styles[`art${index % 4}`]}`}>
                  <span className={styles.tag}>
                    <ShieldCheck size={13} aria-hidden="true" />
                    Checked route
                  </span>
                  {photo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={photo.src} alt="" loading="lazy" decoding="async" className={styles.photo} />
                  ) : (
                    <svg viewBox="0 0 200 190" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
                      <circle cx="150" cy="60" r="20" className={styles.sun} />
                      <path d={skylines[index % skylines.length]} />
                    </svg>
                  )}
                </span>
                <strong>{row.universityName}</strong>
                <span className={styles.meta}>
                  <Image src={flagSrc(row.countryCode.toLowerCase())} alt="" width={18} height={13} unoptimized />
                  <span>{row.category}</span> · <span>{row.city}</span>
                </span>
                <span className={styles.when}>
                  <b>{dateOf(row.deadline)}</b> · <em>{row.daysLeft} days left</em>
                </span>
              </Link>
              {/* The licences ask for the author, the licence and a link. */}
              {photo ? (
                <a href={photo.page} className={styles.credit} target="_blank" rel="noreferrer">
                  <span>Photo:</span>{" "}
                  <span translate="no">{`${photo.author}, ${photo.license}, Wikimedia Commons`}</span>
                </a>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const purposes: CountryPurpose[] = ["work", "family", "business"];
// The two study countries lead, as everywhere on the site.
const leading = ["SK", "CZ"];
const byLead = (a: string, b: string) =>
  (leading.indexOf(a) + 1 || 99) - (leading.indexOf(b) + 1 || 99) || a.localeCompare(b);

export function HomeCountries() {
  const study = new Set(verifiedPrograms.map((program) => program.countryCode));
  const others = countryPages
    .map((page) => page.code)
    .filter((code) => purposes.every((purpose) => purposeRoute(code, purpose).coverage === "verified"));
  const codes = [...new Set([...study, ...others])].sort(byLead);

  return (
    <section className={styles.section} aria-labelledby="home-countries">
      <div className={styles.heading}>
        <div>
          <h2 id="home-countries">Countries with a checked route</h2>
          <p>Other countries in Europe: official links for every step.</p>
        </div>
      </div>
      <ul className={styles.pills}>
        {codes.map((code) => (
          <li key={code}>
            <Link href={countryHref(code)} className={styles.pill}>
              <Image src={flagSrc(code.toLowerCase())} alt="" width={28} height={20} unoptimized />
              <span>{findCountryPage(code)?.name ?? code}</span>
              <small>{study.has(code) ? "every goal" : "work, family and business"}</small>
            </Link>
          </li>
        ))}
        <li>
          <Link href="/countries" className={`${styles.pill} ${styles.pillMore}`}>
            Other countries
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </li>
      </ul>
    </section>
  );
}

export function HomePlanBanner({ today }: { today: string }) {
  const deadlines = upcomingFacultyDeadlines(verifiedPrograms, today).length;
  const universities = new Set(verifiedPrograms.map((program) => program.universityId)).size;
  return (
    <section className={styles.banner} aria-labelledby="home-plan">
      <div className={styles.bannerText}>
        <h2 id="home-plan">One page instead of ten official websites</h2>
        <p>Every step with its deadline, a link to the official page and the date it was checked. Free, no ads.</p>
        <a href="#route-builder" className={styles.bannerButton}>
          Build my route
        </a>
      </div>
      <ul className={styles.numbers} aria-label="DocRoute in numbers">
        <li>
          <strong>{verifiedPrograms.length}</strong>
          <span>verified programmes</span>
        </li>
        <li>
          <strong>{universities}</strong>
          <span>universities in Slovakia and Czechia</span>
        </li>
        <li>
          <strong>{deadlines}</strong>
          <span>open application deadlines</span>
        </li>
      </ul>
    </section>
  );
}

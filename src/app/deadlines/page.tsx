import { Fragment } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

import { Header } from "@/components/Header";
import page from "@/components/page/Page.module.css";
import { PageHead } from "@/components/page/PageHead";
import { verifiedPrograms } from "@/data/verified-programs";
import { LOCALE_TAGS, type Locale } from "@/i18n/config";
import { getLocale, prepareServerLocale } from "@/i18n/server";
import { getAdmissionDate } from "@/lib/admission-date";
import {
  DEADLINE_FIELDS,
  filterDeadlines,
  monthKey,
  upcomingFacultyDeadlines,
  type FacultyDeadline,
} from "@/lib/deadline-list";
import { flagSrc } from "@/lib/flags";
import { pageMetadata } from "@/lib/page-metadata";
import { daysText, fullDay, shortDay } from "@/lib/timetable-format";

import styles from "./Deadlines.module.css";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata({
    path: "/deadlines",
    title: "University application deadlines 2027/28 in Slovakia, Czechia, the Netherlands, Austria and Germany",
    description:
      "Verified 2027/28 application deadlines for bachelor's and long-cycle programmes in Slovakia, Czechia, the Netherlands, Austria and Germany (computer science, medicine, law, economics), with days left, fees and the official page for each faculty.",
  });
}

const COUNTRY_NAMES: Record<string, string> = {
  SK: "Slovakia",
  CZ: "Czechia",
  NL: "Netherlands",
  AT: "Austria",
  DE: "Germany",
};
const FIELD_SLUGS: Record<string, (typeof DEADLINE_FIELDS)[number]> = {
  cs: "Computer Science",
  medicine: "Medicine",
  law: "Law",
  economics: "Economics & Business",
};

type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** A last day this close gets an enamel plate, later ones are plain text. */
const SOON = 31;

function one(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function filterHref(country: string | null, field: string | null) {
  const params = new URLSearchParams();
  if (country) params.set("country", country.toLowerCase());
  if (field) params.set("field", field);
  const query = params.toString();
  return query ? `/deadlines?${query}` : "/deadlines";
}

/** The timetable for this country and field: the papers after admission. */
function timetableHref(row: FacultyDeadline) {
  const field = Object.entries(FIELD_SLUGS).find(([, name]) => name === row.category)?.[0];
  return `/?${new URLSearchParams({ to: row.countryCode, for: "study", ...(field ? { field } : {}) })}`;
}

function Row({ row, locale }: { row: FacultyDeadline; locale: Locale }) {
  return (
    <li className={styles.row}>
      <p className={styles.date} data-soon={row.daysLeft <= SOON || undefined} translate="no">
        <b>{shortDay(row.deadline, locale)}</b>
        <span>{daysText(row.daysLeft, locale)}</span>
      </p>
      <div className={styles.what}>
        <h3 translate="no">
          <Link href={row.universityHref}>{row.universityName}</Link>
        </h3>
        <p className={styles.place}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={flagSrc(row.countryCode)} alt="" width={20} height={15} />
          <span>{COUNTRY_NAMES[row.countryCode]}</span>, <span>{row.city}</span>, <span>{row.faculty}</span>
        </p>
        <p className={styles.programmes}>
          {row.programmes.map((name, index) => (
            <Fragment key={name}>
              {index > 0 ? ", " : null}
              <span>{name}</span>
            </Fragment>
          ))}
        </p>
        <ul className={styles.facts}>
          <li>{row.category}</li>
          <li>Taught in {row.languages.join(", ")}</li>
          {/* The label is its own text so it is translated even when the
              fee itself is an English phrase. */}
          {row.fee ? (
            <li>
              Application fee: <span>{row.fee}</span>
            </li>
          ) : null}
          {row.laterRound ? <li>Later round</li> : null}
          {row.nextRound ? (
            <li>
              Next round until <span translate="no">{shortDay(row.nextRound, locale)}</span>
            </li>
          ) : null}
        </ul>
      </div>
      <div className={styles.links}>
        <Link href={timetableHref(row)}>Dates for the other papers</Link>
        <a href={row.applicationUrl} target="_blank" rel="noopener noreferrer">
          Official page <ArrowUpRight size={15} aria-hidden="true" />
        </a>
        <small>
          <span>checked</span> <span translate="no">{fullDay(row.checkedAt, locale)}</span>
        </small>
      </div>
    </li>
  );
}

export default async function DeadlinesPage({ searchParams }: PageProps) {
  await prepareServerLocale();
  const query = await searchParams;
  const countryParam = one(query.country)?.toUpperCase() ?? null;
  const country = countryParam && COUNTRY_NAMES[countryParam] ? countryParam : null;
  const fieldParam = one(query.field) ?? null;
  const field = fieldParam && FIELD_SLUGS[fieldParam] ? fieldParam : null;

  const locale = await getLocale();
  // English dates read "21 Feb", like the rest of the site.
  const tag = locale === "en" ? "en-GB" : LOCALE_TAGS[locale];
  const today = getAdmissionDate();
  const all = upcomingFacultyDeadlines(verifiedPrograms, today);
  const rows = filterDeadlines(all, country, field ? FIELD_SLUGS[field] : null);
  const programmeCount = all.reduce((sum, row) => sum + row.programmes.length, 0);
  const months = [...new Set(rows.map((row) => monthKey(row.deadline)))];
  // Russian adds "г." to a year; dates on the site go without it.
  const monthName = (month: string) =>
    new Intl.DateTimeFormat(tag, { timeZone: "UTC", month: "long", year: "numeric" })
      .format(new Date(`${month}-01T00:00:00Z`))
      .replace(/\s?г\.$/, "");

  return (
    <main>
      <Header />
      <PageHead thing="entrance">
        <h1>Application deadlines for autumn 2027</h1>
        <p>
          {programmeCount} programmes in Slovakia, Czechia, the Netherlands, Austria and Germany. We read each last day on
          the faculty&apos;s own page. The university decides, so open its page before you apply.
        </p>
      </PageHead>
      <div className={`page-container ${page.page}`}>
        <nav className={page.filters} aria-label="Filter deadlines">
          <div>
            <Link href={filterHref(null, field)} aria-current={!country ? "page" : undefined} scroll={false}>
              All countries
            </Link>
            {Object.entries(COUNTRY_NAMES).map(([code, name]) => (
              <Link key={code} href={filterHref(code, field)} aria-current={country === code ? "page" : undefined} scroll={false}>
                {name}
              </Link>
            ))}
          </div>
          <div>
            <Link href={filterHref(country, null)} aria-current={!field ? "page" : undefined} scroll={false}>
              All fields
            </Link>
            {Object.entries(FIELD_SLUGS).map(([slug, name]) => (
              <Link key={slug} href={filterHref(country, slug)} aria-current={field === slug ? "page" : undefined} scroll={false}>
                {name}
              </Link>
            ))}
          </div>
        </nav>

        {rows.some((row) => row.daysLeft <= SOON) ? (
          <p className={page.lead}>A blue plate means that the last day is less than a month away.</p>
        ) : null}

        {rows.length === 0 ? (
          <p className={page.lead}>No open deadlines for this filter. Try another country or field.</p>
        ) : (
          months.map((month) => (
            <section key={month} className={styles.month}>
              <h2 translate="no">{monthName(month)}</h2>
              <ul className={page.rows}>
                {rows
                  .filter((row) => monthKey(row.deadline) === month)
                  .map((row) => (
                    <Row key={row.key} row={row} locale={locale} />
                  ))}
              </ul>
            </section>
          ))
        )}

        <section className={page.next}>
          <div>
            <h2>After the admission letter</h2>
            <p>
              Without an EU passport you also need a residence permit, and the decision can take 60 to 90 days. See when each
              paper has to be ready.
            </p>
          </div>
          <Link href={`/?for=study${country ? `&to=${country}` : ""}`} className="primary-button">
            Make my timetable
          </Link>
        </section>
      </div>
    </main>
  );
}

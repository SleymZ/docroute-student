import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, CalendarClock, Check, Link2, ShieldCheck } from "lucide-react";

import { verifiedPrograms } from "@/data/verified-programs";
import { LOCALE_TAGS, type Locale } from "@/i18n/config";
import { countryPages, findCountryPage, purposeRoute, type CountryPurpose } from "@/lib/country-list";
import { upcomingFacultyDeadlines } from "@/lib/deadline-list";
import { flagSrc } from "@/lib/flags";

import { czechiaResidenceRules } from "@/data/czechia-residence";
import { slovakiaResidenceRules } from "@/data/slovakia-residence";

import { MapArt } from "./PhoneHero";
import styles from "./RoutePreview.module.css";

// Owner decision 2026-12-06 ("option 3"): on /home the big map gives way
// to a real example of a route, and the map moves down to "Where routes
// exist". The example is live data: the University of Žilina's Computer
// Science faculty while its deadline is open, else the soonest one.
const EXAMPLE_UNIVERSITY = "b8b5a2e3a15148e5b4a1";

function dateFormat(locale: Locale) {
  const tag = locale === "en" ? "en-GB" : LOCALE_TAGS[locale];
  return (iso: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(tag, { timeZone: "UTC", ...options }).format(new Date(`${iso}T00:00:00Z`));
}

function RoutePreview({ today, locale }: { today: string; locale: Locale }) {
  const rows = upcomingFacultyDeadlines(verifiedPrograms, today);
  const row =
    rows.find((item) => item.universityId === EXAMPLE_UNIVERSITY && item.category === "Computer Science") ?? rows[0];
  if (!row) return null;
  const dateOf = dateFormat(locale);
  const country = findCountryPage(row.countryCode)?.name ?? row.countryCode;
  // Longest legal time for the residence decision, from the residence data.
  const decisionDays =
    row.countryCode === "SK"
      ? slovakiaResidenceRules.processingTimeDays
      : row.countryCode === "CZ"
        ? czechiaResidenceRules.study.processingDays
        : null;
  const workHours = row.countryCode === "SK" ? slovakiaResidenceRules.universityStudentWorkHoursPerMonth : null;

  return (
    <figure className={styles.preview} aria-label="Example route">
      <div className={styles.stageArea}>
        <span className={styles.glow} aria-hidden="true" />
        <div className={styles.device}>
          <span className={styles.notch} aria-hidden="true" />
          <p className={styles.verified}>
            <ShieldCheck size={13} aria-hidden="true" />
            Checked route
          </p>
          <p className={styles.title}>{row.universityName}</p>
          <p className={styles.subtitle}>
            {/* Separate spans: each name is looked up in the catalog on its own. */}
            <span>{country}</span> · <span>{row.programmes[0]}</span>
          </p>
          <span className={styles.progress} aria-hidden="true">
            <i data-on="" />
            <i />
            <i />
            <i />
          </span>

          <p className={styles.stage}>
            <b>1</b> Application
          </p>
          <div className={`${styles.step} ${styles.stepActive}`}>
            <strong>Submit the application</strong>
            <span>
              <b>{dateOf(row.deadline, { day: "numeric", month: "long", year: "numeric" })}</b>
              {" · "}
              <em>{row.daysLeft} days left</em>
            </span>
            <a href={row.applicationUrl} target="_blank" rel="noreferrer">
              Official page
              <ArrowUpRight size={13} aria-hidden="true" />
            </a>
          </div>
          {row.fee ? (
            <div className={styles.step}>
              <strong>Application fee: {row.fee}</strong>
              <span>Taught in {row.languages.join(", ")}</span>
            </div>
          ) : null}

          <p className={styles.stage}>
            <b>2</b> Documents
          </p>
          <p className={styles.stage}>
            <b>3</b> Residence permit
            {decisionDays ? <span className={styles.stageNote}>decision in up to {decisionDays} days</span> : null}
          </p>
          <p className={styles.stage}>
            <b>4</b> After arrival
            {workHours ? <span className={styles.stageNote}>work up to {workHours} h a month</span> : null}
          </p>
        </div>
        <span className={`${styles.badge} ${styles.badgeSource}`}>
          <ShieldCheck size={14} aria-hidden="true" />
          Source: the faculty&apos;s own page
        </span>
        <span className={`${styles.badge} ${styles.badgeChecked}`}>
          Checked {dateOf(row.checkedAt, { day: "numeric", month: "short", year: "numeric" })}
        </span>
        <span className={`${styles.badge} ${styles.badgeFree}`}>Free, no ads</span>
      </div>
    </figure>
  );
}

/** "What you get": what the form leads to, beside a real example route. */
export function HomeWhatYouGet({ today, locale }: { today: string; locale: Locale }) {
  return (
    <section className={styles.what} aria-labelledby="home-what">
      <div className={styles.whatText}>
        <p className={styles.eyebrow}>Example route</p>
        <h2 id="home-what">This is what you get after the form</h2>
        <p className={styles.whatLead}>
          One plan from the application to the residence permit, built from the official pages of the university,
          the embassy and the immigration office.
        </p>
        <ul className={styles.features}>
          <li>
            <CalendarClock size={18} aria-hidden="true" />
            <span>Each step with its deadline and the days left</span>
          </li>
          <li>
            <Link2 size={18} aria-hidden="true" />
            <span>A link to the official page for every rule</span>
          </li>
          <li>
            <ShieldCheck size={18} aria-hidden="true" />
            <span>The date each source was last checked</span>
          </li>
          <li>
            <Check size={18} aria-hidden="true" />
            <span>Free, no ads</span>
          </li>
        </ul>
        <a href="#route-builder" className={styles.whatButton}>
          Build my route
          <ArrowRight size={16} aria-hidden="true" />
        </a>
      </div>
      <RoutePreview today={today} locale={locale} />
    </section>
  );
}

const purposes: CountryPurpose[] = ["work", "family", "business"];

// The two study countries lead every list, as everywhere on the site.
const leading = ["SK", "CZ"];
const byLead = (a: string, b: string) =>
  (leading.indexOf(a) + 1 || 99) - (leading.indexOf(b) + 1 || 99) || a.localeCompare(b);

function Flags({ codes }: { codes: string[] }) {
  return (
    <ul className={styles.flags}>
      {[...codes].sort(byLead).map((code) => (
        <li key={code}>
          <Image src={flagSrc(code.toLowerCase())} alt="" width={22} height={16} unoptimized />
          <span>{findCountryPage(code)?.name ?? code}</span>
        </li>
      ))}
    </ul>
  );
}

/** "Where routes exist": the map (moved down from the hero) and the
 *  countries with a checked route, computed from the data. */
export function HomeCoverage() {
  const study = [...new Set(verifiedPrograms.map((program) => program.countryCode))].filter(Boolean);
  const others = countryPages
    .map((page) => page.code)
    .filter((code) => purposes.every((purpose) => purposeRoute(code, purpose).coverage === "verified"));

  return (
    <section className={styles.coverage} aria-labelledby="home-coverage">
      <Link href="/countries" className={styles.coverageMap} aria-label="Countries on DocRoute">
        <MapArt />
      </Link>
      <div className={styles.coverageText}>
        <h2 id="home-coverage">Where routes exist</h2>
        <div>
          <p className={styles.group}>Study</p>
          <Flags codes={study} />
        </div>
        <div>
          <p className={styles.group}>Work, family and business</p>
          <Flags codes={others} />
        </div>
        <p className={styles.note}>The other EU countries: official links for every step.</p>
        <Link href="/countries" className={styles.more}>
          All countries
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}

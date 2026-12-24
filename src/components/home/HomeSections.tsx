import type { CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";

import { HouseWindow } from "@/components/house/HouseWindow";
import type { Locale } from "@/i18n/config";
import { countryHref } from "@/lib/country-list";
import { checkedCoverage, coverageNames, coveragePurposes, type CoverageLevel, type CoveragePurpose } from "@/lib/coverage";
import { decisionTimes, longestDecision } from "@/lib/decision-times";
import { flagSrc } from "@/lib/flags";
import { flatAt, paint, unlitAt } from "@/lib/house";
import { daysText, fullDay } from "@/lib/timetable-format";

import styles from "./HomeSections.module.css";

/** Days one small window of the chart stands for. */
const DAYS_A_WINDOW = 10;

/** Why the dates matter: the longest decision time of each authority, as
 *  lit windows in a row. */
export function HomeDecisionTimes({ locale }: { locale: Locale }) {
  return (
    <section className={styles.section} aria-labelledby="home-waiting">
      <div className={styles.heading}>
        <h2 id="home-waiting">How long you may wait for an answer</h2>
        <p>
          The longest time each authority has to decide. Your papers must be in at least this many days before you move. One
          window is ten days.
        </p>
      </div>
      <div
        className={styles.waiting}
        style={{ "--most": longestDecision / DAYS_A_WINDOW } as CSSProperties}
      >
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
    </section>
  );
}

const purposeNames: Record<CoveragePurpose, string> = {
  study: "Study",
  work: "Work",
  family: "Family",
  business: "Business",
};

/** Countries with a roof of their own (design/house/house.py --set gables). */
const gables: ReadonlySet<string> = new Set(["SK", "CZ", "AT", "DE", "CH", "PL", "NL"]);

/** What a window of the street shows for each level: a lit flat, a blind
 *  halfway down, a dark window. */
function levelWindow(level: CoverageLevel, index: number) {
  if (level === "dates") return { set: "house", name: flatAt(index) } as const;
  if (level === "steps") return { set: "house", name: "07" } as const;
  return { set: "closed", name: unlitAt(index) } as const;
}

/** What the site knows about each country, without rounding up: a street
 *  with one house per country and one window per reason to move. */
export function HomeStreet() {
  const rows = checkedCoverage();
  return (
    <section className={styles.street} aria-labelledby="home-coverage">
      <div className={styles.streetHead}>
        <div className={styles.heading}>
          <h2 id="home-coverage">What we have checked</h2>
          <p>
            Every house is a country and every window a reason to move. Exact dates need an official decision time, so
            they exist where the authority publishes one.
          </p>
        </div>
        <ul className={styles.legend} aria-hidden="true">
          {(Object.keys(coverageNames) as CoverageLevel[]).map((level) => (
            <li key={level}>
              <HouseWindow {...levelWindow(level, 0)} sizes="40px" />
              <span>{coverageNames[level]}</span>
            </li>
          ))}
        </ul>
      </div>
      <ul className={styles.houses}>
        {rows.map((row, at) => (
          <li key={row.code} className={styles.front} style={paint(row.code)} data-house={row.code}>
            {gables.has(row.code) ? (
              <div className={styles.roof} aria-hidden="true">
                <span className="painted" />
                <HouseWindow set="gable" name={row.code.toLowerCase()} sizes="(max-width: 1000px) 214px, 15vw" />
              </div>
            ) : null}
            <div className={`painted ${styles.facade}`}>
              <h3>
                <Link href={countryHref(row.code)}>
                  <Image src={flagSrc(row.code)} alt="" width={24} height={18} unoptimized />
                  <span>{row.name}</span>
                </Link>
              </h3>
              <ul>
                {coveragePurposes.map((purpose, floor) => (
                  <li key={purpose} data-level={row.levels[purpose]}>
                    <HouseWindow {...levelWindow(row.levels[purpose], at * 4 + floor)} sizes="110px" />
                    <span>{purposeNames[purpose]}</span>
                    <span className="sr-only">{coverageNames[row.levels[purpose]]}</span>
                  </li>
                ))}
              </ul>
            </div>
          </li>
        ))}
      </ul>
      <div className={styles.streetFoot}>
        <div>
          <h3>Not sure which country?</h3>
          <p>
            Answer five short questions about your passport, languages and how you like to live. You get three EU countries:
            the easiest to move to, the one that fits your life, and the best of both.
          </p>
        </div>
        <div>
          <Link href="/match" className="primary-button">
            Find my country
          </Link>
          <Link href="/countries" className="secondary-button">
            All EU countries
          </Link>
        </div>
      </div>
    </section>
  );
}

const questions = [
  {
    question: "Is it really free?",
    answer:
      "Yes. During the beta everything is open: every country, every step, your dates, the PDF and the calendar file. There are no ads and nothing to pay.",
  },
  {
    question: "Do I need an account?",
    answer:
      "No. Your answers stay in the address of the page. An account is only for keeping a route in My route and ticking its steps off on every device.",
  },
  {
    question: "Where do the dates come from?",
    answer:
      "From the pages of ministries, the IOM Migration Information Centre in Slovakia, and the universities. Every step links to its page and shows the day we checked it.",
  },
  {
    question: "Can I rely on the dates?",
    answer:
      "Use them to plan. We count from the longest official decision time, but an authority can ask for more papers, and rules change. Before you file, open the official page of each step. DocRoute is not a law firm.",
  },
];

/** The ground floor: the front door, and what people ask at it. */
export function HomeQuestions() {
  return (
    <section className={styles.ground} aria-labelledby="home-questions">
      <span className={styles.door} aria-hidden="true" />
      <div className={styles.questions}>
        <h2 id="home-questions">Questions people ask first</h2>
        {questions.map((item, index) => (
          <details key={item.question} open={index === 0}>
            <summary>{item.question}</summary>
            <p>{item.answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

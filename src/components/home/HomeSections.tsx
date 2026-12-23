import Image from "next/image";
import Link from "next/link";

import { CoverageTable } from "@/components/CoverageTable";
import { universityPhotos } from "@/data/university-photos";
import { verifiedPrograms } from "@/data/verified-programs";
import type { Locale } from "@/i18n/config";
import { checkedCoverage } from "@/lib/coverage";
import { decisionTimes, longestDecision } from "@/lib/decision-times";
import { upcomingFacultyDeadlines } from "@/lib/deadline-list";
import { flagSrc } from "@/lib/flags";
import { daysText, fullDay, shortDay } from "@/lib/timetable-format";

import styles from "./HomeSections.module.css";

/** The soonest application deadlines, one card per university, so no photo
 *  repeats. Everything comes from the verified programmes. */
export function HomeDeadlines({ today, locale }: { today: string; locale: Locale }) {
  const all = upcomingFacultyDeadlines(verifiedPrograms, today);
  const seen = new Set<string>();
  const rows = all.filter((row) => !seen.has(row.universityId) && seen.add(row.universityId)).slice(0, 4);
  if (!rows.length) return null;

  return (
    <section className={styles.section} aria-labelledby="home-deadlines">
      <div className={styles.heading}>
        <h2 id="home-deadlines">Nearest application deadlines</h2>
        <p>
          {all.length} application deadlines are still open for autumn 2027. We read each one on the faculty&apos;s own
          page.
        </p>
      </div>
      <ul className={styles.cards}>
        {rows.map((row) => {
          const photo = universityPhotos[row.universityId];
          return (
            <li key={row.key}>
              <Link href={row.universityHref} className={styles.card}>
                <span className={styles.picture}>
                  {photo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={photo.src} alt="" loading="lazy" decoding="async" />
                  ) : null}
                  <span className={styles.date} translate="no">
                    {shortDay(row.deadline, locale)}
                  </span>
                </span>
                <strong translate="no">{row.universityName}</strong>
                <span className={styles.meta}>
                  <Image src={flagSrc(row.countryCode)} alt="" width={20} height={15} unoptimized />
                  <span>{row.category}</span>, <span>{row.city}</span>
                </span>
                <span className={styles.left}>
                  <span translate="no">{daysText(row.daysLeft, locale)}</span>
                  {row.nextRound ? (
                    <small>
                      Next round until <span translate="no">{shortDay(row.nextRound, locale)}</span>
                    </small>
                  ) : null}
                </span>
              </Link>
              {/* The licences ask for the author, the licence and a link. */}
              {photo ? (
                <a href={photo.page} className={styles.credit} target="_blank" rel="noreferrer">
                  <span>Photo:</span> <span translate="no">{`${photo.author}, ${photo.license}`}</span>
                </a>
              ) : null}
            </li>
          );
        })}
      </ul>
      <Link href="/deadlines" className="secondary-button">
        All application deadlines
      </Link>
    </section>
  );
}

/** Why the dates matter: the longest decision time of each authority. */
export function HomeDecisionTimes({ locale }: { locale: Locale }) {
  return (
    <section className={styles.section} aria-labelledby="home-waiting">
      <div className={styles.heading}>
        <h2 id="home-waiting">How long you may wait for an answer</h2>
        <p>
          The longest time each authority has to decide. Your papers must be in at least this many days before you move.
        </p>
      </div>
      <div className={styles.waiting}>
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
                    <span className={styles.track}>
                      <span
                        className={styles.bar}
                        style={{ width: `${(time.days / longestDecision) * 100}%` }}
                        aria-hidden="true"
                      />
                      <span className={styles.value} translate="no">
                        {daysText(time.days, locale)}
                      </span>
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

export function HomeMatch() {
  return (
    <section className={styles.match} aria-labelledby="home-match">
      <div>
        <h2 id="home-match">Not sure which country?</h2>
        <p>
          Answer five short questions about your passport, languages and how you like to live. You get three EU countries:
          the easiest to move to, the one that fits your life, and the best of both.
        </p>
      </div>
      <Link href="/match" className="primary-button">
        Find my country
      </Link>
    </section>
  );
}

/** What the site knows about each country, without rounding up. */
export function HomeCoverage() {
  return (
    <section className={styles.section} aria-labelledby="home-coverage">
      <div className={styles.heading}>
        <h2 id="home-coverage">What we have checked</h2>
        <p>
          Exact dates need an official decision time, so they exist where the authority publishes one. For every other EU
          country we give the official page.
        </p>
      </div>
      <CoverageTable rows={checkedCoverage()} />
      <Link href="/countries" className="secondary-button">
        All EU countries
      </Link>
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

export function HomeQuestions() {
  return (
    <section className={styles.section} aria-labelledby="home-questions">
      <div className={styles.heading}>
        <h2 id="home-questions">Questions people ask first</h2>
      </div>
      <div className={styles.questions}>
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

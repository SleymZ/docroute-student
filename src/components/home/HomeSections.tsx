import Image from "next/image";
import Link from "next/link";
import { Check, FileCheck2, TriangleAlert } from "lucide-react";

import { PaperHouse } from "@/components/check/PaperHouse";
import house from "@/components/house/House.module.css";
import { regionName } from "@/data/region-names";
import { verifiedPrograms } from "@/data/verified-programs";
import type { Locale } from "@/i18n/config";
import { upcomingFacultyDeadlines } from "@/lib/deadline-list";
import { flagSrc } from "@/lib/flags";
import { checkPath, inListOrder } from "@/lib/paper-check";
import { paperExample } from "@/lib/paper-example";
import { daysText, fullDay, shortDay } from "@/lib/timetable-format";

import styles from "./HomeSections.module.css";

/** The check of the papers, on a folder where everything is ready but one
 *  paper: the reason why anybody needs it. */
export function HomeCheck({ today, passport, locale }: { today: string; passport: string; locale: Locale }) {
  const example = paperExample(today, passport);
  const { query, check } = example;
  const results = inListOrder(check.results);
  return (
    <section className={`${styles.section} ${styles.check}`} aria-labelledby="home-check">
      <div className={styles.words}>
        <h2 id="home-check">One old paper can stop the whole application</h2>
        <p>
          For study in Slovakia the office will not even take it. Tick what you have, and you will see how old every paper
          will be on the day you apply.
        </p>
        <Link href={checkPath(query, null) ?? "/check"} className="primary-button">
          <FileCheck2 size={19} aria-hidden="true" />
          Check my papers
        </Link>
        <p className={styles.small}>For Slovakia and Czechia. Free during the beta, no account.</p>
      </div>
      <PaperHouse query={query} results={results} complete={false} locale={locale} still />
      <div className={styles.folder}>
        <h3>For example, study in Slovakia</h3>
        <ul>
          {results.map(({ paper, ready }) => (
            <li key={paper.id} data-ready={ready || undefined}>
              {ready ? <Check size={20} aria-label="Ready" /> : <TriangleAlert size={20} aria-label="Not ready" />}
              <div>
                <b>{paper.title}</b>
                {ready ? null : (
                  <>
                    <p>
                      If it is issued on <span translate="no">{fullDay(example.issued, locale)}</span>, it will be{" "}
                      <strong translate="no">{daysText(example.days, locale)}</strong> old on the day you apply. The limit is{" "}
                      <strong translate="no">{daysText(example.limit, locale)}</strong>.
                    </p>
                    <p>
                      Order it on <span translate="no">{fullDay(example.orderFrom, locale)}</span> or later.
                    </p>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** The faculties whose last day comes first, with everything one needs to
 *  tell whether it is worth opening the page. */
export function HomeDeadlines({ today, locale }: { today: string; locale: Locale }) {
  const rows = upcomingFacultyDeadlines(verifiedPrograms, today).slice(0, 6);
  if (!rows.length) return null;
  return (
    <section className={styles.section} aria-labelledby="home-deadlines">
      <div className={styles.head}>
        <div>
          <h2 id="home-deadlines">Which universities close first</h2>
          <p>The last day to apply for autumn 2027, read on the page of each faculty.</p>
        </div>
        <Link href="/deadlines" className="secondary-button">
          All application deadlines
        </Link>
      </div>
      <ul className={styles.closing}>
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
              <p className={styles.place}>
                <Image src={flagSrc(row.countryCode)} alt="" width={20} height={15} unoptimized />
                <span>{regionName(row.countryCode)}</span>, <span>{row.city}</span>
              </p>
              <p>{row.programmes.join(", ")}</p>
              <p className={styles.place}>Taught in {row.languages.join(", ")}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

const questions = [
  {
    question: "Is it really free?",
    answer:
      "Yes. During the beta everything is open: every step, your dates, the check of your papers and the calendar file. There are no ads and nothing to pay. If the check ever costs money, you will see the price before you start.",
  },
  {
    question: "Do I need an account?",
    answer:
      "No. Your answers stay in the address of the page, and what you tick stays in your browser. An account is only for keeping a route in My route on every device.",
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

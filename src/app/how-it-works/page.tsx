import type { Metadata } from "next";
import Link from "next/link";

import { CoverageSign } from "@/components/CoverageTable";
import { DecisionTimes } from "@/components/DecisionTimes";
import { Header } from "@/components/Header";
import { HouseWindow } from "@/components/house/HouseWindow";
import house from "@/components/house/House.module.css";
import page from "@/components/page/Page.module.css";
import { PageHead } from "@/components/page/PageHead";
import { getLocale, prepareServerLocale } from "@/i18n/server";
import { getAdmissionDate } from "@/lib/admission-date";
import { matchStatusLabels } from "@/lib/match-programs";
import { pageMetadata } from "@/lib/page-metadata";
import { buildTimetable, parseTimetableQuery } from "@/lib/timetable";
import { fullDay } from "@/lib/timetable-format";
import type { MatchStatus } from "@/types/admission";

import styles from "./HowItWorks.module.css";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata({
    path: "/how-it-works",
    title: "How DocRoute counts your dates",
    description:
      "How DocRoute turns official decision times into a day for every paper, what “verified” means, and what to check yourself before you file.",
  });
}

const statusExplanations: Record<MatchStatus, string> = {
  conditional:
    "The best status. Nothing is missing, but steps remain, such as a language test, a document or the entrance exam. The university always decides, so DocRoute never calls a profile a sure fit.",
  "more-information":
    "Some of your evidence is not specific enough to judge. Clarify it before relying on the route.",
  "preparation-required":
    "A condition is not met yet, for example the teaching language. Treat it as a preparation option.",
  unavailable:
    "The program does not fit your exact choices, or its verified deadline has passed.",
};

const statusOrder: MatchStatus[] = [
  "conditional",
  "more-information",
  "preparation-required",
  "unavailable",
];

const principles = [
  {
    title: "Official sources only",
    text: "Requirements come from the university's or the authority's own published rules. Each one links to its source and shows the date it was checked.",
  },
  {
    title: "Exact scope, no borrowing",
    text: "A rule for one faculty, degree or year is never reused for another. When next year's rules are not out yet, we say so instead of guessing.",
  },
  {
    title: "Explained, not scored",
    text: "DocRoute never shows admission chances or percentages. Admission is always the university's decision, and residence is the authority's.",
  },
  {
    title: "Check before you submit",
    text: "DocRoute is a preparation tool, not legal advice. Recheck every open requirement on the official page before you apply or file.",
  },
];

const programmeLabels = [
  {
    title: "Program verified",
    text: "The approved admission rules for this exact program, degree and intake were read and checked. You get a personal checklist, deadlines and a route.",
  },
  {
    title: "Coming soon",
    text: "The faculty has not approved its rules for the intake yet, or we have not turned them into a route. The programs are listed so you can plan ahead. No checklist is built from a draft.",
  },
  {
    title: "Program review pending",
    text: "The institution is in the directory, but its programs and rules have not been reviewed yet. Being listed does not mean a program exists.",
  },
];

export default async function HowItWorksPage() {
  await prepareServerLocale();
  const locale = await getLocale();
  const today = getAdmissionDate();
  // A real timetable, so the example can never disagree with the product.
  const example = buildTimetable(
    parseTimetableQuery(new URLSearchParams({ from: "IN", to: "SK", for: "study" }), today, { from: "IN" }),
    today,
  );
  const record = example.stops.find((stop) => stop.id === "record");

  return (
    <main>
      <Header />
      <PageHead
        country="CH"
        below={
          example.fileBy && record?.from ? (
            <section className={styles.example} aria-labelledby="example-title">
              <h2 id="example-title">Studying in Slovakia, for example</h2>
              <ol>
                <li>
                  <HouseWindow set="arrive" sizes="(max-width: 700px) 92vw, 500px" />
                  <p className={house.plate} translate="no">
                    <b>{fullDay(example.query.on, locale)}</b>
                  </p>
                  <h3>The day you want to be there</h3>
                  <p>You choose it. Everything else follows from it.</p>
                </li>
                <li>
                  <HouseWindow set="step" name="file" sizes="(max-width: 700px) 60vw, 270px" />
                  <p className={house.plate} translate="no">
                    <b>{fullDay(example.fileBy, locale)}</b>
                  </p>
                  <h3>The last day to hand in your papers</h3>
                  <p>The authority may take up to {example.decisionDays} days to decide, so it is that many days earlier.</p>
                </li>
                <li>
                  <HouseWindow set="step" name="record" sizes="(max-width: 700px) 60vw, 270px" />
                  <p className={house.plate} translate="no">
                    <b>{fullDay(record.from, locale)}</b>
                  </p>
                  <h3>The first day to order the criminal record</h3>
                  <p>On the day you apply it may not be older than 90 days. Ordered sooner, it has to be done again.</p>
                </li>
              </ol>
              <Link href="/" className="primary-button">
                Make my timetable
              </Link>
            </section>
          ) : null
        }
      >
        <h1>How your dates are counted</h1>
        <p>
          You choose the day you want to live in the new country. We count back from it, using the longest time the
          authority gives itself and how old each paper may be.
        </p>
      </PageHead>
      <div className={`page-container ${page.page}`}>
        <section className={page.section} aria-labelledby="waiting-title">
          <h2 id="waiting-title">How long you may wait for an answer</h2>
          <p className={page.lead}>
            The longest time each authority has to decide. Your papers must be in at least this many days before you move. One
            window is ten days.
          </p>
          <DecisionTimes locale={locale} />
        </section>

        <section className={page.section} aria-labelledby="levels-title">
          <h2 id="levels-title">Three levels of what we know</h2>
          <dl className={styles.terms}>
            <div>
              <dt>
                <CoverageSign level="dates" />
              </dt>
              <dd>
                The authority publishes how long it may decide, and we have checked it. Every paper gets a day. So far
                Slovakia and Czechia.
              </dd>
            </div>
            <div>
              <dt>
                <CoverageSign level="steps" />
              </dt>
              <dd>
                The steps and their order are checked on official pages, but there is no fixed decision time to count from.
                Austria, Germany, Switzerland and student residence in Poland.
              </dd>
            </div>
            <div>
              <dt>
                <CoverageSign level="links" />
              </dt>
              <dd>We have not checked the rules, so we give no amounts and no dates. The link goes to the page that has them.</dd>
            </div>
          </dl>
          <Link href="/countries" className="secondary-button">
            All countries
          </Link>
        </section>

        <section className={page.section} aria-labelledby="programmes-title">
          <h2 id="programmes-title">Labels on university programmes</h2>
          <dl className={styles.terms}>
            {programmeLabels.map((item) => (
              <div key={item.title}>
                <dt>{item.title}</dt>
                <dd>{item.text}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className={page.section} aria-labelledby="results-title">
          <h2 id="results-title">Your result for a verified program</h2>
          <dl className={styles.terms}>
            {statusOrder.map((status) => (
              <div key={status}>
                <dt>{matchStatusLabels[status]}</dt>
                <dd>{statusExplanations[status]}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className={page.section} aria-labelledby="rules-title">
          <h2 id="rules-title">Our own rules</h2>
          <dl className={styles.terms}>
            {principles.map((item) => (
              <div key={item.title}>
                <dt>{item.title}</dt>
                <dd>{item.text}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className={page.next}>
          <div>
            <h2>Something looks wrong?</h2>
            <p>Rules change, and we can miss it. Tell us which page and what it says now. It takes a minute and needs no account.</p>
          </div>
          <Link href="/feedback" className="secondary-button">
            Send feedback
          </Link>
        </section>
      </div>
    </main>
  );
}

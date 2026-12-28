import type { Metadata } from "next";

import { Header } from "@/components/Header";
import { HomeCheck, HomeDeadlines, HomeQuestions } from "@/components/home/HomeSections";
import styles from "@/components/home/HomeHero.module.css";
import { Street } from "@/components/home/Street";
import { TimetablePlanner } from "@/components/timetable/TimetablePlanner";
import { TimetableSheet } from "@/components/timetable/TimetableSheet";
import { citizenshipCountryOptions } from "@/data/applicant-countries";
import { getLocale, prepareServerLocale } from "@/i18n/server";
import { getAdmissionDate } from "@/lib/admission-date";
import { paint } from "@/lib/house";
import { pageMetadata } from "@/lib/page-metadata";
import {
  buildTimetable,
  openStudyFields,
  parseTimetableQuery,
  timetableDestinations,
  timetableParams,
} from "@/lib/timetable";
import { startingPassport } from "@/lib/visitor";

// The home page is a street in the evening or in the sun (2026-12-28): every
// house is a country, every window a reason to move. Press a window and your
// own plan is there, on the wall of that house: one window for every paper,
// with its day.

type Search = Promise<Record<string, string | string[] | undefined>>;

function toParams(search: Record<string, string | string[] | undefined>) {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(search)) {
    if (typeof value === "string") params.set(name, value);
  }
  return params;
}

export async function generateMetadata({ searchParams }: { searchParams: Search }): Promise<Metadata> {
  const params = toParams(await searchParams);
  const today = getAdmissionDate();
  const shared = params.has("from") || params.has("to");
  const query = parseTimetableQuery(params, today, { from: await startingPassport(await getLocale()) });
  return pageMetadata({
    path: "/",
    title: "Move to Europe on time | DocRoute",
    description:
      "Choose your passport, country and date and see the day for every document: application, criminal record, apostille, embassy, residence permit. Free, no account.",
    absoluteTitle: true,
    imageParams: shared ? timetableParams(query).toString() : "",
  });
}

export default async function HomePage({ searchParams }: { searchParams: Search }) {
  await prepareServerLocale();
  const params = toParams(await searchParams);
  const locale = await getLocale();
  const today = getAdmissionDate();
  const query = parseTimetableQuery(params, today, { from: await startingPassport(locale) });
  const timetable = buildTimetable(query, today);

  // Before the first click the plan is an example, and the page says so.
  const chosen = params.has("to") ? { to: query.to, purpose: query.purpose } : null;
  const dateChosen = params.get("on") === query.on;

  return (
    <main>
      <div className={styles.sky}>
        <Header />
        <div className={styles.sign}>
          <h1>Find your window to Europe</h1>
          <p>
            Every house is a country, every window a reason to move. Press yours: you will see which papers you need and by
            what day.
          </p>
        </div>
        <Street chosen={chosen} answers={{ from: query.from, ...(dateChosen ? { on: query.on } : {}) }} />
      </div>
      <section id="plan" className={`wall ${styles.plan}`} style={paint(query.to)}>
        <div className={styles.floor}>
          <TimetablePlanner
            answers={query}
            dateChosen={dateChosen}
            example={!chosen}
            minDate={today}
            passports={citizenshipCountryOptions.filter((option) => option.code !== "ZZ")}
            destinations={timetableDestinations()}
            fields={openStudyFields(query.to, today)}
          >
            <TimetableSheet timetable={timetable} locale={locale} />
          </TimetablePlanner>
        </div>
      </section>
      <div className="page-container">
        <HomeCheck today={today} passport={query.from} locale={locale} />
        <HomeDeadlines today={today} locale={locale} />
      </div>
      <HomeQuestions />
    </main>
  );
}

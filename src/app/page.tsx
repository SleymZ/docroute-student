import type { CSSProperties } from "react";
import type { Metadata } from "next";
import Link from "next/link";

import { Header } from "@/components/Header";
import { HomeDecisionTimes, HomeQuestions, HomeStreet } from "@/components/home/HomeSections";
import styles from "@/components/home/HomeHero.module.css";
import { FLOOR, OpenWindows } from "@/components/house/OpenWindows";
import { TimetablePlanner } from "@/components/timetable/TimetablePlanner";
import { TimetableSheet } from "@/components/timetable/TimetableSheet";
import { citizenshipCountryOptions } from "@/data/applicant-countries";
import { verifiedPrograms } from "@/data/verified-programs";
import { getLocale, prepareServerLocale } from "@/i18n/server";
import { getAdmissionDate } from "@/lib/admission-date";
import { upcomingFacultyDeadlines } from "@/lib/deadline-list";
import { paint } from "@/lib/house";
import { lineWidth, windowsLine } from "@/lib/open-windows";
import { pageMetadata } from "@/lib/page-metadata";
import {
  buildTimetable,
  openStudyFields,
  parseTimetableQuery,
  timetableDestinations,
  timetableParams,
} from "@/lib/timetable";
import { startingPassport } from "@/lib/visitor";

// The home page is one European apartment house, read from the roof to the
// street (2026-12-24). Every lit window is a faculty that still takes
// applications. Below them is the product: choose a passport, a country and
// a day, and your own floor is there, one window for every paper.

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

  const open = upcomingFacultyDeadlines(verifiedPrograms, today);
  const line = windowsLine(open.length, locale);

  return (
    <main className={`wall ${styles.house}`} style={paint(query.to)}>
      <Header />
      <OpenWindows rows={open} start={0} floors={1} locale={locale} label="Faculties whose applications close first" />
      <div className={styles.sign}>
        <h1 translate="no" style={{ "--ems": lineWidth(line) } as CSSProperties}>
          {line}
        </h1>
        <p>
          Each window is a faculty, and the date on its plate is the last day to apply. Choose a country and the day you
          want to be there: we count back the rest, from the criminal record to the residence permit. Free, without an
          account.
        </p>
      </div>
      <TimetablePlanner
        answers={query}
        dateChosen={params.get("on") === query.on}
        minDate={today}
        passports={citizenshipCountryOptions.filter((option) => option.code !== "ZZ")}
        destinations={timetableDestinations()}
        fields={openStudyFields(query.to, today)}
        between={
          <div className={styles.more}>
            <OpenWindows rows={open} start={FLOOR} floors={2} locale={locale} label="Faculties that close later" />
            <Link href="/deadlines" className="secondary-button">
              All application deadlines
            </Link>
          </div>
        }
      >
        <div className="belt" aria-hidden="true" />
        <div className={styles.floor}>
          <TimetableSheet timetable={timetable} locale={locale} />
        </div>
      </TimetablePlanner>
      <div className="belt" aria-hidden="true" />
      <div className={styles.floor}>
        <HomeDecisionTimes locale={locale} />
      </div>
      <div className="belt" aria-hidden="true" />
      <HomeQuestions />
      <HomeStreet />
    </main>
  );
}

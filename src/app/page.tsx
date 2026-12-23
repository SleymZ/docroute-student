import type { Metadata } from "next";

import { Header } from "@/components/Header";
import {
  HomeCoverage,
  HomeDeadlines,
  HomeDecisionTimes,
  HomeMatch,
  HomeQuestions,
} from "@/components/home/HomeSections";
import styles from "@/components/home/HomeHero.module.css";
import { TimetablePlanner } from "@/components/timetable/TimetablePlanner";
import { TimetableSheet } from "@/components/timetable/TimetableSheet";
import { citizenshipCountryOptions } from "@/data/applicant-countries";
import { getLocale, prepareServerLocale } from "@/i18n/server";
import { getAdmissionDate } from "@/lib/admission-date";
import { pageMetadata } from "@/lib/page-metadata";
import {
  buildTimetable,
  openStudyFields,
  parseTimetableQuery,
  timetableDestinations,
  timetableParams,
} from "@/lib/timetable";
import { startingPassport } from "@/lib/visitor";

// The home page is the product: choose a passport, a country and a day, and
// the timetable is there (relaunch, 2026-12-23). Before, the first useful
// line came after an entry page, a form, a sign-up, an e-mail and a second
// form.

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

  return (
    <main>
      <Header />
      <div className="page-container">
        <div className={styles.hero} id="timetable">
          <TimetablePlanner
            answers={query}
            dateChosen={params.get("on") === query.on}
            minDate={today}
            passports={citizenshipCountryOptions.filter((option) => option.code !== "ZZ")}
            destinations={timetableDestinations()}
            fields={openStudyFields(query.to, today)}
            intro={
              <div className={styles.intro}>
                <h1>Move to Europe on time</h1>
                <p>
                  Choose your passport, a country and a day. You get the date for every document, counted back from the
                  official rules. Free, without an account.
                </p>
              </div>
            }
          >
            <TimetableSheet timetable={timetable} locale={locale} />
          </TimetablePlanner>
        </div>
        <HomeDeadlines today={today} locale={locale} />
        <HomeDecisionTimes locale={locale} />
        <HomeMatch />
        <HomeCoverage />
        <HomeQuestions />
      </div>
    </main>
  );
}

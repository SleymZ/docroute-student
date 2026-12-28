import type { Metadata } from "next";
import Link from "next/link";

import { Header } from "@/components/Header";
import styles from "@/components/check/Check.module.css";
import { CheckForm } from "@/components/check/CheckForm";
import { PaperCheck } from "@/components/check/PaperCheck";
import { PageHead } from "@/components/page/PageHead";
import { PassportNotices } from "@/components/timetable/TimetableSheet";
import { citizenshipCountryOptions } from "@/data/applicant-countries";
import { FILING_CHECKED } from "@/data/filing-papers";
import { regionName } from "@/data/region-names";
import { getLocale, prepareServerLocale } from "@/i18n/server";
import { getAdmissionDate } from "@/lib/admission-date";
import { pageMetadata } from "@/lib/page-metadata";
import { filingParams, parseFilingQuery } from "@/lib/paper-check";
import { planPagePath } from "@/lib/plan-pages";
import { buildTimetable, parseTimetableQuery } from "@/lib/timetable";
import { fullDay } from "@/lib/timetable-format";
import { startingPassport } from "@/lib/visitor";

// The check of the papers (2026-12-28): a plan says when to file, this page
// says whether what lies in the folder will be accepted on that day.

type Search = Promise<Record<string, string | string[] | undefined>>;

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata({
    path: "/check",
    title: "Will they accept your papers? Check them for the day you apply",
    description:
      "Tick the papers you have for a residence permit in Slovakia or Czechia. The check counts their age for the day you apply and says what is missing: a stamp, a translation, a new criminal record.",
  });
}

export default async function CheckPage({ searchParams }: { searchParams: Search }) {
  await prepareServerLocale();
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(await searchParams)) {
    if (typeof value === "string") params.set(name, value);
  }
  const locale = await getLocale();
  const today = getAdmissionDate();
  const from = await startingPassport(locale);
  const parsed = parseFilingQuery(params, today, { from, on: today });
  // The plan for the same move: the day it says to file, and whether this
  // passport needs a permit at all.
  const plan = buildTimetable(
    parseTimetableQuery(new URLSearchParams({ from: parsed.from, to: parsed.to, for: parsed.purpose }), today, { from }),
    today,
  );
  const dateChosen = params.get("on") === parsed.on;
  const query = dateChosen ? parsed : { ...parsed, on: plan.fileBy && plan.fileBy > today ? plan.fileBy : today };
  const weekday = new Date(`${query.on}T00:00:00Z`).getUTCDay();

  return (
    <main className={styles.page}>
      <Header />
      <PageHead
        country={query.to}
        below={
          <>
            <CheckForm
              query={query}
              dateChosen={dateChosen}
              today={today}
              passports={citizenshipCountryOptions.filter((option) => option.code !== "ZZ")}
            />
            {weekday === 0 || weekday === 6 ? (
              <p className={styles.weekend}>
                {weekday === 6 ? "The day you apply is a Saturday." : "The day you apply is a Sunday."}{" "}
                <span>Make sure the office is open.</span>
              </p>
            ) : null}
          </>
        }
      >
        <h1>Will they accept your papers?</h1>
        <p>
          On the day you apply, the office looks at the age, the stamp and the translation of every paper. Look at them the same
          way now, while there is time to order a new one.
        </p>
      </PageHead>
      {plan.kind === "dated" ? (
        <>
          {plan.warnings.length ? (
            <div className={styles.elsewhere}>
              <PassportNotices warnings={plan.warnings} />
            </div>
          ) : null}
          <PaperCheck key={filingParams({ ...query, on: today }).toString()} query={query} today={today} />
        </>
      ) : (
        <section className={styles.elsewhere}>
          {plan.kind === "blocked" ? (
            <PassportNotices warnings={plan.warnings.slice(0, 1)} />
          ) : (
            <>
              <h2>{plan.kind === "own" ? "This is your own country" : "You do not need a residence permit"}</h2>
              <p>
                {plan.kind === "own"
                  ? "Choose another country or another passport."
                  : "With this passport you move first and report your stay after you arrive, so there are no papers to hand in at an embassy."}
              </p>
            </>
          )}
          {plan.kind === "own" ? null : (
            <div>
              <Link href={planPagePath(query.to, query.purpose, query.from)} className="primary-button">
                {plan.kind === "blocked" ? "Who can still apply" : "What to do instead"}
              </Link>
            </div>
          )}
        </section>
      )}
      <p className={styles.legal}>
        For a first permit, applied for from abroad, in <span>{regionName(query.to)}</span>. Rules checked{" "}
        <span translate="no">{fullDay(FILING_CHECKED, locale)}</span>. This is not legal advice: the office decides.
      </p>
    </main>
  );
}

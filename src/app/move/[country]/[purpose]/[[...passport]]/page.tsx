import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";

import { FeedbackForm } from "@/components/FeedbackForm";
import { Header } from "@/components/Header";
import { PageHead } from "@/components/page/PageHead";
import { SaveRoutePdf } from "@/components/SaveRoutePdf";
import { PlanControls } from "@/components/timetable/PlanControls";
import { StepList } from "@/components/timetable/StepList";
import { TimetableSheet } from "@/components/timetable/TimetableSheet";
import { citizenshipCountryOptions } from "@/data/applicant-countries";
import type { MovePurpose } from "@/data/move-purposes";
import { isCitizenshipCode } from "@/data/region-names";
import { verifiedPrograms } from "@/data/verified-programs";
import { getLocale, getT, prepareServerLocale } from "@/i18n/server";
import { getAdmissionDate } from "@/lib/admission-date";
import { countryHref, findCountryPage } from "@/lib/country-list";
import { upcomingFacultyDeadlines } from "@/lib/deadline-list";
import { flagSrc } from "@/lib/flags";
import { pageMetadata } from "@/lib/page-metadata";
import { isListedPassport, LISTED_PASSPORTS, LISTED_PLANS, planCopy, planLocales } from "@/lib/plan-copy";
import { countryFromSlug, passportFromSlug, planPagePath, purposeFromSlug } from "@/lib/plan-pages";
import { hasPlanPage, planSteps, translatedSteps } from "@/lib/plan-steps";
import { buildTimetable, detailedRouteHref, parseTimetableQuery, passportName } from "@/lib/timetable";
import { daysText, shortDay } from "@/lib/timetable-format";

import styles from "./Plan.module.css";

type Params = Promise<{ country: string; purpose: string; passport?: string[] }>;
type Search = Promise<Record<string, string | string[] | undefined>>;

type Plan = { to: string; purpose: MovePurpose; from: string | null };

function readPlan({ country, purpose, passport }: Awaited<Params>): Plan | null {
  const to = countryFromSlug(country);
  const goal = purposeFromSlug(purpose);
  if (!to || !goal || (passport?.length ?? 0) > 1) return null;
  if (!passport?.length) return { to, purpose: goal, from: null };
  const from = passportFromSlug(passport[0]);
  return from && isCitizenshipCode(from) ? { to, purpose: goal, from } : null;
}

const listed = (plan: Plan) =>
  !plan.from ||
  (isListedPassport(plan.from) && LISTED_PLANS.some((item) => item.to === plan.to && item.purpose === plan.purpose));

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const plan = readPlan(await params);
  if (!plan || !hasPlanPage(plan.to, plan.purpose)) return {};
  const name = findCountryPage(plan.to)!.name;
  const copy = planCopy(plan.to, name, plan.purpose);
  const t = await getT();
  return pageMetadata({
    path: planPagePath(plan.to, plan.purpose, plan.from),
    title: copy.title,
    titleSuffix: plan.from ? ` (${t(passportName(plan.from))})` : "",
    description:
      "Every step in order, with the last day for each paper counted back from the day you move. Official sources, free, no account.",
    imageParams: new URLSearchParams({ from: plan.from ?? "ZZ", to: plan.to, for: plan.purpose }).toString(),
    index: listed(plan),
    locales: planLocales(plan.to, plan.purpose),
  });
}

export default async function PlanPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  await prepareServerLocale();
  const plan = readPlan(await params);
  if (!plan) notFound();
  const { to, purpose, from } = plan;
  // No checked steps: the country page has the official links.
  if (!hasPlanPage(to, purpose)) permanentRedirect(countryHref(to));

  const locale = await getLocale();
  const today = getAdmissionDate();
  const search = await searchParams;
  const answers = new URLSearchParams({ to, for: purpose });
  for (const key of ["on", "field"]) {
    const value = search[key];
    if (typeof value === "string") answers.set(key, value);
  }
  const query = { ...parseTimetableQuery(answers, today, { from: "ZZ" }), from: from ?? "ZZ" };
  const timetable = buildTimetable(query, today);
  const name = findCountryPage(to)!.name;
  const copy = planCopy(to, name, purpose);
  const checked =
    timetable.kind === "dated" || timetable.kind === "steps" ? planSteps(query.from, to, purpose, today) : null;
  const steps = checked ? translatedSteps(checked, await getT()) : null;
  const path = planPagePath(to, purpose, from);
  const detailed = from ? detailedRouteHref(query) : null;
  const deadlines =
    purpose === "study"
      ? upcomingFacultyDeadlines(
          verifiedPrograms.filter((program) => program.countryCode === to && (!query.field || program.category === query.field)),
          today,
        )
      : [];
  const paths = Object.fromEntries(
    citizenshipCountryOptions.map((option) => [option.code, planPagePath(to, purpose, option.code)]),
  );
  const others = LISTED_PLANS.some((item) => item.to === to && item.purpose === purpose) ? LISTED_PASSPORTS : [];

  return (
    <main>
      <Header />
      <PageHead
        country={to}
        below={<TimetableSheet timetable={timetable} locale={locale} basePath={path} detailed />}
      >
        <h1>{copy.heading}</h1>
        <PlanControls
          passports={citizenshipCountryOptions.filter((option) => option.code !== "ZZ")}
          paths={paths}
          from={from}
          on={query.on}
          minDate={today}
          field={query.field}
        />
      </PageHead>
      <article className={`page-container ${styles.page}`}>
        {deadlines.length ? (
          <section className={styles.section} aria-labelledby="plan-deadlines">
            <div className={styles.text}>
              <h2 id="plan-deadlines">Faculties that still take applications</h2>
              <p>Bachelor&apos;s and long master&apos;s programmes for 2027/28, checked on each faculty&apos;s page.</p>
            </div>
            <ul className={styles.deadlines}>
              {deadlines.slice(0, 8).map((row) => (
                <li key={row.key}>
                  <Link href={row.universityHref}>
                    <b translate="no">{shortDay(row.deadline, locale)}</b>
                    <span>
                      <strong translate="no">{row.universityName}</strong>
                      <small>
                        <span>{row.category}</span>, <span>{row.languages.join(", ")}</span>
                      </small>
                    </span>
                    <em translate="no">{daysText(row.daysLeft, locale)}</em>
                  </Link>
                </li>
              ))}
            </ul>
            <Link href={`/deadlines?country=${to.toLowerCase()}`} className="secondary-button">
              All application deadlines
            </Link>
          </section>
        ) : null}

        {steps ? (
          <section className={styles.section} aria-labelledby="plan-steps">
            <div className={styles.text}>
              <h2 id="plan-steps">Every step in detail</h2>
              <p>
                For a first permit applied for from abroad. Tick off what is done: it stays on this device, or in your account
                if you are signed in.
              </p>
            </div>
            <StepList stages={steps.stages} sources={steps.sources} progressKey={`plan:${to}:${purpose}:${query.from}`} />
            <div className={styles.tools} data-print-hide="">
              <SaveRoutePdf title={copy.heading} />
              {detailed ? (
                <Link href={detailed} className="secondary-button">
                  My case is different: answer more questions
                </Link>
              ) : null}
            </div>
          </section>
        ) : null}

        {others.length ? (
          <nav className={styles.section} aria-labelledby="plan-passports" data-print-hide="">
            <div className={styles.text}>
              <h2 id="plan-passports">The same plan for another passport</h2>
            </div>
            <ul className={styles.passports}>
              {others
                .filter((code) => code !== from)
                .map((code) => (
                  <li key={code}>
                    <Link href={planPagePath(to, purpose, code)}>
                      <Image src={flagSrc(code)} alt="" width={24} height={18} unoptimized />
                      <span>{passportName(code)}</span>
                    </Link>
                  </li>
                ))}
            </ul>
          </nav>
        ) : null}

        <FeedbackForm />
      </article>
    </main>
  );
}

import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { CoverageSign } from "@/components/CoverageTable";
import { Header } from "@/components/Header";
import { HouseWindow } from "@/components/house/HouseWindow";
import house from "@/components/house/House.module.css";
import page from "@/components/page/Page.module.css";
import { PageHead } from "@/components/page/PageHead";
import { PassportTrackBlock } from "@/components/PassportTrackBlock";
import { thirdCountryStudySource } from "@/data/study-residence-links";
import { verifiedPrograms } from "@/data/verified-programs";
import { getLocale, prepareServerLocale } from "@/i18n/server";
import { getAdmissionDate } from "@/lib/admission-date";
import { countryPages, countryStudy, findCountryPage, purposeRoute } from "@/lib/countries";
import { coverageRows, coveragePurposes, type CoveragePurpose } from "@/lib/coverage";
import { upcomingFacultyDeadlines } from "@/lib/deadline-list";
import { decisionTimes } from "@/lib/decision-times";
import { flagSrc } from "@/lib/flags";
import { unlitAt, type SillThing } from "@/lib/house";
import { pageMetadata } from "@/lib/page-metadata";
import { planPagePath } from "@/lib/plan-pages";
import { hasPlanPage } from "@/lib/plan-steps";
import { daysText, shortDay } from "@/lib/timetable-format";

import styles from "../Countries.module.css";

type Props = { params: Promise<{ code: string }> };

export function generateStaticParams() {
  return countryPages.map((item) => ({ code: item.code.toLowerCase() }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params;
  const country = findCountryPage(code);
  if (!country) return {};
  return pageMetadata({
    path: `/countries/${country.code.toLowerCase()}`,
    title: `Moving to ${country.name}`,
    description: `Study, work, family and business in ${country.name}: the steps, the official pages, universities and what your passport changes.`,
  });
}

const purposeInfo: Record<CoveragePurpose, { title: string; text: string; thing: SillThing }> = {
  study: { thing: "apply", title: "Study", text: "Admission, then a student visa or residence permit." },
  work: { thing: "vacancy", title: "Work", text: "Job offer, work permits, EU Blue Card and registration." },
  family: { thing: "civil", title: "Family", text: "Joining a spouse, parent or child who lives there." },
  business: { thing: "setup", title: "Business", text: "Self-employment, a company or a start-up." },
};

/** The page behind a purpose: the plan where steps are checked, otherwise
 *  the checklist of official links. */
function purposeHref(code: string, purpose: CoveragePurpose, name: string) {
  if (hasPlanPage(code, purpose)) return planPagePath(code, purpose, null);
  if (purpose !== "study") return purposeRoute(code, purpose).href;
  return thirdCountryStudySource(code, name)?.url ?? null;
}

export default async function CountryPage({ params }: Props) {
  await prepareServerLocale();
  const { code } = await params;
  const country = findCountryPage(code);
  if (!country) notFound();
  const locale = await getLocale();
  const today = getAdmissionDate();
  const study = countryStudy(country.code);
  const coverage = coverageRows().find((row) => row.code === country.code)!;
  const waits = decisionTimes.find((item) => item.code === country.code)?.times ?? [];
  const deadlines = upcomingFacultyDeadlines(
    verifiedPrograms.filter((program) => program.countryCode === country.code),
    today,
  );

  return (
    <main>
      <Header />
      <PageHead
        country={country.code}
        below={
          <ul className={styles.purposes}>
            {coveragePurposes.map((purpose, index) => {
              const href = purposeHref(country.code, purpose, country.name);
              const info = purposeInfo[purpose];
              const level = coverage.levels[purpose];
              const days = waits.filter((time) => time.id.startsWith(`${country.code.toLowerCase()}-`) && time.label.startsWith(info.title));
              const external = href?.startsWith("http");
              const body = (
                <>
                  {/* Light only where we have checked the steps ourselves. */}
                  <HouseWindow
                    set={level === "links" ? "closed" : "step"}
                    name={level === "links" ? unlitAt(index) : info.thing}
                    sizes="(max-width: 700px) 112px, 270px"
                  />
                  <div className={styles.about}>
                    <h2 className={house.plate}>{info.title}</h2>
                    <p>{info.text}</p>
                    <span className={styles.sign}>
                      <CoverageSign level={level} />
                    </span>
                    {days.length ? (
                      <span className={styles.wait}>
                        <span>Decision within</span>{" "}
                        <b translate="no">{daysText(Math.max(...days.map((item) => item.days)), locale)}</b>
                      </span>
                    ) : null}
                  </div>
                </>
              );
              return (
                <li key={purpose}>
                  {href && external ? (
                    <a href={href} target="_blank" rel="noreferrer">
                      {body}
                    </a>
                  ) : href ? (
                    <Link href={href}>{body}</Link>
                  ) : (
                    <div>{body}</div>
                  )}
                </li>
              );
            })}
          </ul>
        }
      >
        <div className={styles.title}>
          <Image src={flagSrc(country.code)} alt="" width={72} height={54} unoptimized />
          <h1>Moving to {country.name}</h1>
        </div>
      </PageHead>
      <div className={`page-container ${page.page}`}>
        <section className={page.section} aria-labelledby="universities-title">
          <div className={page.text}>
            <h2 id="universities-title">Universities</h2>
            <p>
              <span>In the directory:</span> <b translate="no">{study.universities}</b>
              {study.top100.length ? (
                <>
                  . <span>In Europe&apos;s top 100:</span>{" "}
                  {study.top100.map((item, index) => (
                    <span key={item.rank}>
                      {index > 0 && ", "}
                      <span translate="no">
                        {item.catalogId ? <Link href={`/universities/${item.catalogId}`}>{item.name}</Link> : item.name} (
                        {item.rank})
                      </span>
                    </span>
                  ))}
                </>
              ) : null}
            </p>
          </div>
          {deadlines.length ? (
            <ul className={`${page.rows} ${styles.deadlines}`}>
              {deadlines.slice(0, 10).map((row) => (
                <li key={row.key}>
                  <Link href={row.universityHref}>
                    <b translate="no">{shortDay(row.deadline, locale)}</b>
                    <span>
                      <strong translate="no">{row.universityName}</strong>
                      <small>
                        <span>{row.category}</span>, <span translate="no">{row.faculty}</span>
                      </small>
                    </span>
                    <em translate="no">{daysText(row.daysLeft, locale)}</em>
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
          <div className={styles.actions}>
            {study.universities > 0 ? (
              <Link href={`/explore/universities?country=${country.code}`} className="secondary-button">
                Universities in {country.name}
              </Link>
            ) : null}
            {deadlines.length > 10 ? (
              <Link href={`/deadlines?country=${country.code.toLowerCase()}`} className="secondary-button">
                All application deadlines
              </Link>
            ) : null}
          </div>
        </section>

        <Suspense fallback={null}>
          <PassportTrackBlock code={country.code} name={country.name} />
        </Suspense>
      </div>
    </main>
  );
}

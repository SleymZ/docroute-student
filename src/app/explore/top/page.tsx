import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { Header } from "@/components/Header";
import { PageHead } from "@/components/page/PageHead";
import { TopUniversitiesList } from "@/components/TopUniversitiesList";
import {
  topRankingSource,
  topUniversities,
} from "@/data/top-universities";
import { prepareServerLocale } from "@/i18n/server";
import { getAdmissionDate } from "@/lib/admission-date";
import { formatPlanDate } from "@/lib/residence/deadlines";
import { topComputerScience } from "@/data/top-computer-science";
import { topFieldRequirements } from "@/data/top-field-requirements";
import { resolveTopAdmissions } from "@/lib/top-universities";

import { pageMetadata } from "@/lib/page-metadata";
import styles from "./TopUniversities.module.css";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata({
    path: "/explore/top",
    title: "Top 100 universities in Europe",
    description:
      "Europe's 100 universities with the most highly cited research (CWTS Leiden Ranking Open Edition 2026), with official bachelor's admission facts for non-EU applicants.",
  });
}

export default async function TopUniversitiesPage() {
  await prepareServerLocale();
  const entries = topUniversities.map((university) => ({
    university,
    admissions: resolveTopAdmissions(university),
    computerScience: topComputerScience[university.rank],
    fields: topFieldRequirements[university.rank],
  }));
  const countries = [...new Set(topUniversities.map((item) => item.country))]
    .sort((a, b) => a.localeCompare(b, "en"));
  const checked = formatPlanDate(topRankingSource.checkedAt);

  return (
    <main>
      <Header />

      <PageHead country="CZ" thing="apply">
        <nav>
          <Link href="/explore">
            <ArrowLeft size={15} aria-hidden="true" />
            Explore
          </Link>
        </nav>
        <h1>Europe&apos;s top 100 universities</h1>
        <p>
          What an applicant from outside the EU needs for a bachelor&apos;s programme: the last day to apply, the school
          certificate, the language and the fee, each with its official page. Press a university to open it. Checked on{" "}
          {checked}.
        </p>
      </PageHead>

      <div className={`page-container ${styles.page}`}>
        <TopUniversitiesList entries={entries} countries={countries} asOf={getAdmissionDate()} />

        <section className={styles.method} aria-labelledby="top-method">
          <h2 id="top-method">How this list is made</h2>
          <p>
            This is reference information, not a verified DocRoute route:
            requirements differ by programme, and many universities have not
            published 2027/28 rules yet. When a page describes another year,
            the card says so. Always check the official page before applying.
          </p>
          <p>
            Order: {topRankingSource.indicator} — the number of a university&apos;s
            publications in {topRankingSource.period} that belong to the 10%
            most cited in their field ({topRankingSource.counting}), region{" "}
            {topRankingSource.region}. It measures research impact, not teaching
            quality or how hard admission is. Data from the{" "}
            <a href={topRankingSource.url} target="_blank" rel="noreferrer">
              {topRankingSource.title}
            </a>{" "}
            by {topRankingSource.publisher}, released under{" "}
            <a href={topRankingSource.dataUrl} target="_blank" rel="noreferrer">
              {topRankingSource.license}
            </a>
            . CWTS publishes a new edition every year; the list follows the
            latest one.
          </p>
          <p>
            Admission facts are for a citizen of a non-EU country applying to a
            first bachelor&apos;s degree. A line marked &ldquo;Country rule&rdquo;
            is the national procedure from an official national source; other
            lines come from the university&apos;s own pages.
          </p>
        </section>
      </div>
    </main>
  );
}

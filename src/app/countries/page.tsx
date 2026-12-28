import type { Metadata } from "next";
import Link from "next/link";

import { CountryIndex } from "@/components/CountryIndex";
import { CoverageSign, CoverageTable } from "@/components/CoverageTable";
import { Header } from "@/components/Header";
import page from "@/components/page/Page.module.css";
import { PageHead } from "@/components/page/PageHead";
import catalog from "@/data/universities.json";
import { LOCALE_TAGS } from "@/i18n/config";
import { getLocale, getT, prepareServerLocale } from "@/i18n/server";
import { checkedCoverage, coverageRows } from "@/lib/coverage";
import { pageMetadata } from "@/lib/page-metadata";

import styles from "./Countries.module.css";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata({
    path: "/countries",
    title: "Moving to an EU country: what we have checked in each",
    description:
      "All 27 EU countries and Switzerland: where you get exact dates for your papers, where checked steps, and where the official page, for study, work, family and business.",
  });
}

const universities = catalog.universities.reduce<Record<string, number>>((counts, university) => {
  counts[university.countryCode] = (counts[university.countryCode] ?? 0) + 1;
  return counts;
}, {});

export default async function CountriesPage() {
  await prepareServerLocale();
  const locale = await getLocale();
  const t = await getT();
  const collator = new Intl.Collator(LOCALE_TAGS[locale]);
  const checked = checkedCoverage();
  const known = new Set(checked.map((row) => row.code));
  const others = coverageRows()
    .filter((row) => !known.has(row.code))
    .sort((a, b) => collator.compare(t(a.name), t(b.name)));
  return (
    <main>
      <Header />
      <PageHead country="AT" thing="official">
        <h1>Countries</h1>
        <p>
          All 27 EU countries and Switzerland. In some of them we have read the rules ourselves, in the others we give you
          the right official page.
        </p>
        <p>
          Not sure where to go? <Link href="/match">Find my country</Link>
        </p>
      </PageHead>
      <div className={`page-container ${page.page}`}>
        <section className={`${page.section} ${styles.first}`} aria-labelledby="checked-title">
          <div className={page.text}>
            <h2 id="checked-title">Where we checked the rules</h2>
            <p>Press what you are moving for, and the plan for that country opens.</p>
          </div>
          <CoverageTable rows={checked} universities={universities} />
          <dl className={styles.key}>
            <div>
              <dt>
                <CoverageSign level="dates" />
              </dt>
              <dd>The authority publishes how long it decides, so every paper has its day.</dd>
            </div>
            <div>
              <dt>
                <CoverageSign level="steps" />
              </dt>
              <dd>The papers and their order are checked, but the authority gives no fixed time.</dd>
            </div>
            <div>
              <dt>
                <CoverageSign level="links" />
              </dt>
              <dd>We have not checked the rules, so there are no sums and no dates, only the link.</dd>
            </div>
          </dl>
        </section>
        <section className={page.section} aria-labelledby="others-title">
          <div className={page.text}>
            <h2 id="others-title">The other countries</h2>
            <p>
              Here you get the official pages for study, work, family and business. Beside the name is the number of
              universities in our directory.
            </p>
          </div>
          <CountryIndex
            countries={others.map((row) => ({
              code: row.code,
              name: row.name,
              href: `/countries/${row.code.toLowerCase()}`,
              universities: universities[row.code] ?? 0,
            }))}
          />
        </section>
      </div>
    </main>
  );
}

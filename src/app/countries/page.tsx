import type { Metadata } from "next";
import Link from "next/link";

import { CoverageMap } from "@/components/CoverageMap";
import { CoverageTable } from "@/components/CoverageTable";
import { Header } from "@/components/Header";
import page from "@/components/page/Page.module.css";
import { PageHead } from "@/components/page/PageHead";
import catalog from "@/data/universities.json";
import { prepareServerLocale } from "@/i18n/server";
import { coverageRows } from "@/lib/coverage";
import { pageMetadata } from "@/lib/page-metadata";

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
  const rows = coverageRows();
  return (
    <main>
      <Header />
      <PageHead country="AT" view={<CoverageMap rows={rows} />}>
        <h1>Countries</h1>
        <p>
          All 27 EU countries and Switzerland. Where an authority publishes how long it decides, you get a date for
          every paper. Where it does not, you get the checked steps. Everywhere else we send you to the right
          official page.
        </p>
        <p>
          Not sure where to go? <Link href="/match">Find my country</Link>
        </p>
      </PageHead>
      <div className={`page-container ${page.page}`}>
        <CoverageTable rows={rows} universities={universities} />
      </div>
    </main>
  );
}

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { Header } from "@/components/Header";
import { UniversityResults } from "@/components/UniversityResults";
import { programOptions } from "@/data/demo-destinations";
import catalog from "@/data/universities.json";
import { DEFAULT_LOCALE, localizedPath } from "@/i18n/config";
import { getPathLocale, getT, prepareServerLocale } from "@/i18n/server";
import { getAdmissionDate } from "@/lib/admission-date";
import { displayCountryName } from "@/lib/country-name";
import { pageMetadata } from "@/lib/page-metadata";

type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** The chosen filters, or null when there is nothing to list: no filter at
 *  all, or a country or field the directory does not have. */
async function chosenFilters(searchParams: PageProps["searchParams"]) {
  const query = await searchParams;
  const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";
  const code = one(query.country).toUpperCase();
  const program = one(query.program);
  if (!code && !program) return null;
  const country = catalog.universities.find((university) => university.countryCode === code)?.country;
  if ((code && !country) || (program && !programOptions.includes(program))) return null;
  return { country: country ? displayCountryName(country) : "", program };
}

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const [filters, t] = await Promise.all([chosenFilters(searchParams), getT()]);
  const chosen = [filters?.country, filters?.program].filter((part): part is string => Boolean(part)).map(t);
  return pageMetadata({
    path: "/explore/universities",
    title: "Universities in Europe",
    titleSuffix: chosen.length ? `: ${chosen.join(", ")}` : "",
    description:
      "Browse European universities by destination and study interest, with verified program coverage marked clearly.",
    // One address per filter: search engines get /explore and the pages of
    // the universities instead.
    index: false,
  });
}

export default async function UniversityResultsPage({ searchParams }: PageProps) {
  await prepareServerLocale();
  if (!(await chosenFilters(searchParams))) {
    redirect(localizedPath("/explore", (await getPathLocale()) ?? DEFAULT_LOCALE));
  }
  return (
    <main>
      <Header />

      <Suspense fallback={null}>
        <UniversityResults mode="explore" asOfDate={getAdmissionDate()} />
      </Suspense>
    </main>
  );
}

import type { Metadata } from "next";
import { headers } from "next/headers";

import { Header } from "@/components/Header";
import { HomeCountries, HomePlanBanner, HomeUniversities } from "@/components/home/HomeBrowse";
import { HomeSections } from "@/components/home/HomeSections";
import { RoutePlanner } from "@/components/RoutePlanner";
import { applicantCountryOptions } from "@/data/applicant-countries";
import { getLocale } from "@/i18n/server";
import { getAdmissionDate } from "@/lib/admission-date";

export const metadata: Metadata = {
  title: "Plan your route",
  alternates: { canonical: "/home" },
};

// Vercel adds the visitor's country (from the IP address) to each request.
// Used only to preselect "Documents issued in"; never stored.
async function visitorCountry() {
  const code = (await headers()).get("x-vercel-ip-country")?.toUpperCase() ?? "";
  return applicantCountryOptions.some((option) => option.code === code) ? code : "";
}

export default async function Home() {
  const initialDocumentCountry = await visitorCountry();
  const locale = await getLocale();
  const today = getAdmissionDate();
  return (
    <main>
      <Header />

      <div className="page-container">
        <RoutePlanner initialDocumentCountry={initialDocumentCountry} />
        {/* Owner decision 2026-12-06 (mockup "Variant 4 B", like Airbnb). */}
        <HomeUniversities today={today} locale={locale} />
        <HomeCountries />
        <HomePlanBanner today={today} />
        <HomeSections today={today} locale={locale} />
      </div>
    </main>
  );
}
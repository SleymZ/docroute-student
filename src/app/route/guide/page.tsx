import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";

import { CountryGuideScreen } from "@/components/CountryGuideScreen";
import { Header } from "@/components/Header";
import { prepareServerLocale } from "@/i18n/server";
import { getAdmissionDate } from "@/lib/admission-date";
import { translatedMetadata } from "@/lib/page-metadata";

const metadata: Metadata = {
  title: "Residence guide: work, family and business in Europe",
  description:
    "Source-linked residence checklists for work, family and business in every EU country and Switzerland, with notes for your passport.",
  // The chosen situation lives in the URL.
  robots: { index: false, follow: false },
};

export function generateMetadata() {
  return translatedMetadata(metadata);
}

export default async function CountryGuidePage() {
  await prepareServerLocale();
  await connection();
  return (
    <main>
      <Header />
      <Suspense fallback={null}>
        <CountryGuideScreen asOfDate={getAdmissionDate()} />
      </Suspense>
    </main>
  );
}

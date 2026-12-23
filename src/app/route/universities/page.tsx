import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { prepareServerLocale } from "@/i18n/server";
import { getAdmissionDate } from "@/lib/admission-date";
import { translatedMetadata } from "@/lib/page-metadata";

import { Header } from "@/components/Header";
import { UniversityResults } from "@/components/UniversityResults";

const metadata: Metadata = {
  title: "Personalised university matches",
  robots: {
    index: false,
    follow: false,
  },
};

export function generateMetadata() {
  return translatedMetadata(metadata);
}

export default async function RouteUniversityResultsPage() {
  await prepareServerLocale();
  await connection();
  return (
    <main>
      <Header />

      <Suspense fallback={null}>
        <UniversityResults mode="route" asOfDate={getAdmissionDate()} />
      </Suspense>
    </main>
  );
}

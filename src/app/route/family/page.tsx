import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";

import { Header } from "@/components/Header";
import { PurposeRouteScreen } from "@/components/PurposeRouteScreen";
import { prepareServerLocale } from "@/i18n/server";
import { getAdmissionDate } from "@/lib/admission-date";
import { translatedMetadata } from "@/lib/page-metadata";

const metadata: Metadata = {
  title: "Family route in Slovakia",
  description:
    "Family-reunification residence in Slovakia for relatives of non-EU residents: eligibility, documents, where to apply and duties after arrival.",
  // Answers live in the URL.
  robots: { index: false, follow: false },
};

export function generateMetadata() {
  return translatedMetadata(metadata);
}

export default async function FamilyRoutePage() {
  await prepareServerLocale();
  await connection();
  return (
    <main>
      <Header />
      <Suspense fallback={null}>
        <PurposeRouteScreen kind="family" asOfDate={getAdmissionDate()} />
      </Suspense>
    </main>
  );
}

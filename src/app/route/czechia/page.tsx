import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";

import { CzechiaRouteScreen } from "@/components/CzechiaRouteScreen";
import { Header } from "@/components/Header";
import { prepareServerLocale } from "@/i18n/server";
import { getAdmissionDate } from "@/lib/admission-date";
import { translatedMetadata } from "@/lib/page-metadata";

const metadata: Metadata = {
  title: "Moving to Czechia",
  description:
    "Your residence route for studying or working in Czechia: long-term residence permit for study, employee card, EU Blue Card or EU registration.",
  // Answers (citizenship, residence status) live in the URL.
  robots: {
    index: false,
    follow: false,
  },
};

export function generateMetadata() {
  return translatedMetadata(metadata);
}

export default async function CzechiaRoutePage() {
  await prepareServerLocale();
  await connection();

  return (
    <main>
      <Header />

      <Suspense fallback={null}>
        <CzechiaRouteScreen asOfDate={getAdmissionDate()} />
      </Suspense>
    </main>
  );
}

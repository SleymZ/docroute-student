import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { prepareServerLocale } from "@/i18n/server";
import { getAdmissionDate } from "@/lib/admission-date";
import { translatedMetadata } from "@/lib/page-metadata";

import { Header } from "@/components/Header";
import { RoutePreviewScreen } from "@/components/RoutePreviewScreen";

const metadata: Metadata = {
  title: "Application route preview",
  robots: {
    index: false,
    follow: false,
  },
};

export function generateMetadata() {
  return translatedMetadata(metadata);
}

export default async function RoutePreviewPage() {
  await prepareServerLocale();
  await connection();
  return (
    <main>
      <Header />

      <Suspense fallback={null}>
        <RoutePreviewScreen asOfDate={getAdmissionDate()} />
      </Suspense>
    </main>
  );
}

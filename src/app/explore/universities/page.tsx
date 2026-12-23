import { Suspense } from "react";

import { Header } from "@/components/Header";
import { UniversityResults } from "@/components/UniversityResults";
import { prepareServerLocale } from "@/i18n/server";

export default async function UniversityResultsPage() {
  await prepareServerLocale();
  return (
    <main>
      <Header />

      <Suspense fallback={null}>
        <UniversityResults mode="explore" />
      </Suspense>
    </main>
  );
}

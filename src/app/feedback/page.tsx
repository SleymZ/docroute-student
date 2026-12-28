import type { Metadata } from "next";

import { FeedbackForm } from "@/components/FeedbackForm";
import { LegalPage } from "@/components/LegalPage";
import { prepareServerLocale } from "@/i18n/server";
import { pageMetadata } from "@/lib/page-metadata";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata({
    path: "/feedback",
    title: "Feedback",
    description:
      "Tell DocRoute what is missing, wrong or confusing. Anonymous; no account needed.",
  });
}

export default async function FeedbackPage() {
  await prepareServerLocale();
  return (
    <LegalPage
      title="Help improve DocRoute"
      country="IT"
      thing="online"
      summary={
        <p>
          DocRoute is a free beta. If a rule looks wrong, a step is missing or
          something is hard to understand, say so here. It is anonymous and
          needs no account.
        </p>
      }
    >
      <FeedbackForm title="How useful is DocRoute for you?" main />
    </LegalPage>
  );
}

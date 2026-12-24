import type { Metadata } from "next";

import { Header } from "@/components/Header";
import { PageHead } from "@/components/page/PageHead";
import storyStyles from "@/components/Stories.module.css";

import { PlusThanks } from "./PlusThanks";
import { prepareServerLocale } from "@/i18n/server";
import { translatedMetadata } from "@/lib/page-metadata";

const metadata: Metadata = {
  title: "Thank you",
  robots: { index: false, follow: false },
};

export function generateMetadata() {
  return translatedMetadata(metadata);
}

// Whop sends the buyer here after checkout. Plus is switched on by Whop's
// webhook, not by this page; the page only waits for it to arrive.
export default async function PlusThanksPage() {
  await prepareServerLocale();
  return (
    <main>
      <Header />
      <PageHead country="CH" thing="money">
        <h1>
          Thank you for choosing <span>Plus.</span>
        </h1>
      </PageHead>
      <div className={storyStyles.page}>
        <PlusThanks />
      </div>
    </main>
  );
}

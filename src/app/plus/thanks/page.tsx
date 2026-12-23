import type { Metadata } from "next";

import { Header } from "@/components/Header";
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
      <div className={storyStyles.page}>
        <header className={storyStyles.hero}>
          <div>
            <h1>
              Thank you for choosing <span>Plus.</span>
            </h1>
          </div>
        </header>
        <PlusThanks />
      </div>
    </main>
  );
}

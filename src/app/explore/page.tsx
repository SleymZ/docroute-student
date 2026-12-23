import type { Metadata } from "next";

import { Header } from "@/components/Header";
import { ExploreCatalog } from "@/components/ExploreCatalog";
import { prepareServerLocale } from "@/i18n/server";
import { pageMetadata } from "@/lib/page-metadata";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata({
    path: "/explore",
    title: "Explore European universities",
    description:
      "Browse European universities by destination and study interest, with verified program coverage marked clearly.",
  });
}

export default async function ExplorePage() {
  await prepareServerLocale();
  return (
    <main>
      <Header />
      <ExploreCatalog />
    </main>
  );
}

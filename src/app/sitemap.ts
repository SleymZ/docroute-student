import type { MetadataRoute } from "next";

import type { MovePurpose } from "@/data/move-purposes";
import { DEFAULT_LOCALE, LOCALES, LOCALE_TAGS, localizedPath, type Locale } from "@/i18n/config";
import { countryHref, countryPages } from "@/lib/country-list";
import { indexableUniversityIds } from "@/lib/indexable-universities";
import { LISTED_PASSPORTS, LISTED_PLANS, planLocales } from "@/lib/plan-copy";
import { planPagePath } from "@/lib/plan-pages";
import { hasPlanPage } from "@/lib/plan-steps";
import { getSiteUrl } from "@/lib/site-url";

type Entry = MetadataRoute.Sitemap[number];
type Frequency = Entry["changeFrequency"];

const PURPOSES: MovePurpose[] = ["study", "work", "family", "business"];

/** A page in every language it is complete in: one entry per address, each
 *  naming the others, so a search in Russian finds the Russian page. */
function inEveryLanguage(
  path: string,
  changeFrequency: Frequency,
  priority: number,
  locales: readonly Locale[] = LOCALES,
): Entry[] {
  const siteUrl = getSiteUrl();
  const address = (locale: Locale) => `${siteUrl}${localizedPath(path, locale)}`;
  const languages = {
    ...Object.fromEntries(locales.map((locale) => [LOCALE_TAGS[locale], address(locale)])),
    "x-default": address(DEFAULT_LOCALE),
  };
  return locales.map((locale) => ({ url: address(locale), changeFrequency, priority, alternates: { languages } }));
}

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = getSiteUrl();

  // "Studying in Slovakia" and, for the plans with exact dates, the same
  // page for the passports people search with.
  const plans = countryPages.flatMap((country) =>
    PURPOSES.filter((purpose) => hasPlanPage(country.code, purpose)).map((purpose) => ({
      path: planPagePath(country.code, purpose),
      locales: planLocales(country.code, purpose),
    })),
  );
  const passportPlans = LISTED_PLANS.flatMap(({ to, purpose }) =>
    LISTED_PASSPORTS.map((from) => planPagePath(to, purpose, from)),
  );

  return [
    ...inEveryLanguage("/", "weekly", 1),
    ...inEveryLanguage("/deadlines", "daily", 0.9),
    ...inEveryLanguage("/check", "weekly", 0.9),
    ...plans.flatMap(({ path, locales }) => inEveryLanguage(path, "weekly", 0.85, locales)),
    ...inEveryLanguage("/match", "monthly", 0.8),
    ...inEveryLanguage("/countries", "weekly", 0.8),
    ...inEveryLanguage("/explore", "weekly", 0.8),
    ...inEveryLanguage("/explore/top", "weekly", 0.8),
    ...passportPlans.flatMap((path) => inEveryLanguage(path, "weekly", 0.7)),
    ...countryPages.flatMap((country) => inEveryLanguage(countryHref(country.code), "weekly", 0.7)),
    ...inEveryLanguage("/how-it-works", "monthly", 0.6),
    // Facts about programmes stay in English, so these have one address.
    ...indexableUniversityIds().map((id) => ({
      url: `${siteUrl}/universities/${encodeURIComponent(id)}`,
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
    ...inEveryLanguage("/stories", "weekly", 0.5),
    ...["/plus", "/feedback", "/contact", "/terms", "/privacy", "/cookies"].map((path) => ({
      url: `${siteUrl}${path}`,
      changeFrequency: "yearly" as const,
      priority: 0.3,
    })),
  ];
}

import type { MovePurpose } from "@/data/move-purposes";
import { LOCALES, type Locale } from "@/i18n/config";

// Titles of the plan pages. Slovakia and Czechia, the countries with exact
// dates, have their own wording, because people search for them by name and
// other languages need the name in the right case; the rest use a template.

type Copy = { heading: string; title: string };

const own: Record<string, Copy> = {
  "SK-study": {
    heading: "Studying in Slovakia: every paper and its date",
    title: "Student residence permit in Slovakia: documents and dates",
  },
  "SK-work": {
    heading: "Working in Slovakia: every paper and its date",
    title: "Work permit in Slovakia: documents and dates",
  },
  "SK-family": {
    heading: "Joining family in Slovakia: every paper and its date",
    title: "Family reunification in Slovakia: documents and dates",
  },
  "SK-business": {
    heading: "Doing business in Slovakia: every paper and its date",
    title: "Business residence permit in Slovakia: documents and dates",
  },
  "CZ-study": {
    heading: "Studying in Czechia: every paper and its date",
    title: "Student residence permit in Czechia: documents and dates",
  },
  "CZ-work": {
    heading: "Working in Czechia: every paper and its date",
    title: "Employee card in Czechia: documents and dates",
  },
  "CZ-family": {
    heading: "Joining family in Czechia: every paper and its date",
    title: "Family reunification in Czechia: documents and dates",
  },
  "CZ-business": {
    heading: "Doing business in Czechia: every paper and its date",
    title: "Business visa in Czechia: documents and dates",
  },
};

const general: Record<MovePurpose, (country: string) => Copy> = {
  study: (country) => ({
    heading: `${country}: steps for studying`,
    title: `${country}: student residence permit, documents and steps`,
  }),
  work: (country) => ({
    heading: `${country}: steps for working`,
    title: `${country}: work permit, documents and steps`,
  }),
  family: (country) => ({
    heading: `${country}: steps for joining family`,
    title: `${country}: family reunification, documents and steps`,
  }),
  business: (country) => ({
    heading: `${country}: steps for doing business`,
    title: `${country}: business residence permit, documents and steps`,
  }),
};

export function planCopy(to: string, countryName: string, purpose: MovePurpose): Copy {
  return own[`${to}-${purpose}`] ?? general[purpose](countryName);
}

/** Passports with a page of their own in search results: the large groups
 *  of foreigners in Slovakia and Czechia, and passports whose steps differ
 *  (legalisation, special procedures, restrictions). Every other passport
 *  works too, it is only not listed. */
export const LISTED_PASSPORTS = [
  "UA", "KZ", "UZ", "KG", "TJ", "AZ", "GE", "AM", "MD", "TR", "RS", "RU", "BY",
  "IN", "PK", "BD", "NP", "LK", "CN", "VN", "ID", "PH", "NG", "GH", "EG", "MA", "IR", "BR", "CO", "MX",
] as const;

export const LISTED_PLANS: ReadonlyArray<{ to: string; purpose: MovePurpose }> = [
  { to: "SK", purpose: "study" },
  { to: "SK", purpose: "work" },
  { to: "CZ", purpose: "study" },
  { to: "CZ", purpose: "work" },
];

/** Languages in which every step of a plan is translated. The other
 *  languages show some steps in English, so search engines are not pointed
 *  to them (tests/timetable-i18n.test.ts checks both lists). */
export function planLocales(to: string, purpose: MovePurpose): readonly Locale[] {
  return LISTED_PLANS.some((plan) => plan.to === to && plan.purpose === purpose) ? LOCALES : ["en", "ru"];
}

export const isListedPassport = (code: string) => (LISTED_PASSPORTS as readonly string[]).includes(code);

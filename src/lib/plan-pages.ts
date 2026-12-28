import type { MovePurpose } from "@/data/move-purposes";
import { REGION_NAMES } from "@/data/region-names";
import { findCountryPage, countryPages } from "@/lib/country-list";
import { timetableParams, type TimetableQuery } from "@/lib/timetable";

// Addresses of the plan pages: /move/slovakia/study and, for one passport,
// /move/slovakia/study/kazakhstan. Readable words, because people see them
// in search results and send them to each other.

const PURPOSES: readonly MovePurpose[] = ["study", "work", "family", "business"];

export function slugOf(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const passportSlugs = new Map(Object.entries(REGION_NAMES).map(([code, name]) => [code, slugOf(name)]));
const passportCodes = new Map([...passportSlugs].map(([code, slug]) => [slug, code]));
const countrySlugs = new Map(countryPages.map((page) => [page.code, slugOf(page.name)]));
const countryCodes = new Map([...countrySlugs].map(([code, slug]) => [slug, code]));

export function countryFromSlug(slug: string): string | null {
  return countryCodes.get(slug) ?? null;
}

export function passportFromSlug(slug: string): string | null {
  return passportCodes.get(slug) ?? null;
}

export function purposeFromSlug(slug: string): MovePurpose | null {
  return PURPOSES.find((purpose) => purpose === slug) ?? null;
}

export function planPagePath(to: string, purpose: MovePurpose, from?: string | null): string {
  const base = `/move/${countrySlugs.get(to) ?? slugOf(findCountryPage(to)?.name ?? to)}/${purpose}`;
  const passport = from ? passportSlugs.get(from) : null;
  return passport ? `${base}/${passport}` : base;
}

/** The plan page for a timetable, with the chosen date and field. */
export function planPath(query: TimetableQuery): string {
  const params = timetableParams(query);
  for (const name of ["from", "to", "for"]) params.delete(name);
  return `${planPagePath(query.to, query.purpose, query.from)}?${params.toString()}`;
}

import { verifiedPrograms } from "@/data/verified-programs";
import { countryPages, purposeRoute, type CountryPurpose } from "@/lib/country-list";
import { studyResidenceCountries } from "@/lib/country-match";
import { timetableDestinations } from "@/lib/timetable";

/** How much of a move the site has checked: exact dates, checked steps
 *  without dates, or only the official page. */
export type CoverageLevel = "dates" | "steps" | "links";

export const coverageNames: Record<CoverageLevel, string> = {
  dates: "Exact dates",
  steps: "Checked steps",
  links: "Official page",
};

export const coveragePurposes = ["study", "work", "family", "business"] as const;
export type CoveragePurpose = (typeof coveragePurposes)[number];

export type CoverageRow = {
  code: string;
  name: string;
  levels: Record<CoveragePurpose, CoverageLevel>;
  /** The best of the four, for sorting and for the map. */
  best: CoverageLevel;
  programmes: number;
};

const order: CoverageLevel[] = ["dates", "steps", "links"];

/** Every country page with its levels, the best known first. */
export function coverageRows(): CoverageRow[] {
  const dated = new Set(timetableDestinations().flatMap((item) => (item.coverage === "dates" ? [item.code] : [])));
  const programmes = new Map<string, number>();
  for (const program of verifiedPrograms) {
    programmes.set(program.countryCode, (programmes.get(program.countryCode) ?? 0) + 1);
  }
  const sequence = timetableDestinations().map((item) => item.code);
  return countryPages
    .map(({ code, name }): CoverageRow => {
      const other = (purpose: CountryPurpose): CoverageLevel =>
        purposeRoute(code, purpose).coverage === "verified" ? (dated.has(code) ? "dates" : "steps") : "links";
      const levels = {
        study: dated.has(code) ? "dates" : studyResidenceCountries.has(code) ? "steps" : "links",
        work: other("work"),
        family: other("family"),
        business: other("business"),
      } satisfies Record<CoveragePurpose, CoverageLevel>;
      const count = programmes.get(code) ?? 0;
      const best = order.find((level) => Object.values(levels).includes(level)) ?? "links";
      return { code, name, levels, best, programmes: count };
    })
    .sort((a, b) => sequence.indexOf(a.code) - sequence.indexOf(b.code));
}

/** Countries where something is checked: rules of a permit or programmes. */
export const checkedCoverage = () => coverageRows().filter((row) => row.best !== "links" || row.programmes > 0);

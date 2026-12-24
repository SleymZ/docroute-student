import type { CSSProperties } from "react";

import type { Stop } from "@/lib/timetable";

// The house the site is painted on (2026-12-24): what stands behind each
// picture in public/house and which paint each country gets. The pictures
// come from design/house/house.py.

/** Paint of a facade by day and under the moon. Light enough by day for dark
 *  lettering, dark enough at night for light lettering: 6:1 and more. */
const pigments: Record<string, readonly [day: string, night: string]> = {
  // The Blue Church in Bratislava, and the site itself.
  SK: ["#8dbbe2", "#20356f"],
  // The apricot arcades of Telč.
  CZ: ["#f2b98c", "#51304f"],
  // Schönbrunn yellow.
  AT: ["#f3d077", "#47432f"],
  DE: ["#b6d09e", "#1f4438"],
  CH: ["#9dd3c2", "#0f4650"],
  // The old town squares of Wrocław and Poznań.
  PL: ["#f2a79d", "#5a2a45"],
  // Brick.
  NL: ["#e59c80", "#57303a"],
  BE: ["#e6ab8d", "#523036"],
  BG: ["#d6b5dc", "#42305f"],
  CY: ["#f3c992", "#4a3a33"],
  DK: ["#f2a581", "#533038"],
  EE: ["#f1b5b0", "#54304a"],
  ES: ["#f5c86f", "#48402f"],
  FI: ["#f2d78c", "#424234"],
  FR: ["#cbc6ea", "#36336c"],
  GR: ["#9ccaee", "#1b3b72"],
  HR: ["#f1b481", "#50323a"],
  HU: ["#f0c36f", "#4a3d30"],
  IE: ["#8fd1b6", "#13473f"],
  IS: ["#a1c9de", "#1d3e63"],
  IT: ["#eeaa76", "#503138"],
  LI: ["#aac8e3", "#20396c"],
  LT: ["#f2d17e", "#444030"],
  LU: ["#cfc4e4", "#3b3068"],
  LV: ["#a9d1a6", "#1c443c"],
  MT: ["#f2d18b", "#463f31"],
  NO: ["#eca093", "#552c42"],
  PT: ["#93c3e6", "#1c3b70"],
  RO: ["#e9b2bb", "#502b4c"],
  SE: ["#efa28b", "#54303e"],
  SI: ["#aad5b3", "#174540"],
};

export const pigmentOf = (country: string) => pigments[country] ?? pigments.SK;

/** Paints everything inside the element in the colours of a country. */
export function paint(country: string): CSSProperties {
  const [day, night] = pigmentOf(country);
  return { "--pigment": day, "--pigment-night": night } as CSSProperties;
}

/** How many flats and unlit windows are rendered. */
export const FLATS = 20;
export const UNLIT = 4;

/** A flat for the n-th window. Neighbours never repeat: 7 and 20 share no
 *  divisor, so all twenty come up before the first one returns. */
export const flatAt = (index: number) => two((index * 7) % FLATS);
export const unlitAt = (index: number) => two((index * 3 + 1) % UNLIT);
const two = (value: number) => String(value).padStart(2, "0");

/** The things on the sill of a step. */
export type SillThing =
  | "apply"
  | "card"
  | "civil"
  | "contract"
  | "entrance"
  | "file"
  | "insurance"
  | "legalise"
  | "medical"
  | "money"
  | "official"
  | "online"
  | "record"
  | "report"
  | "setup"
  | "vacancy";

const exact: Record<string, SillThing> = {
  apply: "apply",
  entrance: "entrance",
  vacancy: "vacancy",
  contract: "contract",
  setup: "setup",
  civil: "civil",
  record: "record",
  legalise: "legalise",
  file: "file",
  report: "report",
  insurance: "insurance",
  medical: "medical",
  permit: "card",
  card: "card",
  official: "official",
};

// The steps of the country guides have ids like "at-study-housing". The
// first rule that fits wins, so the narrow words come first.
const byWord: ReadonlyArray<readonly [RegExp, SillThing]> = [
  [/insurance/, "insurance"],
  [/money|fees?$|income|salary|livelihood|financing/, "money"],
  [/portal|-mos$/, "online"],
  [/german|language/, "entrance"],
  [/degree|qualification/, "apply"],
  [/employer|priority/, "vacancy"],
  [/conditions|-plan$/, "contract"],
  [/company|interest/, "setup"],
  [/housing|register|meldezettel|notice/, "report"],
  [/permit|fingerprints/, "card"],
  [/proofs/, "legalise"],
  [/documents/, "record"],
  [/visa|where|apply/, "file"],
];

export function sillThing(stop: Pick<Stop, "id">): SillThing {
  return exact[stop.id] ?? byWord.find(([word]) => word.test(stop.id))?.[1] ?? "official";
}

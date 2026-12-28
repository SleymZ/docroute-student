import type { CSSProperties } from "react";

import type { Stop } from "@/lib/timetable";

// What stands behind each picture in public/house, and which plaster each
// country gets. The pictures come from design/house/house.py; the whole
// houses of the home page are in src/lib/street.ts.

/** Plaster of a facade in the sun and in the evening. The first seven are the
 *  walls of the street on the home page (design/house/street.py), so a plan
 *  stands on the house it belongs to. All of them are quiet: text is read on
 *  them. 9:1 and more with the ink of the theme. */
const pigments: Record<string, readonly [day: string, night: string]> = {
  // The Blue Church in Bratislava, and the site itself.
  SK: ["#bed0dc", "#26334b"],
  // The apricot arcades of Telč.
  CZ: ["#e4cbb4", "#3e2d23"],
  // Schönbrunn yellow.
  AT: ["#e2d1af", "#403223"],
  DE: ["#dbd6ca", "#3c3a3f"],
  CH: ["#d8c4b1", "#35241b"],
  // The old town squares of Wrocław and Poznań.
  PL: ["#e1cac3", "#3c2b30"],
  // Brick.
  NL: ["#dfbfb2", "#3b211c"],
  BE: ["#e6c6b7", "#3a2b24"],
  BG: ["#dbc5df", "#352b37"],
  CY: ["#dfcab0", "#372d20"],
  DK: ["#e6c6b7", "#3a2b24"],
  EE: ["#e8c4c0", "#3b2a28"],
  ES: ["#dbccaf", "#352e20"],
  FI: ["#d8cdaf", "#342f20"],
  FR: ["#cec9e8", "#2f2d3b"],
  GR: ["#b7d2e7", "#23313b"],
  HR: ["#e3c8b3", "#392c22"],
  HU: ["#dbccaf", "#362e20"],
  IE: ["#b5d7c8", "#22332c"],
  IS: ["#b3d3e5", "#22313a"],
  IT: ["#e3c8b3", "#392c22"],
  LI: ["#b8d1e8", "#24313c"],
  LT: ["#d9cdaf", "#342f20"],
  LU: ["#d2c8e6", "#312c3a"],
  LV: ["#bed5bc", "#273327"],
  MT: ["#daccaf", "#352e20"],
  NO: ["#e8c4be", "#3b2a27"],
  PT: ["#b6d2e7", "#23313b"],
  RO: ["#e7c3c9", "#3b2a2d"],
  SE: ["#e7c5bb", "#3b2b26"],
  SI: ["#bbd6c0", "#263328"],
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
  | "fee"
  | "file"
  | "insurance"
  | "legalise"
  | "letter"
  | "medical"
  | "money"
  | "official"
  | "online"
  | "photos"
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

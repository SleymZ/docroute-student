import measures from "@/data/street.json";
import { coverageRows, type CoverageLevel, type CoveragePurpose } from "@/lib/coverage";

// The street on the home page: seven countries where something is checked,
// one house each, and four windows in every house, one for each reason to
// move. The houses are rendered by design/house/street.py, which also says
// where every window is (src/data/street.json, in % of the picture).

/** From the left end of the street to the right one. */
export const streetOrder = ["SK", "CZ", "AT", "DE", "CH", "PL", "NL"] as const;
export type StreetCode = (typeof streetOrder)[number];

/** The square at the right end, with a signpost for everyone whose house is
 *  not in this street. */
export const streetSquare = measures.square;

/** Metres of the picture from the road to the sky. */
export const STREET_HEIGHT = measures.SK.height;

export type StreetWindow = {
  purpose: CoveragePurpose;
  level: CoverageLevel;
  /** % of the picture. The label starts at `foot`, under the sill. */
  left: number;
  right: number;
  top: number;
  foot: number;
};

export type StreetHouse = {
  code: StreetCode;
  name: string;
  /** In metres. */
  width: number;
  /** Where the name is lettered, % from the top. */
  sign: number;
  windows: StreetWindow[];
};

/** Upper floor first, the way people read. */
const order: readonly CoveragePurpose[] = ["study", "work", "family", "business"];

export function streetHouses(): StreetHouse[] {
  const rows = new Map(coverageRows().map((row) => [row.code, row]));
  return streetOrder.map((code) => {
    const { width, name: sign, windows } = measures[code];
    const row = rows.get(code);
    if (!row) throw new Error(`No country page for the house ${code}`);
    return {
      code,
      name: row.name,
      width,
      sign,
      windows: order.map((purpose) => {
        const { left, right, top, foot } = windows[purpose];
        return { purpose, level: row.levels[purpose], left, right, top, foot };
      }),
    };
  });
}

/** A window is lit when we have checked the papers and the steps behind it. */
export const isLit = (window: Pick<StreetWindow, "level">) => window.level !== "links";

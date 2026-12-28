import { apostilleEntryIntoForce, apostilleObjections, apostilleParties } from "@/data/citizenship-lists";

// How official papers of one country are made valid in another. On its own,
// so that the paper check in the browser does not load the whole timetable.

export type Legalisation = "apostille" | "legalisation" | "either";

/** Whether this passport's official papers get an apostille for this
 *  country or need the longer legalisation (Hague Conference status table). */
export function legalisationFor(from: string, to: string, asOf: string): Legalisation {
  if (from === "ZZ") return "either";
  const inForceFrom = apostilleEntryIntoForce[from];
  if (inForceFrom && asOf < inForceFrom) return "legalisation";
  if (!apostilleParties.includes(from)) return "legalisation";
  if (apostilleObjections[from]?.includes(to)) return "legalisation";
  return "apostille";
}

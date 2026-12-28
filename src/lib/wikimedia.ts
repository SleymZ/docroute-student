/**
 * Photos of universities come from Wikidata and Wikimedia Commons. This file
 * keeps the three things that can go wrong there out of the page: an answer
 * "too busy" that would be remembered, a logo in place of a photo, and a
 * building of a university with the same name in another country.
 */

type Failure = { error?: { code?: string } };

/**
 * One question, remembered for `seconds`.
 *
 * "Too busy, try again later" also comes with status 200, and the cache would
 * keep it as long as a real answer. So such an answer is asked for once more
 * past the cache, and a second one is an error for the caller.
 */
export async function askWikimedia<T>(
  url: URL | string,
  { headers, seconds }: { headers: Record<string, string>; seconds: number },
): Promise<T> {
  const ask = async (init: RequestInit & { next?: { revalidate: number } }) => {
    const response = await fetch(url, { headers, ...init });
    if (!response.ok) throw new Error(`Wikimedia returned ${response.status}`);
    return (await response.json()) as T & Failure;
  };

  let answer = await ask({ next: { revalidate: seconds } });
  if (answer.error) answer = await ask({ cache: "no-store" });
  if (answer.error) throw new Error(`Wikimedia: ${answer.error.code ?? "unknown error"}`);
  return answer;
}

/** How long to remember an answer: a photo, none found, a question that failed. */
export const REMEMBER = {
  photo: 60 * 60 * 24 * 30,
  none: 60 * 60 * 24,
  failure: 60 * 5,
} as const;

const NOT_A_PHOTO =
  /\b(logo\w*|seal|emblem|crest|coat of arms|wordmark|wappen|siegel|escudo|blason|stemma|grb|erb|znak|herb)\b/i;

/** Whether a file of Commons is a photo. Logos and coats of arms stand in the
 *  same field of Wikidata, mostly as SVG or PNG. */
export function isPhotoFile(fileName: string): boolean {
  return /\.(jpe?g|tiff?|webp)$/i.test(fileName) && !NOT_A_PHOTO.test(fileName.replaceAll("_", " "));
}

/** The countries of our list in Wikidata (property P17). */
const WIKIDATA_COUNTRY: Record<string, readonly string[]> = {
  AD: ["Q228"], AL: ["Q222"], AT: ["Q40"], BA: ["Q225"], BE: ["Q31"], BG: ["Q219"], BY: ["Q184"],
  CH: ["Q39"], CY: ["Q229"], CZ: ["Q213"], DE: ["Q183"], DK: ["Q35", "Q756617"], EE: ["Q191"],
  ES: ["Q29"], FI: ["Q33"], FR: ["Q142"], GB: ["Q145"], GR: ["Q41"], HR: ["Q224"], HU: ["Q28"],
  IE: ["Q27"], IS: ["Q189"], IT: ["Q38"], LI: ["Q347"], LT: ["Q37"], LU: ["Q32"], LV: ["Q211"],
  MD: ["Q217"], ME: ["Q236"], MK: ["Q221"], MT: ["Q233"], NL: ["Q55", "Q29999"], NO: ["Q20"],
  PL: ["Q36"], PT: ["Q45"], RO: ["Q218"], RS: ["Q403"], RU: ["Q159"], SE: ["Q34"], SI: ["Q215"],
  SK: ["Q214"], SM: ["Q238"], TR: ["Q43"], UA: ["Q212"], VA: ["Q237"], XK: ["Q1246", "Q403"],
};

export type WikidataClaim = { mainsnak?: { datavalue?: { value?: unknown } } };

/** Whether an entry of Wikidata can be the university of this country. One
 *  that names no country at all is left to its name. */
export function isInCountry(countries: readonly WikidataClaim[] | undefined, code: string): boolean {
  const expected = WIKIDATA_COUNTRY[code];
  const found = (countries ?? []).flatMap((claim) => {
    const value = claim.mainsnak?.datavalue?.value as { id?: string } | undefined;
    return value?.id ? [value.id] : [];
  });
  return !expected || found.length === 0 || found.some((id) => expected.includes(id));
}

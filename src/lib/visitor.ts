import { headers } from "next/headers";

import { isCitizenshipCode } from "@/data/region-names";
import type { Locale } from "@/i18n/config";
import { isEuEeaSwiss } from "@/lib/passport-track";

// The passport the form starts with. Where the visit comes from outside the
// EU it is that country (Vercel adds it from the IP address; it is used for
// this once and never stored). People who already live in the EU and look at
// this page mostly hold another passport, so there, and without a known
// country, it is an example for the language.
const examples: Record<Locale, string> = { en: "IN", ru: "KZ", es: "CO", zh: "CN", hi: "IN" };

export async function startingPassport(locale: Locale): Promise<string> {
  const code = (await headers()).get("x-vercel-ip-country")?.toUpperCase() ?? "";
  return isCitizenshipCode(code) && code !== "ZZ" && !isEuEeaSwiss(code) ? code : examples[locale];
}

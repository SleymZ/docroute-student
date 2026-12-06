import { officialLanguages } from "@/data/country-lifestyle";
import { findResidenceStatusConflict, isEuEeaSwissCitizen } from "@/lib/profile-options";
import type { CurrentResidenceStatus } from "@/types/admission";

// Quick check (owner request 2026-12-07): the languages a student could
// study in at the destination: English plus its official languages.
const extraStudyLanguages: Record<string, readonly string[]> = { CH: ["de", "fr", "it"] };
export function quickStudyLanguageCodes(countryCode: string) {
  const local =
    (officialLanguages as Record<string, readonly string[] | undefined>)[countryCode] ??
    extraStudyLanguages[countryCode] ??
    [];
  return [...new Set(["en", ...local.filter((code) => code !== "ga")])];
}

/** Status for the quick check: keep a saved one that fits, else derive it from citizenship. */
export function quickResidenceStatus(
  citizenship: string,
  saved: CurrentResidenceStatus | "",
): CurrentResidenceStatus {
  if (saved && !findResidenceStatusConflict(citizenship, saved)) return saved;
  return isEuEeaSwissCitizen(citizenship) ? "eu-eea-swiss-passport" : "non-eu-passport-no-residence";
}

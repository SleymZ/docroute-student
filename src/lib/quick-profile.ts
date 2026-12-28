import { officialLanguages } from "@/data/country-lifestyle";
import { findResidenceStatusConflict, isEuEeaSwissCitizen } from "@/lib/profile-options";
import type { ApplicantLanguage, CefrLevel, CurrentResidenceStatus } from "@/types/admission";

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

type Row = ApplicantLanguage & { id: string };

/**
 * Quick answers merged into the full list of languages: a chosen language
 * gets its level and "would study in it"; an unchosen one the student saved
 * before stays, with its level and proof, just not as a study language
 * (Codex review). The form's default English row (not saved) is dropped.
 */
export function mergeQuickStudyLanguages<T extends Row>(
  languages: readonly T[],
  candidates: readonly string[],
  chosen: Readonly<Record<string, CefrLevel>>,
): Row[] {
  const merged: Row[] = languages
    .filter((language) => language.code)
    .flatMap((language): Row[] => {
      if (!candidates.includes(language.code)) return [language];
      const level = chosen[language.code];
      if (level) return [{ ...language, level, willingToStudyIn: true }];
      return language.id.startsWith("saved-language-")
        ? [{ ...language, willingToStudyIn: false }]
        : [];
    });
  for (const code of candidates) {
    if (chosen[code] && !merged.some((language) => language.code === code)) {
      merged.push({ id: `quick-${code}`, code, level: chosen[code], willingToStudyIn: true, proof: "none" });
    }
  }
  return merged;
}

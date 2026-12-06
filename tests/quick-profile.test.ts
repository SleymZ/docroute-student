import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { mergeQuickStudyLanguages, quickResidenceStatus, quickStudyLanguageCodes } from "../src/lib/quick-profile";

const root = process.env.REPO_ROOT ?? process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");

test("quick check offers English plus the destination's languages", () => {
  assert.deepEqual(quickStudyLanguageCodes("SK"), ["en", "sk"]);
  assert.deepEqual(quickStudyLanguageCodes("CZ"), ["en", "cs"]);
  assert.deepEqual(quickStudyLanguageCodes("AT"), ["en", "de"]);
  assert.deepEqual(quickStudyLanguageCodes("IE"), ["en"]);
  assert.deepEqual(quickStudyLanguageCodes("CH"), ["en", "de", "fr", "it"]);
  assert.deepEqual(quickStudyLanguageCodes("XX"), ["en"]);
});

test("quick check derives the residence status from citizenship, keeping a saved one that fits", () => {
  assert.equal(quickResidenceStatus("UA", ""), "non-eu-passport-no-residence");
  assert.equal(quickResidenceStatus("DE", ""), "eu-eea-swiss-passport");
  assert.equal(quickResidenceStatus("UA", "temporary-protection"), "temporary-protection");
  // A saved status that contradicts the citizenship is replaced.
  assert.equal(quickResidenceStatus("UA", "eu-eea-swiss-passport"), "non-eu-passport-no-residence");
});

test("study profile opens as a quick check unless the full form is asked for or a profile is edited", () => {
  const form = read("src/components/ApplicantProfileForm.tsx");
  assert.match(form, /searchParams\.get\("full"\) === "1" \|\| parseApplicantProfile\(searchParams\) \? "full" : "quick"/);
  assert.match(form, /QUICK CHECK · ABOUT A MINUTE/);
  assert.match(form, /if \(quick\) profileParams\.set\("quick", "1"\)/);
  assert.match(form, /setMode\("full"\)/);
  const results = read("src/components/UniversityResults.tsx");
  assert.match(results, /searchParams\.get\("quick"\) === "1"/);
  assert.match(results, /&full=1/);
});

test("every language the quick check can offer for a highlighted country has a name in the form", () => {
  const form = read("src/components/ApplicantProfileForm.tsx");
  for (const country of ["SK", "CZ", "DE", "AT", "NL", "PL", "HU", "HR", "IT", "FI", "LT", "IE", "CH"]) {
    for (const code of quickStudyLanguageCodes(country)) {
      assert.match(form, new RegExp(`\\{ code: "${code}", name: "`), `${country}:${code}`);
    }
  }
});

test("quick answers keep saved languages and certificates instead of deleting them", () => {
  const saved = [
    { id: "saved-language-0", code: "en", level: "C1" as const, willingToStudyIn: true, proof: "certificate" as const, certificateName: "IELTS 7" },
    { id: "saved-language-1", code: "sk", level: "A2" as const, willingToStudyIn: false, proof: "none" as const },
    { id: "saved-language-2", code: "uk", level: "native" as const, willingToStudyIn: false, proof: "none" as const },
  ];
  // Unchanged answers: nothing is lost.
  const same = mergeQuickStudyLanguages(saved, ["en", "sk"], { en: "C1" });
  assert.deepEqual(same.map((l) => [l.code, l.level, l.willingToStudyIn, l.proof]), [
    ["en", "C1", true, "certificate"], ["sk", "A2", false, "none"], ["uk", "native", false, "none"],
  ]);
  assert.equal(same[0].certificateName, "IELTS 7");
  // Slovak chosen, English unchosen: English stays as a known language.
  const changed = mergeQuickStudyLanguages(saved, ["en", "sk"], { sk: "B2" });
  assert.deepEqual(changed.map((l) => [l.code, l.level, l.willingToStudyIn]), [
    ["en", "C1", false], ["sk", "B2", true], ["uk", "native", false],
  ]);
  // No saved profile: the default English row goes when English is unchosen.
  const fresh = mergeQuickStudyLanguages(
    [{ id: "language-1", code: "en", level: "B2" as const, willingToStudyIn: true, proof: "none" as const }],
    ["en", "sk"],
    { sk: "C1" },
  );
  assert.deepEqual(fresh.map((l) => [l.code, l.level, l.willingToStudyIn]), [["sk", "C1", true]]);
});

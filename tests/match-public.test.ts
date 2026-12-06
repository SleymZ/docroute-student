import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { needsAccount } from "../src/lib/access";
import { decodeMatchAnswers, encodeMatchAnswers, parseMatchAnswers } from "../src/lib/country-match-answers";

const root = process.env.REPO_ROOT ?? process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");

const sample = parseMatchAnswers({
  version: 1,
  purpose: "study",
  citizenship: "KZ",
  livesIn: "KZ",
  residentWhereLives: false,
  education: "secondary",
  languages: [
    { code: "ru", level: "fluent" },
    { code: "en", level: "good" },
  ],
  study: { field: "Computer Science", english: true },
  work: null,
  family: null,
  business: null,
  lifestyle: {
    city: "both",
    winter: "ok",
    summer: "ok",
    budget: "tight",
    rhythm: "balanced",
    language: "either",
    people: "mix",
    safety: "very",
    jobs: "matters",
  },
});

test("quiz answers survive the trip through the address", () => {
  assert.ok(sample, "the sample answers are valid");
  const encoded = encodeMatchAnswers(sample);
  assert.match(encoded, /^[A-Za-z0-9_-]+$/);
  assert.deepEqual(decodeMatchAnswers(encoded), sample);
});

test("broken or oversized answers in the address are ignored", () => {
  assert.equal(decodeMatchAnswers(undefined), null);
  assert.equal(decodeMatchAnswers(""), null);
  assert.equal(decodeMatchAnswers("not base64!"), null);
  assert.equal(decodeMatchAnswers("e30"), null); // {} is not a valid answer set
  assert.equal(decodeMatchAnswers("a".repeat(7000)), null);
});

test("guests can take the country match; the profile page still needs an account", () => {
  assert.equal(needsAccount("/match"), false);
  assert.equal(needsAccount("/account/match"), true);
  const page = read("src/app/match/page.tsx");
  assert.match(page, /userId=\{null\}/);
  // Saving is a POST server action, never a side effect of opening a link.
  assert.doesNotMatch(page, /saveMoveProfile/);
  assert.match(page, /<form action=\{saveMatchAnswers\}>/);
  assert.match(read("src/app/match/actions.ts"), /^"use server";/);
  assert.match(read("src/app/match/actions.ts"), /saveMoveProfile\(supabase, user\.id, answers\)/);
  // The goal picked on the home page survives for signed-in people.
  assert.match(page, /\/account\/match\?edit=1&purpose=\$\{purpose\}/);
  assert.match(read("src/app/account/match/page.tsx"), /initialPurpose=\{initialPurpose\}/);
  // Editing unsaved answers is never redirected away (they would be lost).
  assert.match(page, /if \(userId && !answers && !editing\)/);
  assert.match(page, /signUpHref\(saveTarget\)/);
  assert.match(read("src/components/match/CountryMatchQuiz.tsx"), /router\.push\(`\/match\?a=\$\{encodeMatchAnswers\(answers\)\}`\)/);
  assert.match(read("src/components/home/PhoneMatchTeaser.tsx"), /href="\/match"/);
});

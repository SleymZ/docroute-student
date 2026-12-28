import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { filingCountries } from "@/data/filing-papers";
import { browserStorageItems } from "@/data/legal";
import { movePurposes } from "@/data/move-purposes";
import { applicationName, embassyLetter, officeCountry, officeDate, sheetRows, sheetWords } from "@/lib/office-sheet";
import { buildFolder, checkFolder, checkPath, daysBetween, parseFilingQuery, whoMayApply, type FilingQuery } from "@/lib/paper-check";
import { paperExample } from "@/lib/paper-example";
import { folderKey, PAPERS_STORAGE_KEY, readFolders } from "@/lib/paper-storage";
import { addDays } from "@/lib/residence/deadlines";

const root = process.env.REPO_ROOT ?? process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");
const today = "2026-12-28";
const query = (patch: Partial<FilingQuery> = {}): FilingQuery => ({
  from: "UA",
  to: "SK",
  purpose: "study",
  who: "student",
  on: "2027-06-03",
  ...patch,
});

test("ticks and dates stay in the browser, and a broken entry never breaks the page", () => {
  for (const raw of [null, undefined, "", "{", "null", "[]", '"text"', "7"]) assert.deepEqual(readFolders(raw), {}, String(raw));
  const stored = {
    "SK-study-student": {
      lived: ["PL", "Poland", 7],
      papers: {
        passport: { have: true, until: "2031-04-01", note: "secret" },
        "record:UA": { have: "yes", issued: "2027-02-31", stamp: "maybe", translated: "yes" },
        admission: "broken",
      },
    },
    "CZ-work-worker": null,
  };
  assert.deepEqual(readFolders(JSON.stringify(stored)), {
    "SK-study-student": {
      lived: ["PL"],
      papers: { passport: { have: true, until: "2031-04-01" }, "record:UA": { translated: "yes" }, admission: {} },
    },
  });
  // Another purpose or another person has a folder of its own.
  assert.notEqual(folderKey(query()), folderKey(query({ who: "pupil" })));
  assert.notEqual(folderKey(query()), folderKey(query({ to: "CZ" })));
  // The cookie page names it, and nothing sends it anywhere.
  assert.ok(browserStorageItems.some((item) => item.name === PAPERS_STORAGE_KEY));
  assert.doesNotMatch(read("src/hooks/usePaperFolder.ts"), /supabase|fetch\(/);
  const question = read("src/components/check/PriceQuestion.tsx");
  assert.doesNotMatch(question, /usePaperFolder|localStorage/);
});

test("the list for the office names every paper of the folder in its own language", () => {
  for (const to of filingCountries) {
    for (const { id: purpose } of movePurposes) {
      for (const who of whoMayApply(to, purpose)) {
        const item = query({ to, purpose, who });
        const { results } = checkFolder(item, {}, [], today);
        const rows = sheetRows(results, to);
        const name = `${to} ${purpose} ${who}`;
        // The fee is no paper, everything else that has to be there is.
        assert.ok(!rows.some((row) => row.id === "fee"), name);
        assert.ok(rows.length >= buildFolder(item).length - 2, name);
        for (const row of rows) assert.doesNotMatch(row.name, /undefined|\bthe\b/, `${name}: ${row.name}`);
        assert.match(applicationName(item), to === "SK" ? /^Žiadosť o / : /^Žádost o /);
      }
    }
  }
  assert.equal(officeDate("2027-06-03"), "3. 6. 2027");
  assert.equal(officeCountry("UA", "SK"), "Ukrajina");
  assert.equal(officeCountry("IN", "CZ"), "Indie");
  assert.deepEqual(Object.keys(sheetWords.SK), Object.keys(sheetWords.CZ));
  // A paper that is not ticked has no date on the sheet, one that is skipped is not there.
  const states = {
    "record:UA": { have: true, issued: "2027-03-10" },
    admission: { issued: "2027-03-10" },
    passport: { skip: true },
  };
  const rows = sheetRows(checkFolder(query(), states, [], today).results, "SK");
  assert.equal(rows.find((row) => row.id === "record:UA")?.issued, "10. 3. 2027");
  assert.equal(rows.find((row) => row.id === "admission")?.issued, null);
  assert.ok(!rows.some((row) => row.id === "passport"));
});

test("the letter to the embassy asks for the day and about the stamp, for a child in its own words", () => {
  const letter = (patch: Partial<FilingQuery>) => {
    const item = query(patch);
    return embassyLetter(item, buildFolder(item), today).text;
  };
  assert.match(letter({}), /okolo 3\. 6\. 2027/);
  assert.match(letter({}), /apostille/);
  assert.match(letter({ to: "CZ" }), /kolem 3\. 6\. 2027/);
  assert.match(letter({ purpose: "family", who: "child" }), /za svoje dieťa/);
  assert.match(letter({ to: "CZ", purpose: "family", who: "child" }), /za své dítě/);
  for (const to of filingCountries) assert.doesNotMatch(letter({ to }), /undefined|null/);
});

test("the example on the home page is counted by the check itself", () => {
  // Any passport on any day: also one that needs no permit, and late in the year.
  for (const passport of ["KZ", "UA", "IN", "US", "DE"]) {
    for (const day of [today, "2027-03-01", "2027-07-15", "2027-11-30"]) {
      const example = paperExample(day, passport);
      const name = `${passport} ${day}`;
      assert.ok(example.query.on > day, name);
      assert.equal(daysBetween(example.issued, example.query.on), example.days, name);
      assert.ok(example.days > example.limit, name);
      assert.equal(example.orderFrom, addDays(example.query.on, -example.limit), name);
      const open = example.check.results.filter((item) => !item.ready).map((item) => item.paper.id);
      assert.deepEqual(open, [`record:${example.query.from}`], `${name}: one paper is not ready`);
    }
  }
});

test("every plan with a check opens it with its own answers", () => {
  const path = checkPath(query(), null);
  assert.ok(path?.startsWith("/check?"), String(path));
  const back = parseFilingQuery(new URL(path!, "https://docroute.app").searchParams, today, { from: "KZ", on: "2027-08-01" });
  assert.equal(back.from, "UA");
  assert.equal(back.to, "SK");
  assert.equal(back.purpose, "study");
  // No checked list, no check.
  assert.equal(checkPath({ ...query(), to: "PL" as never }, null), null);
});

test("the check is free to use during the beta and says what it is not", () => {
  const page = read("src/components/check/PaperCheck.tsx");
  assert.match(page, /if \(!access\.plus\) \{\s+return \(/);
  assert.match(read("src/lib/access.ts"), /paperCheck: \["plus"\]/);
  assert.match(read("src/app/sitemap.ts"), /inEveryLanguage\("\/check"/);
  const texts = read("src/app/check/page.tsx") + page;
  assert.match(texts, /not legal advice/i);
});

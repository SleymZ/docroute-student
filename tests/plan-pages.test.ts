import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { REGION_NAMES } from "@/data/region-names";
import { countryPages } from "@/lib/country-list";
import { foldLine, timetableIcs } from "@/lib/ics";
import { LISTED_PASSPORTS, LISTED_PLANS, planCopy } from "@/lib/plan-copy";
import { countryFromSlug, passportFromSlug, planPagePath, planPath, purposeFromSlug, slugOf } from "@/lib/plan-pages";
import { hasPlanPage, planSteps } from "@/lib/plan-steps";
import { buildTimetable, parseTimetableQuery } from "@/lib/timetable";

const root = process.env.REPO_ROOT ?? process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");
const today = "2026-12-23";

test("plan addresses are readable and lead back to the same plan", () => {
  assert.equal(planPagePath("SK", "study"), "/move/slovakia/study");
  assert.equal(planPagePath("CZ", "work", "TR"), "/move/czechia/work/turkiye");
  assert.equal(slugOf("Côte d’Ivoire"), "cote-d-ivoire");
  const slugs = new Set<string>();
  for (const [code, name] of Object.entries(REGION_NAMES)) {
    const slug = slugOf(name);
    assert.match(slug, /^[a-z0-9]+(-[a-z0-9]+)*$/, name);
    assert.ok(!slugs.has(slug), slug);
    slugs.add(slug);
    assert.equal(passportFromSlug(slug), code);
  }
  for (const page of countryPages) assert.equal(countryFromSlug(slugOf(page.name)), page.code);
  assert.equal(countryFromSlug("atlantis"), null);
  assert.equal(purposeFromSlug("holiday"), null);
  const query = parseTimetableQuery(new URLSearchParams("from=KZ&to=SK&for=study&on=2027-09-01&field=Medicine"), today, { from: "KZ" });
  assert.equal(planPath(query), "/move/slovakia/study/kazakhstan?on=2027-09-01&field=Medicine");
});

test("every listed plan has checked steps, each with an official source", () => {
  for (const { to, purpose } of LISTED_PLANS) {
    assert.ok(hasPlanPage(to, purpose));
    for (const from of ["ZZ", ...LISTED_PASSPORTS]) {
      const steps = planSteps(from, to, purpose, today)!;
      const ids = new Set(steps.sources.map((source) => source.id));
      for (const stage of steps.stages) {
        for (const task of stage.tasks) {
          for (const id of task.sourceIds) assert.ok(ids.has(id), `${from} ${to} ${purpose}: ${task.id} → ${id}`);
        }
      }
      // A passport adds its own stage; "any passport" does not.
      assert.equal(steps.stages[0].id.startsWith("citizenship-"), from !== "ZZ", from);
    }
  }
  // Countries with official links only have no page of their own.
  assert.equal(hasPlanPage("ES", "work"), false);
  assert.equal(hasPlanPage("ES", "study"), false);
  assert.equal(hasPlanPage("AT", "family"), true);
});

test("titles name Slovakia and Czechia and are translated in every language", () => {
  const texts = LISTED_PLANS.flatMap(({ to, purpose }) => Object.values(planCopy(to, "", purpose)));
  assert.equal(new Set(texts).size, texts.length);
  for (const locale of ["ru", "es", "zh", "hi"]) {
    const catalog = JSON.parse(read(`src/i18n/catalogs/${locale}.json`));
    for (const text of texts) assert.ok(catalog[text], `${locale}: ${text}`);
  }
});

test("the calendar file is valid and reminds before each last day", () => {
  const timetable = buildTimetable(
    parseTimetableQuery(new URLSearchParams("from=KZ&to=SK&for=study&on=2027-09-01"), today, { from: "KZ" }),
    today,
  );
  const ics = timetableIcs(timetable, {
    t: (text) => text,
    locale: "en",
    siteUrl: "https://docroute.app",
    now: new Date("2026-12-23T12:00:00Z"),
  });
  assert.ok(ics.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n"));
  assert.ok(ics.endsWith("END:VCALENDAR\r\n"));
  const lines = ics.split("\r\n");
  for (const line of lines) assert.ok(new TextEncoder().encode(line).length <= 75, line);
  assert.equal(lines.filter((line) => line === "BEGIN:VEVENT").length, lines.filter((line) => line === "END:VEVENT").length);
  const unfolded = ics.replace(/\r\n /g, "");
  assert.match(unfolded, /DTSTART;VALUE=DATE:20270603\r\nDTEND;VALUE=DATE:20270604\r\nSUMMARY:Apply for residence: last day/);
  assert.match(unfolded, /DTSTART;VALUE=DATE:20270901/);
  assert.match(unfolded, /TRIGGER:-P29DT15H/);
  assert.match(unfolded, /TRIGGER:-PT15H/);
  const ids = [...unfolded.matchAll(/^UID:(.+)$/gm)].map((match) => match[1]);
  assert.equal(new Set(ids).size, ids.length);
  // Text with commas and semicolons is escaped, long lines are folded.
  assert.match(unfolded, /X-WR-CALNAME:DocRoute: Kazakhstan → Slovakia\\, 1 September 2027/);
  assert.equal(foldLine("я".repeat(60)).split("\r\n ").length, 2);
});

test("a deadline that falls today is still in the calendar, and every event leads back to the timetable", () => {
  const file = (search: string, locale: "en" | "ru" = "en") => {
    const asOf = "2026-12-23";
    const timetable = buildTimetable(parseTimetableQuery(new URLSearchParams(search), asOf, { from: "IN" }), asOf);
    return {
      timetable,
      ics: timetableIcs(timetable, { t: (text) => text, locale, siteUrl: "https://docroute.app" }).replaceAll("\r\n ", ""),
    };
  };
  const today = file("from=IN&to=SK&for=study&on=2027-03-23");
  assert.equal(today.timetable.fileBy, "2026-12-23");
  for (const id of ["file", "record", "legalise"]) assert.match(today.ics, new RegExp(`UID:in-sk-study-any-${id}@docroute\\.app`), id);
  assert.match(today.ics, /URL:https:\/\/docroute\.app\/move\/slovakia\/study\/india\?on=2027-03-23/);
  // No page of steps for the Netherlands: the home page keeps the answers.
  const dutch = file("from=IN&to=NL&for=study&on=2027-09-01", "ru").ics;
  assert.match(dutch, /URL:https:\/\/docroute\.app\/ru\?from=IN&to=NL&for=study&on=2027-09-01/);
  assert.doesNotMatch(dutch, /move\/netherlands/);
});

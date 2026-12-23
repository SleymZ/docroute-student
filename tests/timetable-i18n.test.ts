import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { movePurposes } from "@/data/move-purposes";
import { LOCALES } from "@/i18n/config";
import { buildCatalog, lookup } from "@/i18n/translate";
import { planSteps } from "@/lib/plan-steps";
import { LISTED_PLANS } from "@/lib/plan-copy";
import { buildTimetable, defaultDate, timetableDestinations } from "@/lib/timetable";

const purposes = movePurposes.map((item) => item.id);
const root = process.env.REPO_ROOT ?? process.cwd();
const today = "2026-12-23";
const catalogs = LOCALES.filter((locale) => locale !== "en").map((locale) => ({
  locale,
  catalog: buildCatalog(locale, JSON.parse(readFileSync(join(root, `src/i18n/catalogs/${locale}.json`), "utf8"))),
}));

/** One passport per kind of rule: visa and visa-free, with and without the
 *  apostille, a country named with an article, special restrictions. */
const PASSPORTS = ["ZZ", "UA", "RU", "IN", "CN", "PH", "GB", "US", "AL", "EG", "PS"];

function missing(texts: Iterable<string | null | undefined>, locale: string, catalog: ReturnType<typeof buildCatalog>) {
  const out = new Set<string>();
  for (const text of texts) if (text && /[A-Za-z]/.test(text) && lookup(catalog, text) === null) out.add(`${locale}: ${text}`);
  return [...out];
}

test("the timetable is complete in every language", () => {
  const texts: Array<string | null | undefined> = [];
  for (const { code: to } of timetableDestinations()) {
    for (const purpose of purposes) {
      for (const from of PASSPORTS) {
        const timetable = buildTimetable({ from, to, purpose, on: defaultDate(to, purpose, today), field: null }, today);
        texts.push(timetable.permit, ...timetable.notices);
        for (const stop of timetable.stops) texts.push(stop.title, stop.detail, stop.where, stop.when);
      }
    }
  }
  for (const { locale, catalog } of catalogs) assert.deepEqual(missing(texts, locale, catalog), []);
});

test("the steps of the plans listed for search are complete in every language, all plans in Russian", () => {
  for (const { locale, catalog } of catalogs) {
    const texts: Array<string | null | undefined> = [];
    const plans =
      locale === "ru"
        ? timetableDestinations().flatMap(({ code }) => purposes.map((purpose) => ({ to: code, purpose })))
        : LISTED_PLANS;
    for (const { to, purpose } of plans) {
      for (const from of PASSPORTS) {
        for (const stage of planSteps(from, to, purpose, today)?.stages ?? []) {
          texts.push(stage.title, stage.description, stage.timing);
          for (const task of stage.tasks) texts.push(task.title, task.description, task.dueLabel);
        }
      }
    }
    assert.deepEqual(missing(texts, locale, catalog), []);
  }
});

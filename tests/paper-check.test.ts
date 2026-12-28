import assert from "node:assert/strict";
import { test } from "node:test";

import { czechiaResidenceRules } from "@/data/czechia-residence";
import { czechPapers, filingCountries, filingSources, slovakPapers, treatyCountries, type Paper } from "@/data/filing-papers";
import { movePurposes } from "@/data/move-purposes";
import { REGION_NAMES } from "@/data/region-names";
import { slovakiaFamilyBusinessRules } from "@/data/slovakia-family-business";
import { slovakiaWorkRules } from "@/data/slovakia-work";
import {
  buildFolder,
  checkFolder,
  checkPaper,
  filingOutcome,
  filingParams,
  parseFilingQuery,
  shiftMonths,
  stampFor,
  whoLabel,
  whoMayApply,
  type FilingQuery,
  type PaperState,
} from "@/lib/paper-check";
import { addDays } from "@/lib/residence/deadlines";

const today = "2026-12-28";
const query = (patch: Partial<FilingQuery> = {}): FilingQuery => ({
  from: "UA",
  to: "SK",
  purpose: "study",
  who: "student",
  on: "2027-06-10",
  ...patch,
});
const every = filingCountries.flatMap((to) =>
  movePurposes.flatMap(({ id: purpose }) => whoMayApply(to, purpose).map((who) => query({ to, purpose, who }))),
);
const paper = (folder: Paper[], id: string) => {
  const found = folder.find((item) => item.id === id);
  assert.ok(found, `${id} in ${folder.map((item) => item.id).join(", ")}`);
  return found;
};
const kinds = (result: { problems: Array<{ kind: string }> }) => result.problems.map((problem) => problem.kind);

test("every case has its own complete list", () => {
  for (const item of every) {
    const folder = buildFolder(item);
    const name = `${item.to} ${item.purpose} ${item.who}`;
    assert.equal(new Set(folder.map(({ id }) => id)).size, folder.length, `${name}: a paper twice`);
    for (const id of ["form", "passport", "fee"]) paper(folder, id);
    for (const { source, official, text, todo } of folder) {
      assert.ok(filingSources[source], `${name}: ${source}`);
      for (const words of [official, text, todo]) assert.ok(words.length > 3, name);
    }
  }
  // Children have no record; a secondary school pupil needs a home instead.
  assert.ok(!buildFolder(query({ purpose: "family", who: "child" })).some(({ id }) => id.startsWith("record")));
  assert.deepEqual(
    buildFolder(query({ who: "pupil" })).map(({ id }) => id),
    ["form", "passport", "admission", "housing", "fee"],
  );
  assert.deepEqual(
    buildFolder(query()).map(({ id }) => id),
    ["form", "passport", "admission", "record:UA", "fee"],
  );
});

test("amounts and ages are those of the checked rules", () => {
  const { family, business, residenceCardFeesEur } = slovakiaFamilyBusinessRules;
  const euro = (value: number) => `€${value.toLocaleString("en-US")}`;
  const has = (text: string, part: string) => assert.ok(text.includes(part), `${part} in “${text}”`);
  has(slovakPapers.feeFamily.text, euro(family.feeEur));
  has(slovakPapers.feeWork.text, euro(slovakiaWorkRules.applicationFeeEur));
  has(slovakPapers.feeBusiness.text, euro(business.feeEurEmbassy));
  has(slovakPapers.feeStudy.text, euro(residenceCardFeesEur.standard));
  has(slovakPapers.feeStudy.text, euro(residenceCardFeesEur.expedited));
  has(slovakPapers.ownMoney.text, "€3,542.64");
  assert.equal(business.personalFundsOverOneYearEur, 3542.64);
  has(slovakPapers.traderMoney.text, "€5,904.40");
  assert.equal(business.soleTraderAccountEur, 5904.4);
  has(slovakPapers.companyMoney.text, euro(business.executiveAccountEur));
  assert.equal(slovakPapers.record.maxAgeDays, slovakiaWorkRules.documentMaxAgeDays);
  assert.equal(slovakPapers.confirmation.maxAgeDays, slovakiaWorkRules.fileWithinDaysOfConfirmation);
  assert.equal(czechPapers.record.maxAgeDays, czechiaResidenceRules.documentMaxAgeDays);

  const { study } = czechiaResidenceRules;
  const czk = (value: number) => `CZK ${value.toLocaleString("en-US")}`;
  has(czechPapers.fundsStudy.text, czk(study.fundsSemesterCzk));
  has(czechPapers.fundsStudy.text, czk(study.fundsYearCzk));
  has(czechPapers.fundsMinor.text, czk(study.fundsSemesterCzk / 2));
  has(czechPapers.fundsMinor.text, czk(study.fundsYearCzk / 2));
});

test("a paper may be exactly as old as the rule allows, not a day more", () => {
  for (const [to, days] of [["SK", 90], ["CZ", 180]] as const) {
    const item = query({ to });
    const record = paper(buildFolder(item), "record:UA");
    const good: PaperState = { have: true, stamp: "yes", translated: "yes" };
    const last = checkPaper(record, { ...good, issued: addDays(item.on, -days) }, item);
    assert.equal(last.ready, true, `${to}: ${days} days`);
    assert.equal(last.until, item.on);
    const old = checkPaper(record, { ...good, issued: addDays(item.on, -days - 1) }, item);
    assert.deepEqual(old.problems, [{ kind: "too-old", days: days + 1, limit: days, from: addDays(item.on, -days) }]);
  }
});

test("a paper that has to be ordered again asks for no stamp and no translation", () => {
  const item = query();
  const record = paper(buildFolder(item), "record:UA");
  assert.deepEqual(kinds(checkPaper(record, { have: true, issued: "2027-03-03" }, item)), ["too-old"]);
  assert.deepEqual(kinds(checkPaper(record, { have: true, issued: "2027-06-11" }, item)), ["future"]);
  assert.deepEqual(kinds(checkPaper(record, { have: true, issued: "2027-05-03" }, item)), ["stamp", "translation"]);
  assert.deepEqual(kinds(checkPaper(record, { have: true }, item)), ["no-date", "stamp", "translation"]);
  // Its own shorter validity wins over the limit of the country.
  const own = checkPaper(record, { have: true, issued: "2027-05-03", until: "2027-06-02", stamp: "yes", translated: "yes" }, item);
  assert.deepEqual(own.problems, [{ kind: "expired", until: "2027-06-02" }]);
  assert.equal(
    checkPaper(record, { have: true, issued: "2027-05-03", until: "2027-06-20", stamp: "free", translated: "free" }, item).until,
    "2027-06-20",
  );
});

test("a paper that is not there says from which day to order it", () => {
  const item = query();
  const folder = buildFolder(item);
  assert.deepEqual(checkPaper(paper(folder, "record:UA"), {}, item).problems, [{ kind: "missing", from: "2027-03-12" }]);
  assert.deepEqual(checkPaper(paper(folder, "admission"), {}, item).problems, [{ kind: "missing", from: null }]);
});

test("passports: Slovakia wants a valid one, Czechia also its age and three months", () => {
  const slovak = query();
  const own = paper(buildFolder(slovak), "passport");
  assert.deepEqual(kinds(checkPaper(own, { have: true }, slovak)), ["passport-dates"]);
  assert.equal(checkPaper(own, { have: true, until: slovak.on }, slovak).ready, true);
  assert.deepEqual(kinds(checkPaper(own, { have: true, until: addDays(slovak.on, -1) }, slovak)), ["passport-ends"]);

  const czech = query({ to: "CZ" });
  const other = paper(buildFolder(czech), "passport");
  assert.deepEqual(kinds(checkPaper(other, { have: true, until: "2030-01-31" }, czech)), ["passport-dates"]);
  const good = checkPaper(other, { have: true, issued: "2020-01-31", until: "2030-01-31" }, czech);
  assert.equal(good.ready, true);
  assert.equal(good.stayUntil, "2029-10-31");
  assert.equal(checkPaper(other, { have: true, issued: "2017-06-10", until: "2030-01-31" }, czech).ready, true);
  assert.deepEqual(kinds(checkPaper(other, { have: true, issued: "2017-06-09", until: "2030-01-31" }, czech)), ["passport-old"]);
  assert.deepEqual(kinds(checkPaper(other, { have: true, issued: "2020-01-31", until: "2027-09-10" }, czech)), ["passport-ends"]);
});

test("months end where the calendar says", () => {
  assert.equal(shiftMonths("2027-05-31", -3), "2027-02-28");
  assert.equal(shiftMonths("2028-05-31", -3), "2028-02-29");
  assert.equal(shiftMonths("2017-02-28", 120), "2027-02-28");
  assert.equal(shiftMonths("2027-01-15", -1), "2026-12-15");
});

test("records: every country of the last three years, but Slovakia asks the EU itself", () => {
  const ids = (item: FilingQuery, lived: string[]) =>
    buildFolder(item, lived).map(({ id }) => id).filter((id) => id.startsWith("record"));
  assert.deepEqual(ids(query(), ["PL", "TR", "TR", "UA", "SK"]), ["record:UA", "record:TR"]);
  assert.deepEqual(ids(query({ to: "CZ" }), ["PL", "TR", "CZ"]), ["record:UA", "record:PL", "record:TR"]);
});

test("a record from the United States is the federal one, whoever applies", () => {
  const citizen = paper(buildFolder(query({ from: "US" }), ["TR"]), "record:US");
  const resident = paper(buildFolder(query({ from: "KZ" }), ["US"]), "record:US");
  assert.match(citizen.note ?? "", /FBI/);
  assert.equal(resident.note, citizen.note);
  // Official pages disagree on its apostille: it stays on the list, and
  // "The embassy does not need it" is one of the answers.
  assert.equal(citizen.stamp, true);
  assert.equal(resident.stamp, true);
  assert.match(resident.text, /^You lived there/);
  assert.equal(paper(buildFolder(query({ from: "KZ" }), ["TR"]), "record:TR").note, undefined);
  assert.equal(paper(buildFolder(query({ from: "US", to: "CZ" })), "record:US").note, undefined);
});

test("the stamp follows the country that issued the paper", () => {
  const item = query();
  const folder = buildFolder(item, ["EG", "TR"]);
  assert.deepEqual(stampFor(paper(folder, "record:UA"), item, today), { kind: "apostille", treaty: true });
  assert.deepEqual(stampFor(paper(folder, "record:EG"), item, today), { kind: "legalisation", treaty: false });
  assert.deepEqual(stampFor(paper(folder, "record:TR"), item, today), { kind: "apostille", treaty: false });
  assert.equal(stampFor(paper(folder, "admission"), item, today), null);
  for (const country of filingCountries) {
    for (const code of treatyCountries[country]) assert.ok(REGION_NAMES[code], code);
  }
  // The Czech ministry says not to rely on these.
  for (const code of ["RU", "BY", "YE", "GE"]) assert.ok(!treatyCountries.CZ.includes(code), code);
});

test("the next steps start with what can be done today", () => {
  const item = query();
  const good = { have: true, stamp: "yes", translated: "yes" } as const;
  const check = checkFolder(
    item,
    { form: { have: true }, passport: { have: true, until: "2031-04-01" }, admission: { have: true, translated: "yes" } },
    [],
    today,
  );
  assert.equal(check.ready, 3);
  assert.equal(check.complete, false);
  assert.deepEqual(check.steps.map(({ result, from }) => [result.paper.id, from]), [["fee", null], ["record:UA", "2027-03-12"]]);

  const all = checkFolder(
    item,
    {
      form: { have: true },
      passport: { have: true, until: "2031-04-01" },
      admission: { have: true },
      "record:UA": { ...good, issued: "2027-04-20" },
      fee: { have: true },
    },
    [],
    today,
  );
  assert.equal(all.complete, true);
  assert.equal(all.until, "2027-07-19");
  assert.equal(all.first?.paper.id, "record:UA");
  assert.deepEqual(all.steps, []);
});

test("a paper someone does not need counts as ready", () => {
  const item = query({ purpose: "family", who: "teen" });
  const consent = paper(buildFolder(item), "consent");
  assert.ok(consent.optional);
  assert.equal(checkPaper(consent, { skip: true }, item).ready, true);
});

test("an incomplete folder has the consequence the law gives it", () => {
  assert.match(filingOutcome({ to: "SK", purpose: "study" }).incomplete, /does not take the application/);
  assert.match(filingOutcome({ to: "SK", purpose: "work" }).incomplete, new RegExp(`${slovakiaWorkRules.missingDocumentsDays} days`));
  assert.match(filingOutcome({ to: "CZ", purpose: "study" }).incomplete, /stops the case/);
  assert.match(filingOutcome({ to: "CZ", purpose: "business" }).incomplete, /returns it/);
});

test("the address carries the case and nothing else", () => {
  const fallback = { from: "IN", on: "2027-06-01" };
  const parse = (search: string) => parseFilingQuery(new URLSearchParams(search), today, fallback);
  assert.deepEqual(parse(""), { from: "IN", to: "SK", purpose: "study", who: "student", on: "2027-06-01" });
  assert.deepEqual(parse("from=ua&to=cz&for=family&who=teen&on=2027-08-02"), {
    from: "UA",
    to: "CZ",
    purpose: "family",
    who: "teen",
    on: "2027-08-02",
  });
  // Nonsense, another country's answer and a day in the past fall back.
  assert.deepEqual(parse("from=xx&to=DE&for=toString&who=parent&on=2026-01-01"), parse(""));
  assert.equal(parse("to=CZ&for=family&who=parent").who, "spouse");
  for (const item of every) {
    assert.deepEqual(parse(filingParams(item).toString()), item);
    assert.ok(whoLabel(item.who, item.to));
  }
  assert.equal(filingParams(query({ purpose: "work", who: "employee" })).has("who"), false);
});

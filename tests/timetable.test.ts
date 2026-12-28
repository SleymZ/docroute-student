import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { slovakiaResidenceRules } from "@/data/slovakia-residence";
import { slovakiaWorkRules } from "@/data/slovakia-work";
import { verifiedPrograms } from "@/data/verified-programs";
import { upcomingFacultyDeadlines } from "@/lib/deadline-list";
import { legalisationFor } from "@/lib/legalisation";
import { countryGuides } from "@/lib/residence/country-guides";
import { buildCzechiaRoute, planCzechiaDeadlines } from "@/lib/residence/czechia";
import {
  addDays,
  planPurposeResidenceDeadlines,
  planStudyResidenceDeadlines,
  planWorkResidenceDeadlines,
} from "@/lib/residence/deadlines";
import {
  addMonths,
  buildTimetable,
  CZ_BUSINESS_VISA_DAYS,
  CZ_FAMILY_EMBASSY_DAYS,
  defaultDate,
  detailedRouteHref,
  nextEvent,
  parseTimetableQuery,
  stopState,
  studyWindow,
  studyPlanPath,
  timetableDestinations,
  timetableParams,
  type Stop,
  type Timetable,
} from "@/lib/timetable";
import { daysText, stopDate } from "@/lib/timetable-format";

const today = "2026-12-23";
const plan = (search: string, asOf = today): Timetable =>
  buildTimetable(parseTimetableQuery(new URLSearchParams(search), asOf, { from: "IN" }), asOf);
const stop = (timetable: Timetable, id: string): Stop => {
  const found = timetable.stops.find((item) => item.id === id);
  assert.ok(found, `${id} in ${timetable.stops.map((item) => item.id).join(", ")}`);
  return found;
};

test("study in Slovakia counts back from the day of the move, like the detailed planner", () => {
  const timetable = plan("from=KZ&to=SK&for=study&on=2027-09-01");
  assert.equal(timetable.kind, "dated");
  const detailed = planStudyResidenceDeadlines({
    moveDate: "2027-09-01",
    today,
    filing: "abroad",
    applicationDeadline: "2027-03-31",
    admissionDate: "2027-06-03",
    processingDays: slovakiaResidenceRules.processingTimeDays,
  })!;
  assert.equal(timetable.fileBy, detailed.latestFilingDate);
  assert.equal(timetable.fileBy, "2027-06-03");
  assert.equal(stop(timetable, "file").to, "2027-06-03");
  assert.equal(stop(timetable, "record").from, detailed.items.find((item) => item.id === "criminal-record")!.date);
  assert.equal(stop(timetable, "report").to, detailed.items.find((item) => item.id === "report-arrival")!.date);
  // Steps are listed in the order they are done.
  assert.deepEqual(
    timetable.stops.map((item) => item.id),
    ["apply", "entrance", "record", "legalise", "file", "arrive", "report", "insurance", "medical"],
  );
  // One faculty holds its entrance exam after the last filing day.
  assert.match(timetable.notices.join(" "), /At 1 of 8 faculties the entrance date is after 3 June 2027/);
});

test("Czechia uses the Czech periods, equal to the Czech planner", () => {
  for (const purpose of ["study", "work"] as const) {
    const timetable = plan(`from=TR&to=CZ&for=${purpose}&on=2027-09-01`);
    const route = buildCzechiaRoute({
      destinationCountryCode: "CZ",
      purpose,
      citizenshipCountryCode: "TR",
      currentResidenceStatus: "non-eu-passport-no-residence",
      ...(purpose === "work" ? { jobOffer: "yes", czechGraduate: "no", blueCardConditions: "unsure" } : {}),
    });
    const detailed = planCzechiaDeadlines(route, "2027-09-01", today)!;
    assert.equal(timetable.decisionDays, route.processingDays, purpose);
    assert.equal(timetable.fileBy, detailed.latestFilingDate, purpose);
    assert.equal(stop(timetable, "record").from, detailed.items.find((item) => item.id === "documents")!.date);
    assert.equal(stop(timetable, "report").to, detailed.items.find((item) => item.id === "register-arrival")!.date);
  }
});

test("work, family and business in Slovakia match their planners", () => {
  const on = "2027-07-01";
  const work = plan(`from=IN&to=SK&for=work&on=${on}`);
  const detailed = planWorkResidenceDeadlines({
    moveDate: on,
    today,
    filing: "abroad",
    route: "single-permit",
    processingDays: slovakiaWorkRules.processingDays.singlePermit,
    hasJobOffer: true,
    shortageOccupation: "unsure",
    vacancyReportWorkingDays: slovakiaWorkRules.vacancyReportWorkingDays,
    fileWithinDaysOfConfirmation: slovakiaWorkRules.fileWithinDaysOfConfirmation,
    documentMaxAgeDays: slovakiaWorkRules.documentMaxAgeDays,
    reportWorkingDays: slovakiaWorkRules.reportArrivalWorkingDays,
  })!;
  assert.equal(work.fileBy, detailed.latestFilingDate);
  assert.equal(stop(work, "vacancy").to, detailed.items.find((item) => item.id === "vacancy-report")!.date);
  for (const purpose of ["family", "business"]) {
    const timetable = plan(`from=RS&to=SK&for=${purpose}&on=${on}`);
    const same = planPurposeResidenceDeadlines({
      moveDate: on,
      today,
      filing: "abroad",
      processingDays: 90,
      documentMaxAgeDays: 90,
      reportWorkingDays: 3,
    })!;
    assert.equal(timetable.fileBy, same.latestFilingDate, purpose);
  }
});

test("the Czech family and business periods are the ones the checked guide states", () => {
  const text = (purpose: string) =>
    JSON.stringify(countryGuides.find((guide) => guide.country === "CZ" && guide.purpose === purpose));
  assert.match(text("family"), new RegExp(`up to ${CZ_FAMILY_EMBASSY_DAYS} days`));
  assert.match(text("business"), new RegExp(`${CZ_BUSINESS_VISA_DAYS} in especially complicated cases`));
  assert.equal(plan("from=VN&to=CZ&for=family&on=2027-12-01").fileBy, addDays("2027-12-01", -270));
});

test("a day that is too close says so and offers the first day that works", () => {
  const timetable = plan("from=IN&to=CZ&for=study&on=2027-01-20");
  assert.equal(timetable.late, true);
  assert.equal(timetable.earliest, addDays(today, 60));
  assert.equal(stopState(stop(timetable, "file"), today), "missed");
  const again = plan(`from=IN&to=CZ&for=study&on=${timetable.earliest}`);
  assert.equal(again.late, false);
  // Work in Slovakia also needs the vacancy reported 20 working days before.
  const work = plan("from=IN&to=SK&for=work&on=2027-01-20");
  assert.ok(work.earliest! > addDays(today, 60 + 27));
  assert.equal(stopState(stop(plan(`from=IN&to=SK&for=work&on=${work.earliest}`), "vacancy"), today), "ahead");
});

test("work in Slovakia is late once the employer should have reported the vacancy", () => {
  // The filing day is ahead, but the twenty working days before it are not.
  const timetable = plan("from=UA&to=SK&for=work&on=2027-03-01");
  assert.ok(timetable.fileBy! > today);
  assert.ok(stop(timetable, "vacancy").to! < today);
  assert.equal(timetable.late, true);
  const again = plan(`from=UA&to=SK&for=work&on=${timetable.earliest}`);
  assert.equal(again.late, false);
  assert.ok(stop(again, "vacancy").to! >= today);
});

test("no invented dates: countries without an official period get words, not days", () => {
  for (const search of ["from=US&to=AT&for=study", "from=US&to=DE&for=work", "from=IN&to=CH&for=business", "from=IN&to=PL&for=study"]) {
    const timetable = plan(search);
    assert.equal(timetable.kind, "steps", search);
    assert.equal(timetable.fileBy, null);
    assert.equal(timetable.decisionDays, null);
    for (const item of timetable.stops) {
      if (item.kind !== "step" || item.id === "apply" || item.id === "entrance") continue;
      assert.equal(item.to, undefined, `${search}: ${item.title}`);
      assert.ok(item.when, `${search}: ${item.title}`);
    }
  }
  const links = plan("from=CO&to=ES&for=work");
  assert.equal(links.kind, "links");
  assert.match(stop(links, "official").source!.url, /^https:\/\//);
});

test("EU citizens register after arrival and need no permit", () => {
  const slovakia = plan("from=DE&to=SK&for=work&on=2027-06-01");
  assert.equal(slovakia.kind, "free");
  assert.equal(slovakia.permit, null);
  assert.ok(!slovakia.stops.some((item) => item.id === "file"));
  assert.equal(stop(slovakia, "register").from, "2027-09-01");
  assert.equal(stop(slovakia, "register").to, "2027-10-01");
  assert.equal(plan("from=SK&to=SK&for=study").kind, "own");
  assert.equal(addMonths("2027-11-30", 3), "2028-02-29");
});

test("a passport the country does not accept gets no dates, with the official exceptions", () => {
  for (const from of ["RU", "BY"]) {
    for (const purpose of ["study", "work", "business"]) {
      const timetable = plan(`from=${from}&to=CZ&for=${purpose}`);
      assert.equal(timetable.kind, "blocked", `${from} ${purpose}`);
      assert.equal(timetable.stops.length, 0);
      assert.ok(timetable.warnings[0].solution);
    }
    // Family of people living in Czechia is a listed exception.
    const family = plan(`from=${from}&to=CZ&for=family`);
    assert.equal(family.kind, "dated");
    assert.equal(family.warnings[0].severity, "blocked");
  }
  assert.equal(plan("from=RU&to=SK&for=study").kind, "dated");
});

test("papers need an apostille or the longer legalisation, by passport", () => {
  assert.equal(legalisationFor("KZ", "SK", today), "apostille");
  assert.equal(legalisationFor("EG", "SK", today), "legalisation");
  assert.equal(legalisationFor("ZZ", "SK", today), "either");
  assert.equal(stop(plan("from=EG&to=SK&for=study"), "legalise").title, "Legalisation and translation");
});

test("every dated step before the move has an official source, except the university's own dates", () => {
  for (const { code, coverage } of timetableDestinations()) {
    if (coverage !== "dates") continue;
    for (const purpose of ["study", "work", "family", "business"]) {
      const timetable = plan(`from=UZ&to=${code}&for=${purpose}`);
      for (const item of timetable.stops) {
        if (["apply", "entrance", "arrive"].includes(item.id)) continue;
        assert.match(item.source?.url ?? "", /^https:\/\//, `${code} ${purpose} ${item.id}`);
      }
      assert.ok(timetable.checkedAt);
    }
  }
});

test("the address is checked: unknown values fall back, never fail", () => {
  const query = parseTimetableQuery(new URLSearchParams("from=XX&to=US&for=holiday&on=2020-01-01&field=Magic"), today, { from: "KZ" });
  assert.deepEqual(query, { from: "KZ", to: "SK", purpose: "study", on: "2027-09-01", field: null });
  const far = parseTimetableQuery(new URLSearchParams("on=2099-01-01"), today, { from: "KZ" });
  assert.equal(far.on, "2027-09-01");
  const good = parseTimetableQuery(new URLSearchParams("from=ua&to=cz&for=study&on=2027-10-01&field=Medicine"), today, { from: "KZ" });
  assert.deepEqual(good, { from: "UA", to: "CZ", purpose: "study", on: "2027-10-01", field: "Medicine" });
  assert.deepEqual(parseTimetableQuery(timetableParams(good), today, { from: "KZ" }), good);
  // A field with no open deadline in the country is dropped.
  assert.equal(parseTimetableQuery(new URLSearchParams("to=AT&field=Medicine"), today, { from: "KZ" }).field, null);
});

test("the suggested day leaves room for the decision and the papers", () => {
  assert.equal(defaultDate("SK", "study", "2026-12-23"), "2027-09-01");
  assert.equal(defaultDate("SK", "study", "2027-07-02"), "2028-09-01");
  for (const [to, purpose, days] of [["SK", "work", 60], ["CZ", "family", 270], ["CZ", "business", 120]] as const) {
    const on = defaultDate(to, purpose, today);
    assert.match(on, /-01$/);
    assert.ok(on >= addDays(today, days + 60), `${to} ${purpose} ${on}`);
    assert.equal(plan(`from=IN&to=${to}&for=${purpose}`).late, false);
  }
});

test("the next event is the nearest date that matters", () => {
  const event = nextEvent(plan("from=IN&to=SK&for=study"))!;
  assert.equal(event.stop.id, "apply");
  assert.equal(event.date, "2027-02-21");
  assert.equal(event.days, 60);
  const record = nextEvent(plan("from=IN&to=CZ&for=study"))!;
  assert.equal(record.stop.id, "record");
  assert.equal(record.opens, true);
});

test("study deadlines come from the open verified rounds only", () => {
  const all = studyWindow("SK", null, today)!;
  assert.ok(all.faculties >= 8);
  assert.ok(all.first >= today && all.first <= all.last);
  assert.equal(studyWindow("ES", null, today), null);
  assert.equal(studyWindow("SK", null, "2028-06-01"), null);
});

test("the detailed route opens with the same answers", () => {
  const query = parseTimetableQuery(new URLSearchParams("from=IN&to=SK&for=work&on=2027-07-01"), today, { from: "IN" });
  assert.match(detailedRouteHref(query)!, /^\/route\/work\?country=SK&citizenship=IN&residenceStatus=non-eu-passport-no-residence&move=2027-07-01/);
});

test("dates read naturally in every site language", () => {
  const windowed = { from: "2027-02-21", to: "2027-03-31" } as Stop;
  const last = { to: "2027-06-03" } as Stop;
  assert.deepEqual(stopDate(windowed, "en"), { text: "21 Feb – 31 Mar", parts: ["21 Feb –", "31 Mar"], year: "2027" });
  assert.equal(stopDate(last, "en")!.text, "by 3 Jun");
  assert.equal(stopDate(last, "ru")!.text, "до 3 июн");
  assert.equal(stopDate(last, "zh")!.text, "6月3日前");
  assert.match(stopDate(last, "hi")!.text, / तक$/);
  assert.match(stopDate(last, "es")!.text, /^hasta el 3 jun$/);
  assert.equal(daysText(21, "ru"), "21 день");
  assert.equal(daysText(22, "ru"), "22 дня");
  assert.equal(daysText(25, "ru"), "25 дней");
  assert.equal(daysText(1, "en"), "1 day");
});

test("a university that decides within some weeks has no decision date", () => {
  // Germany: Constructor, Saarland and Frankfurt School name no day, their
  // data repeats the deadline.
  const german = stop(plan("from=IN&to=DE&for=study&on=2027-09-01"), "entrance");
  assert.equal(german.from ?? german.to ?? null, null);
  assert.equal(german.when, "Some weeks after you apply");
  // The Netherlands: only the faculties with a real date count.
  const dutch = studyWindow("NL", null, today)!;
  assert.ok(dutch.entranceDates.length > 0 && dutch.entranceDates.length < dutch.faculties);
  assert.ok(dutch.entranceDates.every((date) => date > dutch.first));
});

test("EU citizens report their stay in Czechia to the Foreign Police, like in the detailed route", () => {
  const report = stop(plan("from=DE&to=CZ&for=work&on=2027-09-01"), "register");
  assert.equal(report.where, "Foreign Police");
  assert.equal(report.to, "2027-10-01");
});

test("every answer is sent with the form when scripts are off", () => {
  const planner = readFileSync(join(process.env.REPO_ROOT ?? process.cwd(), "src/components/timetable/TimetablePlanner.tsx"), "utf8");
  for (const name of ['name="on"', 'name="for"', 'name="to"', 'name="field"']) assert.ok(planner.includes(name), name);
  // The picker is drawn by a script, so a plain list of passports comes first.
  assert.ok(planner.indexOf('<select name="from"') > 0 && planner.indexOf('<select name="from"') < planner.indexOf('type="hidden" name="from"'));
});

test("a row of the deadlines leads to the plan of its own field of study", () => {
  const asOf = "2026-12-28";
  const rows = upcomingFacultyDeadlines(verifiedPrograms, asOf);
  assert.ok(rows.some((row) => row.countryCode === "SK" && row.category === "Medicine"));
  for (const row of rows) {
    const link = new URL(studyPlanPath(row.countryCode, row.category), "https://example.test");
    const plan = parseTimetableQuery(link.searchParams, asOf, { from: "KZ" });
    assert.deepEqual([plan.to, plan.purpose, plan.field, link.hash], [row.countryCode, "study", row.category, "#plan"], row.faculty);
  }
});

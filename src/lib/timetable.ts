import { apostilleEntryIntoForce, apostilleObjections, apostilleParties } from "@/data/citizenship-lists";
import { czechiaResidenceRules, czechiaSources } from "@/data/czechia-residence";
import { movePurposes, type MovePurpose } from "@/data/move-purposes";
import { isCitizenshipCode, regionName } from "@/data/region-names";
import { passportWarnings, type RestrictionNote } from "@/data/russia-belarus";
import { slovakiaFamilyBusinessRules } from "@/data/slovakia-family-business";
import { slovakiaResidenceRules } from "@/data/slovakia-residence";
import { slovakiaEuRegistrationRules, slovakiaResidentSources } from "@/data/slovakia-residents";
import { slovakiaWorkRules } from "@/data/slovakia-work";
import { euStudentResidenceSource, thirdCountryStudySource } from "@/data/study-residence-links";
import { verifiedPrograms } from "@/data/verified-programs";
import { countryHref, countryPages, findCountryPage } from "@/lib/country-list";
import { familyMayApply } from "@/lib/country-match";
import { daysUntil, DEADLINE_FIELDS, openDeadline } from "@/lib/deadline-list";
import { isEuEeaSwiss } from "@/lib/passport-track";
import { findCountryGuide } from "@/lib/residence/country-guides";
import { addDays, addWorkingDays, isIsoDate, subtractWorkingDays } from "@/lib/residence/deadlines";
import { studyResidenceFor } from "@/lib/residence/study-routes";
import type { AdmissionProgram } from "@/types/admission";
import type { RouteSource, RouteStage } from "@/types/route-preview";

// The personal timetable: passport + country + purpose + the day someone
// wants to be there → what to do and by when, in order. Every period comes
// from the same checked rules as the full routes (slovakia-*.ts,
// czechia-residence.ts, study-routes.ts, country-guides.ts). A step without
// an official period never gets a date: it says when it happens in words.
//
// Assumption, shown on the page: a first permit, applied for from abroad.
// People who already live in the country answer more questions in the route.

export type StudyField = (typeof DEADLINE_FIELDS)[number];

export type TimetableQuery = {
  /** Passport (ISO code). */
  from: string;
  /** Destination (ISO code, one of the country pages). */
  to: string;
  purpose: MovePurpose;
  /** The day the person wants to be living there. */
  on: string;
  /** Study only: one field of study, or null for every field. */
  field: StudyField | null;
};

export type Stop = {
  id: string;
  title: string;
  detail: string;
  /** Who the step is done with: "Slovak embassy", "Employer". */
  where: string;
  /** A window (from–to), a last day (to) or the day itself (on). */
  from?: string;
  to?: string;
  on?: string;
  /** Undated steps: when they happen, in words. */
  when?: string;
  kind: "step" | "arrival" | "after";
  /** A page of the site with more about this step. */
  href?: string;
  source?: RouteSource;
};

export type StopState = "missed" | "open" | "ahead" | "undated";

export type TimetableKind =
  /** Official periods exist: every step before the move has a date. */
  | "dated"
  /** Checked steps without an official decision period. */
  | "steps"
  /** Only the official page. */
  | "links"
  /** EU, EEA and Swiss citizens: registration after arrival. */
  | "free"
  | "own"
  /** The country does not accept applications from this passport. */
  | "blocked";

export type Timetable = {
  query: TimetableQuery;
  today: string;
  kind: TimetableKind;
  fromName: string;
  toName: string;
  /** What is applied for: "Temporary residence for study". */
  permit: string | null;
  decisionDays: number | null;
  /** Last day to file so that the full decision period fits. */
  fileBy: string | null;
  /** The chosen day is too close for the full decision period. */
  late: boolean;
  /** Then: the first day that leaves the full period, counted from today. */
  earliest: string | null;
  stops: Stop[];
  notices: string[];
  warnings: RestrictionNote[];
  /** Oldest check date among the sources behind the stops. */
  checkedAt: string | null;
  sources: RouteSource[];
};

const DAY_MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** "3 June 2027": the form the translation engine localises. */
export function longDate(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  return `${day} ${DAY_MONTHS[month - 1]} ${year}`;
}

const isPurpose = (value: string | null | undefined): value is MovePurpose =>
  movePurposes.some((purpose) => purpose.id === value);

const isField = (value: string | null | undefined): value is StudyField =>
  (DEADLINE_FIELDS as readonly string[]).includes(value ?? "");

// ------------------------------------------------------------ rules in use

type DatedRules = {
  permit: string;
  decisionDays: number;
  /** Papers must be at most this old on the day of filing. */
  documentMaxAgeDays: number;
  embassy: string;
  source: RouteSource;
  documentsSource: RouteSource;
};

function pick(list: readonly RouteSource[], id: string): RouteSource {
  const found = list.find((source) => source.id === id);
  if (!found) throw new Error(`Timetable source ${id} is missing`);
  return found;
}

const sk = slovakiaResidenceRules.sources as readonly RouteSource[];
const skWork = slovakiaWorkRules.sources as readonly RouteSource[];
const skFamily = slovakiaFamilyBusinessRules.sources as readonly RouteSource[];
const cz = czechiaSources as readonly RouteSource[];

/** Decision periods used for dates: always the longest the source allows
 *  for the ordinary case, so the date is safe. Null: no official period. */
function datedRules(to: string, purpose: MovePurpose): DatedRules | null {
  if (to === "SK") {
    const application = pick(sk, "iom-study-residence-application");
    if (purpose === "study") {
      return {
        permit: "Temporary residence for study",
        decisionDays: slovakiaResidenceRules.processingTimeDays,
        documentMaxAgeDays: 90,
        embassy: "Slovak embassy",
        source: application,
        documentsSource: application,
      };
    }
    if (purpose === "work") {
      const source = pick(skWork, "iom-single-permit");
      return {
        permit: "Single permit for work",
        decisionDays: slovakiaWorkRules.processingDays.singlePermit,
        documentMaxAgeDays: slovakiaWorkRules.documentMaxAgeDays,
        embassy: "Slovak embassy",
        source,
        documentsSource: source,
      };
    }
    const source = purpose === "family" ? pick(skFamily, "iom-family-reunification") : application;
    return {
      permit: purpose === "family" ? "Temporary residence for family reunification" : "Temporary residence for business",
      decisionDays: slovakiaFamilyBusinessRules.processingDays,
      documentMaxAgeDays: slovakiaFamilyBusinessRules.documentMaxAgeDays,
      embassy: "Slovak embassy",
      source,
      documentsSource: source,
    };
  }
  if (to === "CZ") {
    const formal = pick(cz, "cz-ipc-formal");
    const base = {
      documentMaxAgeDays: czechiaResidenceRules.documentMaxAgeDays,
      embassy: "Czech embassy",
      documentsSource: formal,
    };
    if (purpose === "study") {
      return {
        ...base,
        permit: "Long-term residence permit for study",
        decisionDays: czechiaResidenceRules.study.processingDays,
        source: pick(cz, "cz-ipc-study-permit"),
      };
    }
    if (purpose === "work") {
      return {
        ...base,
        permit: "Employee card",
        decisionDays: czechiaResidenceRules.work.employeeCardComplexProcessingDays,
        source: pick(cz, "cz-ipc-employee-card"),
      };
    }
    const guide = findCountryGuide("CZ", purpose);
    const guideSource = guide?.sources.find((source) =>
      purpose === "family" ? source.id === "cz-ipc-family-reunification" : source.id === "cz-ipc-time-limits",
    );
    const source = guideSource ?? pick(cz, "cz-ipc-time-limits");
    return purpose === "family"
      ? { ...base, permit: "Long-term residence permit for family reunification", decisionDays: CZ_FAMILY_EMBASSY_DAYS, source }
      : { ...base, permit: "Long-term visa for business", decisionDays: CZ_BUSINESS_VISA_DAYS, source };
  }
  return null;
}

// Czech guide facts (country-guides.ts, checked 2026-10-30): family
// applications filed at an embassy take up to 270 days; the business visa
// up to 90, or 120 in especially complicated cases. A test keeps these in
// step with the guide's own text.
export const CZ_FAMILY_EMBASSY_DAYS = 270;
export const CZ_BUSINESS_VISA_DAYS = 120;

// ------------------------------------------------------------ study deadlines

/** The verified deadlines are for the 2027/28 intake. */
const INTAKE_START = "2027-08-01";

export type StudyWindow = {
  faculties: number;
  first: string;
  last: string;
  /** Entrance exam or decision days of the faculties that name one. */
  entranceDates: string[];
};

/** Open application rounds of the verified programmes in a country. */
export function studyWindow(
  to: string,
  field: StudyField | null,
  today: string,
  programs: readonly AdmissionProgram[] = verifiedPrograms,
): StudyWindow | null {
  const faculties = new Map<string, { deadline: string; entrance: string | null }>();
  for (const program of programs) {
    if (program.countryCode !== to || (field && program.category !== field)) continue;
    const open = openDeadline(program, today);
    if (!open) continue;
    const round = open.laterRound
      ? program.application.laterRounds?.find((item) => item.deadline === open.deadline)
      : null;
    const key = [program.universityId, program.faculty, program.category].join("|");
    const known = faculties.get(key);
    if (known && known.deadline <= open.deadline) continue;
    // Universities that decide "within some weeks" have no day of their own:
    // their data repeats the deadline, which is not a decision date.
    const entrance = round?.admissionDate ?? program.application.admissionDate;
    faculties.set(key, { deadline: open.deadline, entrance: entrance > open.deadline ? entrance : null });
  }
  if (!faculties.size) return null;
  const rows = [...faculties.values()];
  const deadlines = rows.map((row) => row.deadline).sort();
  return {
    faculties: rows.length,
    first: deadlines[0],
    last: deadlines[deadlines.length - 1],
    entranceDates: rows.flatMap((row) => row.entrance ?? []).sort(),
  };
}

/** Fields with an open verified deadline in a country (for the picker). */
export function openStudyFields(to: string, today: string): StudyField[] {
  return DEADLINE_FIELDS.filter((field) => studyWindow(to, field, today) !== null);
}

// ------------------------------------------------------------ the query

/** The day the form starts with: September for study, otherwise the first
 *  of a month that leaves the full decision period and two months for papers. */
export function defaultDate(to: string, purpose: MovePurpose, today: string): string {
  const [year, month] = today.split("-").map(Number);
  if (purpose === "study") return `${month >= 6 ? year + 1 : year}-09-01`;
  const days = (datedRules(to, purpose)?.decisionDays ?? 90) + 61;
  const target = addDays(today, days);
  if (target.endsWith("-01")) return target;
  const [targetYear, targetMonth] = target.split("-").map(Number);
  return targetMonth === 12
    ? `${targetYear + 1}-01-01`
    : `${targetYear}-${String(targetMonth + 1).padStart(2, "0")}-01`;
}

const MAX_YEARS_AHEAD = 3;

type Params = { get(name: string): string | null };

/** Reads and checks the address (?from=KZ&to=SK&for=study&on=2027-09-01).
 *  Anything unknown falls back to a sensible value, never to an error. */
export function parseTimetableQuery(
  params: Params,
  today: string,
  defaults: { from: string; to?: string; purpose?: MovePurpose; /** Accept "ZZ", any non-EU passport. */ anyPassport?: boolean },
): TimetableQuery {
  const from = (params.get("from") ?? "").toUpperCase();
  const to = (params.get("to") ?? "").toUpperCase();
  const purposeParam = params.get("for");
  const purpose = isPurpose(purposeParam) ? purposeParam : (defaults.purpose ?? "study");
  const destination = findCountryPage(to) ? to : (defaults.to ?? "SK");
  const on = params.get("on");
  const valid = isIsoDate(on) && on > today && Number(on.slice(0, 4)) <= Number(today.slice(0, 4)) + MAX_YEARS_AHEAD;
  const field = params.get("field");
  return {
    from: isCitizenshipCode(from) && (from !== "ZZ" || defaults.anyPassport) ? from : defaults.from,
    to: destination,
    purpose,
    on: valid ? on : defaultDate(destination, purpose, today),
    field: purpose === "study" && isField(field) && studyWindow(destination, field, today) ? field : null,
  };
}

export function timetableParams(query: TimetableQuery): URLSearchParams {
  const params = new URLSearchParams({ from: query.from, to: query.to, for: query.purpose, on: query.on });
  if (query.field) params.set("field", query.field);
  return params;
}

/** Destinations of the form: exact dates first, then checked steps, then
 *  the countries with official links only. */
export function timetableDestinations(): Array<{ code: string; name: string; coverage: "dates" | "steps" | "links" }> {
  const dated = ["SK", "CZ"];
  const steps = ["AT", "DE", "CH", "PL", "NL"];
  const order = [...dated, ...steps];
  return countryPages
    .map((page) => ({
      code: page.code,
      name: page.name,
      coverage: dated.includes(page.code) ? ("dates" as const) : steps.includes(page.code) ? ("steps" as const) : ("links" as const),
    }))
    .sort((a, b) => (order.indexOf(a.code) + 1 || 99) - (order.indexOf(b.code) + 1 || 99) || a.name.localeCompare(b.name, "en"));
}

// ------------------------------------------------------------ stops

export function stopState(stop: Stop, today: string): StopState {
  if (stop.on) return stop.on < today ? "missed" : "ahead";
  if (!stop.to) return "undated";
  if (stop.to < today) return "missed";
  if (stop.from && stop.from > today) return "ahead";
  return stop.from ? "open" : "ahead";
}

export type NextEvent = { stop: Stop; date: string; days: number; opens: boolean };

/** The next date that matters: a window that opens, or a last day. */
export function nextEvent(timetable: Pick<Timetable, "stops" | "today">): NextEvent | null {
  const { stops, today } = timetable;
  const events = stops
    .filter((stop) => stop.kind === "step")
    .flatMap((stop): NextEvent[] => {
      const opens = Boolean(stop.from && stop.from > today);
      const date = opens ? stop.from! : stop.to;
      // A study window is a set of separate last days: its start is the
      // first faculty that closes, not a day on which something opens.
      if (!date || date < today) return [];
      return [{ stop, date, days: daysUntil(today, date), opens: opens && stop.id === "record" }];
    });
  return events.sort((a, b) => a.date.localeCompare(b.date))[0] ?? null;
}

type Legalisation = "apostille" | "legalisation" | "either";

/** Whether this passport's official papers get an apostille for this
 *  country or need the longer legalisation (Hague Conference status table). */
export function legalisationFor(from: string, to: string, asOf: string): Legalisation {
  if (from === "ZZ") return "either";
  const inForceFrom = apostilleEntryIntoForce[from];
  if (inForceFrom && asOf < inForceFrom) return "legalisation";
  if (!apostilleParties.includes(from)) return "legalisation";
  if (apostilleObjections[from]?.includes(to)) return "legalisation";
  return "apostille";
}

function studyStops(query: TimetableQuery, window: StudyWindow | null, toName: string): Stop[] {
  if (!window) return [];
  const params = new URLSearchParams({ country: query.to.toLowerCase() });
  const fieldKey = query.field ? fieldParams[query.field] : null;
  if (fieldKey) params.set("field", fieldKey);
  const one = window.faculties === 1;
  const dates = window.entranceDates;
  const last = dates.at(-1);
  return [
    {
      id: "apply",
      title: "Apply to a university",
      detail: one
        ? `One checked faculty in ${toName} still takes applications for 2027/28.`
        : `${window.faculties} checked faculties in ${toName} still take applications for 2027/28. Each has its own last day.`,
      where: "University",
      ...(window.first === window.last ? { to: window.last } : { from: window.first, to: window.last }),
      kind: "step",
      href: `/deadlines?${params.toString()}`,
    },
    {
      id: "entrance",
      title: "Entrance exam or decision",
      detail: "The admission letter comes after it. You need the letter to apply for residence.",
      where: "University",
      ...(!last ? { when: "Some weeks after you apply" } : dates[0] === last ? { to: last } : { from: dates[0], to: last }),
      kind: "step",
    },
  ];
}

export const fieldParams: Record<StudyField, string> = {
  "Computer Science": "cs",
  Medicine: "medicine",
  Law: "law",
  "Economics & Business": "economics",
};

function datedStops(query: TimetableQuery, rules: DatedRules, toName: string, today: string): Stop[] {
  const { to, purpose, on, from } = query;
  const fileBy = addDays(on, -rules.decisionDays);
  const papersFrom = addDays(fileBy, -rules.documentMaxAgeDays);
  const legalisation = legalisationFor(from, to, today);
  const stops: Stop[] = [];

  if (purpose === "family") {
    stops.push({
      id: "civil",
      title: "Get the marriage or birth certificate",
      detail: "It proves the family link and has no age limit, so order it first.",
      where: "Home country",
      to: fileBy,
      kind: "step",
      source: rules.documentsSource,
    });
  }
  if (purpose === "business") {
    stops.push({
      id: "setup",
      title: to === "SK" ? "Get the trade licence and write a business plan" : "Get the trade licence or the company entry",
      detail:
        to === "SK"
          ? "Company executives need the company registered instead of a trade licence."
          : "The visa application asks for proof that you are in the trade or commercial register.",
      where: "Trade office",
      to: fileBy,
      kind: "step",
      source:
        to === "SK"
          ? pick(skFamily, "iom-purpose-documents-2026")
          : (findCountryGuide("CZ", "business")?.sources.find((source) => source.id === "cz-ipc-business-visa") ?? rules.source),
    });
  }
  if (purpose === "work") {
    if (to === "SK") {
      stops.push({
        id: "vacancy",
        title: "Your employer reports the vacancy",
        detail: `At least ${slovakiaWorkRules.vacancyReportWorkingDays} working days before asking the Labour Office for its confirmation. The Labour Office then needs time too, so earlier is better.`,
        where: "Employer",
        to: subtractWorkingDays(fileBy, slovakiaWorkRules.vacancyReportWorkingDays),
        kind: "step",
        source: pick(skWork, "iom-vacancy-reporting"),
      });
    } else {
      stops.push({
        id: "contract",
        title: "Sign the contract",
        detail: "A preliminary contract is enough. The job must be listed in the Czech vacancy database as open to employee card holders.",
        where: "Employer",
        to: fileBy,
        kind: "step",
        source: rules.source,
      });
    }
  }

  stops.push(
    {
      id: "record",
      title: "Order your criminal record",
      detail: `Not earlier: it must be no older than ${rules.documentMaxAgeDays} days on the day you apply.`,
      where: "Home country",
      from: papersFrom,
      to: fileBy,
      kind: "step",
      source: rules.documentsSource,
    },
    legalisation !== "legalisation"
      ? {
          id: "legalise",
          title: legalisation === "either" ? "Apostille or legalisation, and translation" : "Apostille and translation",
          detail: to === "SK" ? "Into Slovak or Czech, by an official translator." : "Into Czech, by a certified translator.",
          where: "Home country",
          to: fileBy,
          kind: "step",
          source: rules.documentsSource,
        }
      : {
          id: "legalise",
          title: "Legalisation and translation",
          detail: "An apostille is not enough for papers from your country. Legalisation goes through the embassy and takes longer.",
          where: "Home country",
          to: fileBy,
          kind: "step",
          source: rules.documentsSource,
        },
    {
      id: "file",
      title: purpose === "business" && to === "CZ" ? "Apply for the visa" : "Apply for residence",
      detail:
        purpose === "business" && to === "CZ"
          ? "In person. The decision takes up to 90 days, or 120 in complicated cases."
          : `In person. The decision can take up to ${rules.decisionDays} days.`,
      where: rules.embassy,
      to: fileBy,
      kind: "step",
      source: rules.source,
    },
    {
      id: "arrive",
      title: `You move to ${toName}`,
      detail: "The day you chose. Every date above is counted back from it.",
      where: toName,
      on,
      kind: "arrival",
    },
  );

  if (to === "SK") {
    const arrival = pick(sk, "iom-study-residence-application");
    stops.push(
      {
        id: "report",
        title: "Report your arrival",
        detail: `Within ${slovakiaWorkRules.reportArrivalWorkingDays} working days. Weekends and Slovak public holidays do not count.`,
        where: "Foreign Police",
        to: addWorkingDays(on, slovakiaWorkRules.reportArrivalWorkingDays),
        kind: "after",
        source: arrival,
      },
      {
        id: "insurance",
        title: "Take out health insurance",
        detail: "The three days count from the day you pick up the residence card.",
        where: "Health insurer",
        when: "Within 3 working days of getting the card",
        kind: "after",
        source: arrival,
      },
      {
        id: "medical",
        title: "Hand in a medical report",
        detail: "It must be no older than 30 days. Students need it too.",
        where: "Foreign Police",
        when: "Within 30 days of getting the card",
        kind: "after",
        source: arrival,
      },
    );
  } else {
    stops.push(
      {
        id: "report",
        title: "Register your stay",
        detail: `Within ${czechiaResidenceRules.registerWithVisaDays} days if you came with a visa for picking up the permit, ${czechiaResidenceRules.registerWithoutVisaDays} days if you came without a visa.`,
        where: "Ministry of the Interior",
        to: addDays(on, czechiaResidenceRules.registerWithVisaDays),
        kind: "after",
        source: pick(cz, "cz-ipc-obligations"),
      },
      ...(purpose === "business"
        ? [
            {
              id: "permit",
              title: "Apply for the residence permit",
              detail: "The business visa is valid for up to a year. The permit replaces it.",
              where: "Ministry of the Interior",
              when: "Before the visa expires",
              kind: "after" as const,
              source: rules.source,
            },
          ]
        : [
            {
              id: "card",
              title: "Pick up the residence card",
              detail: "The sixty days count from the day your photo and fingerprints are taken.",
              where: "Ministry of the Interior",
              when: `Within ${czechiaResidenceRules.cardCollectionDays} days of the biometrics`,
              kind: "after" as const,
              source: pick(cz, "cz-ipc-obligations"),
            },
          ]),
    );
  }
  return stops;
}

const MAX_GUIDE_STOPS = 8;
const MAX_AFTER_STOPS = 4;

/** Steps of a checked guide without official decision periods: in order,
 *  with a date only where the period counts from the arrival day. */
/** The checked guides group their steps by topic, not by day. These steps
 *  need another place in the timetable than their group suggests. */
const GUIDE_ORDER: { ids: RegExp; skip?: true; before?: string; after?: string; withinDays?: number }[] = [
  // Austria: the visa D comes after the approval and before the journey.
  { ids: /^at-.+-visa-d$/, before: "After approval" },
  { ids: /^at-.+-meldezettel$/, withinDays: 3 },
  // Poland: the residence permit is applied for in Poland.
  { ids: /^pl-study-mos$/, after: "Before your legal stay ends" },
  { ids: /^pl-study-(?:fees|proofs|fingerprints)$/, after: "With the online application" },
  { ids: /^ch-(?:wk|se)-insurance$/, after: "Within 3 months of arrival" },
  // Only for some passports or years later: the full list of steps has them.
  { ids: /^(?:pl-study-(?:visa-free|notify)|de-.+-visa-free|at-study-extend)$/, skip: true },
];

function guideStops(stages: readonly RouteStage[], sources: readonly RouteSource[], query: TimetableQuery, toName: string): Stop[] {
  const before: Stop[] = [];
  const after: Stop[] = [];
  for (const stage of stages) {
    const arrival = /arriv/i.test(stage.timing) || /arriv/i.test(stage.title);
    for (const task of stage.tasks) {
      if (task.status === "information" || task.status === "not-applicable") continue;
      const order = GUIDE_ORDER.find((rule) => rule.ids.test(task.id));
      if (order?.skip) continue;
      const label = order?.before ?? order?.after ?? task.dueLabel ?? stage.timing;
      const days = order?.withinDays ?? Number(/^Within (\d+) days of (?:moving in|arrival)$/.exec(label)?.[1] ?? 0);
      const stop: Stop = {
        id: task.id,
        title: task.title,
        detail: "",
        where: "",
        kind: !order?.before && (arrival || order?.after || days) ? "after" : "step",
        ...(days ? { to: addDays(query.on, days) } : { when: label }),
        source: sources.find((source) => task.sourceIds.includes(source.id)),
      };
      (stop.kind === "after" ? after : before).push(stop);
    }
  }
  return [
    ...before.slice(0, MAX_GUIDE_STOPS - Math.min(after.length, MAX_AFTER_STOPS)),
    {
      id: "arrive",
      title: `You move to ${toName}`,
      detail: "",
      where: toName,
      on: query.on,
      kind: "arrival",
    },
    ...after.slice(0, MAX_AFTER_STOPS),
  ];
}

function freeMovementStops(query: TimetableQuery, toName: string): Stop[] {
  const arrive: Stop = {
    id: "arrive",
    title: `You move to ${toName}`,
    detail: "No visa and no residence permit: a valid ID card or passport is enough.",
    where: toName,
    on: query.on,
    kind: "arrival",
  };
  if (query.to === "SK") {
    const source = pick(slovakiaResidentSources as readonly RouteSource[], "iom-eu-citizens");
    const rules = slovakiaEuRegistrationRules;
    const registerFrom = addMonths(query.on, rules.registrationAfterMonths);
    return [
      arrive,
      {
        id: "notice",
        title: "Report where you stay",
        detail: `Within ${rules.noticeOfStayWorkingDays} working days, unless your dormitory or hotel does it for you.`,
        where: "Foreign Police",
        to: addWorkingDays(query.on, rules.noticeOfStayWorkingDays),
        kind: "after",
        source,
      },
      {
        id: "register",
        title: "Register your residence",
        detail: "Only if you stay longer than three months. It is free.",
        where: "Foreign Police",
        from: registerFrom,
        to: addDays(registerFrom, rules.registrationWithinDays),
        kind: "after",
        source,
      },
    ];
  }
  if (query.to === "CZ") {
    return [
      arrive,
      {
        id: "register",
        // The Foreign Police, not the Ministry: the Ministry only issues the
        // optional registration certificate.
        title: "Report where you stay",
        detail: "Only if you stay longer than 30 days. A hotel or dormitory may report it for you.",
        where: "Foreign Police",
        to: addDays(query.on, czechiaResidenceRules.eu.registerWithinDays),
        kind: "after",
        source: pick(cz, "cz-ipc-eu-obligations"),
      },
    ];
  }
  if (query.to === "CH") return [{ ...arrive, detail: "No visa. You register with your commune after you arrive." }];
  return [
    arrive,
    {
      id: "register",
      title: "Register your residence if the country asks for it",
      detail: "Countries may ask for it after three months. Check the local rules for where and when.",
      where: toName,
      from: addMonths(query.on, 3),
      kind: "after",
      when: "After 3 months, if required",
      source: euStudentResidenceSource,
    },
  ];
}

/** The same day some months later (the last day of a shorter month). */
export function addMonths(iso: string, months: number): string {
  const [year, month, day] = iso.split("-").map(Number);
  const first = new Date(Date.UTC(year, month - 1 + months, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  first.setUTCDate(Math.min(day, last));
  return first.toISOString().slice(0, 10);
}

// ------------------------------------------------------------ the timetable

// The order the steps are done in. Several share a last day (everything is
// needed on the day of filing), so sorting by date would mix them up. Steps
// of a guide keep the guide's own order.
const ORDER = ["apply", "entrance", "vacancy", "contract", "setup", "civil", "record", "legalise", "file"];
const rank = (stop: Stop) => {
  const index = ORDER.indexOf(stop.id);
  return index < 0 ? ORDER.length : index;
};
const sorted = (stops: Stop[]) => [
  ...stops.filter((stop) => stop.kind === "step").sort((a, b) => rank(a) - rank(b)),
  ...stops.filter((stop) => stop.kind !== "step"),
];

/** The passport's country as a label ("United States", "Palestinian
 *  territories"); "ZZ" stands for any passport from outside the EU. */
export function passportName(code: string) {
  if (code === "ZZ") return "Non-EU passport";
  return code === "PS" ? "Palestinian territories" : regionName(code);
}

export function buildTimetable(query: TimetableQuery, today: string): Timetable {
  const toName = findCountryPage(query.to)?.name ?? query.to;
  const place = query.to === "NL" ? "the Netherlands" : toName;
  const fromName = passportName(query.from);
  const window = query.purpose === "study" ? studyWindow(query.to, query.field, today) : null;
  const intake = window ? studyStops(query, window, place) : [];
  const base: Timetable = {
    query,
    today,
    kind: "links",
    fromName,
    toName,
    permit: null,
    decisionDays: null,
    fileBy: null,
    late: false,
    earliest: null,
    stops: [],
    notices: [],
    warnings: [],
    checkedAt: null,
    sources: [],
  };

  if (query.from === query.to) {
    return finish({
      ...base,
      kind: "own",
      stops: [
        ...intake,
        {
          id: "arrive",
          title: `You move to ${place}`,
          detail: "You are a citizen: no visa and no residence permit.",
          where: toName,
          on: query.on,
          kind: "arrival",
        },
      ],
    });
  }

  if (isEuEeaSwiss(query.from) && (isEuEeaSwiss(query.to) || query.to === "CH")) {
    return finish({ ...base, kind: "free", stops: [...intake, ...freeMovementStops(query, place)] });
  }

  const warnings = passportWarnings(query.from, query.to);
  const blocked = warnings.filter((warning) => warning.severity === "blocked");
  // The family timetable is for joining a relative with a residence permit
  // there. Where the official exception names them (Czechia), it stays open
  // and the warning is shown above it.
  if (blocked.length && !(query.purpose === "family" && familyMayApply(blocked, "resident"))) {
    return finish({ ...base, kind: "blocked", warnings });
  }

  const rules = datedRules(query.to, query.purpose);
  if (rules) {
    const fileBy = addDays(query.on, -rules.decisionDays);
    // The first day the application itself could be filed: for work in
    // Slovakia the employer has to report the vacancy some weeks before.
    const vacancy = query.to === "SK" && query.purpose === "work";
    const start = vacancy ? addWorkingDays(today, slovakiaWorkRules.vacancyReportWorkingDays) : today;
    const late = fileBy < start;
    const notices: string[] = [];
    if (window && query.on < INTAKE_START) notices.push("The open applications are for studies that start in September 2027.");
    if (window) {
      const after = window.entranceDates.filter((date) => date > fileBy).length;
      if (after > 0 && !late) {
        notices.push(
          after === window.entranceDates.length
            ? `The entrance dates are after ${longDate(fileBy)}. The decision on your residence may then come after ${longDate(query.on)}: ask the faculty how soon it sends the letter.`
            : `At ${after} of ${window.faculties} faculties the entrance date is after ${longDate(fileBy)}. There the decision on your residence may come after ${longDate(query.on)}.`,
        );
      }
    }
    return finish({
      ...base,
      kind: "dated",
      permit: rules.permit,
      decisionDays: rules.decisionDays,
      fileBy,
      late,
      earliest: late ? addDays(start, rules.decisionDays) : null,
      stops: [...intake, ...datedStops(query, rules, place, today)],
      notices,
      warnings,
    });
  }

  if (query.purpose === "study") {
    const route = studyResidenceFor(query.to, query.from);
    if (route) {
      return finish({
        ...base,
        kind: "steps",
        permit: route.permitName,
        stops: [...intake, ...guideStops(route.stages, route.sources, query, place)],
        warnings,
      });
    }
    const source = thirdCountryStudySource(query.to, toName);
    return finish({
      ...base,
      kind: window ? "steps" : "links",
      stops: [
        ...intake,
        {
          id: "official",
          title: "Apply for the visa or residence permit",
          detail: "We have not checked this country's dates yet. The official page says what to bring and where to apply.",
          where: toName,
          when: "Right after admission",
          kind: "step",
          href: countryHref(query.to),
          ...(source ? { source } : {}),
        },
        {
          id: "arrive",
          title: `You move to ${place}`,
          detail: "",
          where: toName,
          on: query.on,
          kind: "arrival",
        },
      ],
      warnings,
    });
  }

  const guide = findCountryGuide(query.to, query.purpose);
  if (guide && guide.coverage !== "official-link") {
    const variant = guide.variants[0];
    return finish({
      ...base,
      kind: "steps",
      permit: variant.label,
      stops: guideStops(variant.stages, guide.sources, query, place),
      warnings,
    });
  }
  return finish({
    ...base,
    kind: "links",
    stops: [
      {
        id: "official",
        title: "Apply for the visa or residence permit",
        detail: "We have not checked this country's dates yet. The official page says what to bring and where to apply.",
        where: toName,
        when: "Before you move",
        kind: "step",
        href: countryHref(query.to),
        source: guide?.sources[0],
      },
      {
        id: "arrive",
        title: `You move to ${place}`,
        detail: "",
        where: toName,
        on: query.on,
        kind: "arrival",
      },
    ],
    warnings,
  });
}

function finish(timetable: Timetable): Timetable {
  const stops = sorted(timetable.stops);
  const sources = [
    ...new Map(
      stops.flatMap((stop) => (stop.source ? [[stop.source.id, stop.source] as const] : [])),
    ).values(),
  ];
  const checked = sources.map((source) => source.checkedAt).filter(Boolean).sort();
  return { ...timetable, stops, sources, checkedAt: checked[0] ?? null };
}

/** Whole days from today to a stop's last day. */
export function daysLeft(stop: Stop, today: string): number | null {
  const date = stop.to ?? stop.on;
  return date ? daysUntil(today, date) : null;
}

// ------------------------------------------------------------ links

const ABROAD = "non-eu-passport-no-residence";

/** The existing detailed route for the same answers, where more questions
 *  (job offer, relative's status, current residence) make it exact. */
export function detailedRouteHref(query: TimetableQuery): string | null {
  const { from, to, purpose, on, field } = query;
  if (isEuEeaSwiss(from) || from === to) return purpose === "study" ? null : countryHref(to);
  if (purpose === "study") {
    if (!studyWindowHas(to)) return null;
    return `/route/profile?${new URLSearchParams({ country: to, program: field ?? "Computer Science", citizenship: from, educationCountry: from }).toString()}`;
  }
  if (to === "SK") {
    const params = new URLSearchParams({ country: "SK", citizenship: from, residenceStatus: ABROAD, move: on });
    if (purpose === "work") {
      params.set("offer", "yes");
      params.set("skGraduate", "no");
      params.set("blueCard", "unsure");
      params.set("shortage", "unsure");
    } else if (purpose === "family") {
      params.set("sponsor", "temporary-residence");
      params.set("relation", "spouse");
      params.set("adults", "yes");
    } else {
      params.set("form", "trade-licence");
    }
    return `/route/${purpose}?${params.toString()}`;
  }
  if (to === "CZ" && purpose === "work") {
    return `/route/czechia?${new URLSearchParams({
      country: "CZ",
      purpose: "work",
      citizenship: from,
      residenceStatus: ABROAD,
      offer: "yes",
      czGraduate: "no",
      blueCard: "unsure",
      move: on,
    }).toString()}`;
  }
  return `/route/guide?${new URLSearchParams({ country: to, purpose, citizenship: from }).toString()}`;
}

const studyCountries = new Set(verifiedPrograms.map((program) => program.countryCode));
const studyWindowHas = (to: string) => studyCountries.has(to);

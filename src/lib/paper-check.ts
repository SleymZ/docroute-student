import { isEuMember } from "@/data/eu-members";
import {
  czechPapers as cz,
  filingCountries,
  filingOutcomes,
  slovakPapers as sk,
  treatyCountries,
  type FilingCountry,
  type FilingOutcome,
  type Paper,
} from "@/data/filing-papers";
import type { MovePurpose } from "@/data/move-purposes";
import { isCitizenshipCode, regionName } from "@/data/region-names";
import { legalisationFor, type Legalisation } from "@/lib/legalisation";
import { addDays, isIsoDate } from "@/lib/residence/deadlines";

// Will the papers be accepted on the day of filing? One list of papers for
// each case (src/data/filing-papers.ts), and for each paper what is wrong
// with it on that day. Pure functions: the page runs them in the browser,
// because what a person has at home never leaves it.

export type FilingWho =
  | "student"
  | "student-minor"
  | "pupil"
  | "employee"
  | "spouse"
  | "teen"
  | "child"
  | "parent"
  | "trader"
  | "company"
  | "owner";

export type FilingQuery = {
  /** Passport. */
  from: string;
  to: FilingCountry;
  purpose: MovePurpose;
  who: FilingWho;
  /** The day the papers are handed in. */
  on: string;
};

/** Who may apply, by country and purpose. One answer: no question. */
const people: Record<FilingCountry, Readonly<Record<MovePurpose, readonly FilingWho[]>>> = {
  SK: {
    study: ["student", "pupil"],
    work: ["employee"],
    family: ["spouse", "teen", "child", "parent"],
    business: ["trader", "company"],
  },
  CZ: {
    study: ["student", "student-minor"],
    work: ["employee"],
    family: ["spouse", "teen", "child"],
    business: ["owner"],
  },
};

export const whoMayApply = (to: FilingCountry, purpose: MovePurpose) => people[to][purpose];

const labels: Record<FilingWho, string> = {
  student: "Student at a university",
  "student-minor": "Student under 18",
  pupil: "Pupil of a secondary school",
  employee: "Employee",
  spouse: "Husband or wife",
  teen: "Child from 14 to 17",
  child: "Child under 14",
  parent: "Parent who needs care",
  trader: "On a trade licence",
  company: "Head of a company",
  owner: "Entrepreneur",
};

/** Czechia asks for a criminal record from the age of 15, Slovakia from 14. */
export function whoLabel(who: FilingWho, to: FilingCountry): string {
  if (to === "CZ" && who === "teen") return "Child from 15 to 17";
  if (to === "CZ" && who === "child") return "Child under 15";
  return labels[who];
}

export const isFilingCountry = (code: string): code is FilingCountry => (filingCountries as readonly string[]).includes(code);

export function parseFilingQuery(
  params: Pick<URLSearchParams, "get">,
  today: string,
  fallback: { from: string; on: string },
): FilingQuery {
  const from = params.get("from")?.toUpperCase() ?? "";
  const to = params.get("to")?.toUpperCase() ?? "";
  const purpose = params.get("for") ?? "";
  const on = params.get("on");
  const country = isFilingCountry(to) ? to : "SK";
  const goal = Object.hasOwn(people[country], purpose) ? (purpose as MovePurpose) : "study";
  const choices = whoMayApply(country, goal);
  const who = choices.find((item) => item === params.get("who")) ?? choices[0];
  return {
    from: isCitizenshipCode(from) && from !== "ZZ" ? from : fallback.from,
    to: country,
    purpose: goal,
    who,
    on: isIsoDate(on) && on >= today ? on : fallback.on,
  };
}

export function filingParams(query: FilingQuery): URLSearchParams {
  const params = new URLSearchParams({ from: query.from, to: query.to, for: query.purpose });
  if (whoMayApply(query.to, query.purpose).length > 1) params.set("who", query.who);
  params.set("on", query.on);
  return params;
}

/** The check for a planned move: the same passport, country and purpose, on
 *  the day the plan says to apply. */
export function checkPath(plan: { from: string; to: string; purpose: MovePurpose }, on: string | null): string | null {
  if (!isFilingCountry(plan.to)) return null;
  const params = new URLSearchParams({ from: plan.from, to: plan.to, for: plan.purpose });
  if (on) params.set("on", on);
  return `/check?${params.toString()}`;
}

// --------------------------------------------------------------- the papers

/** Slovakia asks the other EU countries for their records itself. */
export const recordIsShared = (to: FilingCountry, country: string) => to === "SK" && isEuMember(country);

/** The United States have records of the states and one federal record;
 *  Slovakia takes only the federal one. About its apostille the official pages
 *  disagree (read 2026-12-28): the migration centre and the US embassy in
 *  Bratislava write that it is not needed, the Slovak embassy in Washington
 *  that every federal document needs one. So it stays on the list, and the
 *  embassy is asked first. */
const federalRecord =
  "It has to be the federal record from the FBI: a record of one state is not enough. Allow about 13 weeks. Official sources disagree on whether it needs an apostille, so ask the embassy before you pay for one.";

function records(query: FilingQuery, lived: readonly string[]): Paper[] {
  const base = query.to === "SK" ? sk.record : cz.record;
  const issued = (country: string, text: string): Paper => ({
    ...base,
    id: `record:${country}`,
    country,
    text,
    ...(query.to === "SK" && country === "US" ? { note: federalRecord } : {}),
  });
  const others = [...new Set(lived)]
    .filter((country) => country !== query.from && country !== query.to && !recordIsShared(query.to, country))
    .map((country) =>
      issued(
        country,
        query.to === "SK"
          ? "You lived there for more than 90 days within six months in the last three years."
          : "You lived there for more than six months in total in the last three years.",
      ),
    );
  return [issued(query.from, base.text), ...others];
}

const noRecord: ReadonlySet<FilingWho> = new Set(["pupil", "child"]);

/** Everything that has to lie on the counter, in the order of the page. */
export function buildFolder(query: FilingQuery, lived: readonly string[] = []): Paper[] {
  const { to, purpose, who } = query;
  const record = noRecord.has(who) ? [] : records(query, lived);
  if (to === "SK") {
    const start = [sk.form, sk.passport];
    if (purpose === "study") {
      return [...start, sk.admission, ...record, ...(who === "pupil" ? [sk.housing] : []), sk.feeStudy];
    }
    if (purpose === "work") return [...start, sk.confirmation, ...record, sk.housing, sk.feeWork];
    if (purpose === "business") {
      return [...start, sk.plan, ...record, sk.ownMoney, who === "company" ? sk.companyMoney : sk.traderMoney, sk.housing, sk.feeBusiness];
    }
    if (who === "spouse") return [...start, sk.marriage, ...record, sk.relative, sk.sharedHousing, sk.feeFamily];
    if (who === "parent") {
      return [
        ...start,
        { ...sk.birth, title: "Birth certificate of your child" },
        sk.alone,
        sk.dependent,
        ...record,
        sk.relative,
        sk.sharedHousing,
        sk.feeFamily,
      ];
    }
    return [...start, sk.birth, sk.single, sk.consent, ...record, sk.relative, sk.sharedHousing, sk.feeChild];
  }
  if (purpose === "study") {
    const minor = who === "student-minor";
    return [
      cz.formStudy,
      cz.passport,
      cz.photos,
      cz.admission,
      ...record,
      ...(minor ? [cz.consentStudent] : []),
      minor ? cz.fundsMinor : cz.fundsStudy,
      cz.housing,
      cz.feeStudy,
    ];
  }
  if (purpose === "work") return [cz.formWork, cz.passport, cz.photos, cz.contract, cz.skills, ...record, cz.housing, cz.feeWork];
  if (purpose === "business") {
    return [cz.formBusiness, cz.passport, cz.photos, cz.register, ...record, cz.fundsBusiness, cz.housing, cz.feeBusiness];
  }
  return [
    cz.formFamily,
    cz.passport,
    cz.photos,
    who === "spouse" ? cz.marriage : cz.birth,
    ...(who === "spouse" ? [] : [cz.consentChild]),
    ...record,
    cz.fundsFamily,
    cz.housing,
    cz.feeFamily,
  ];
}

export function filingOutcome({ to, purpose }: Pick<FilingQuery, "to" | "purpose">): FilingOutcome {
  if (to === "SK") return purpose === "work" ? filingOutcomes.skWork : filingOutcomes.sk;
  return purpose === "business" ? filingOutcomes.czBusiness : filingOutcomes.cz;
}

/** How the papers of this country are made valid: which stamp, and whether
 *  a treaty may make it unnecessary. */
export function stampFor(paper: Paper, query: FilingQuery, today: string): { kind: Legalisation; treaty: boolean } | null {
  if (!paper.stamp) return null;
  const country = paper.country ?? query.from;
  return {
    kind: legalisationFor(country, query.to, today),
    treaty: treatyCountries[query.to].includes(country),
  };
}

// ---------------------------------------------------------------- the check

/** What a person says about one paper. */
export type PaperState = {
  have?: boolean;
  /** The office said this one is not needed. */
  skip?: boolean;
  /** The day it was issued. */
  issued?: string;
  /** Passport: the last day it is valid. Others: a shorter validity written
   *  on the paper itself. */
  until?: string;
  stamp?: "yes" | "free";
  translated?: "yes" | "free";
};

export type PaperProblem =
  /** Not there yet. `from`: issued earlier, it would be too old. */
  | { kind: "missing"; from: string | null }
  | { kind: "too-old"; days: number; limit: number; from: string }
  /** It carries its own last day, and that comes before the filing day. */
  | { kind: "expired"; until: string }
  | { kind: "no-date" }
  | { kind: "future" }
  | { kind: "passport-dates" }
  | { kind: "passport-old" }
  | { kind: "passport-ends" }
  | { kind: "stamp" }
  | { kind: "translation" };

export type PaperResult = {
  paper: Paper;
  state: PaperState;
  problems: PaperProblem[];
  ready: boolean;
  /** The last day on which this paper can still be handed in. */
  until: string | null;
  /** Czechia: how long a stay the passport covers. */
  stayUntil: string | null;
};

const dayNumber = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / 86_400_000;
export const daysBetween = (from: string, to: string) => dayNumber(to) - dayNumber(from);

/** The same day of another year or month; the last day of a shorter month. */
export function shiftMonths(iso: string, months: number): string {
  const [year, month, day] = iso.split("-").map(Number);
  const first = new Date(Date.UTC(year, month - 1 + months, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  first.setUTCDate(Math.min(day, last));
  return first.toISOString().slice(0, 10);
}

function checkPassport(state: PaperState, query: FilingQuery): Pick<PaperResult, "problems" | "until" | "stayUntil"> {
  const { on, to } = query;
  const until = isIsoDate(state.until) ? state.until : null;
  const issued = isIsoDate(state.issued) ? state.issued : null;
  if (!until || (to === "CZ" && !issued)) return { problems: [{ kind: "passport-dates" }], until: null, stayUntil: null };
  if (issued && issued > on) return { problems: [{ kind: "future" }], until: null, stayUntil: null };
  // Czechia: issued within the last ten years.
  const tenYears = to === "CZ" && issued ? shiftMonths(issued, 120) : null;
  if (tenYears && tenYears < on) return { problems: [{ kind: "passport-old" }], until: tenYears, stayUntil: null };
  // Czechia: three more months after the day of leaving.
  const stay = to === "CZ" ? shiftMonths(until, -3) : null;
  if (until < on || (stay && stay <= on)) return { problems: [{ kind: "passport-ends" }], until: stay ?? until, stayUntil: null };
  const last = [tenYears, stay ?? until].filter((day): day is string => day !== null).sort()[0];
  return { problems: [], until: last, stayUntil: stay };
}

export function checkPaper(paper: Paper, state: PaperState, query: FilingQuery): PaperResult {
  const { on } = query;
  const result = { paper, state, until: null, stayUntil: null };
  if (state.skip) return { ...result, problems: [], ready: true };
  const earliest = paper.maxAgeDays === null ? null : addDays(on, -paper.maxAgeDays);
  if (!state.have) return { ...result, problems: [{ kind: "missing", from: earliest }], ready: false };
  if (paper.id === "passport") {
    const passport = checkPassport(state, query);
    return { ...result, ...passport, ready: passport.problems.length === 0 };
  }

  const problems: PaperProblem[] = [];
  let until: string | null = null;
  if (paper.maxAgeDays !== null && earliest) {
    const issued = isIsoDate(state.issued) ? state.issued : null;
    if (!issued) problems.push({ kind: "no-date" });
    else if (issued > on) problems.push({ kind: "future" });
    else {
      until = addDays(issued, paper.maxAgeDays);
      // A record that says "valid for 90 days" is over on that day, even
      // where the office would accept 180.
      const own = isIsoDate(state.until) ? state.until : null;
      if (issued < earliest) {
        problems.push({ kind: "too-old", days: daysBetween(issued, on), limit: paper.maxAgeDays, from: earliest });
      } else if (own && own < on) {
        problems.push({ kind: "expired", until: own });
      }
      if (own && own < until) until = own;
    }
  }
  // Nobody should pay for a stamp on a paper that has to be ordered again.
  const again = problems.some(({ kind }) => kind === "too-old" || kind === "expired" || kind === "future");
  if (!again) {
    if (paper.stamp && !state.stamp) problems.push({ kind: "stamp" });
    if (paper.translate && !state.translated) problems.push({ kind: "translation" });
  }
  return { ...result, problems, until, ready: problems.length === 0 };
}

/** One thing to do. `from`: do it on that day or later; null: now. */
export type NextStep = { result: PaperResult; problem: PaperProblem; from: string | null };

export type FolderCheck = {
  results: PaperResult[];
  ready: number;
  complete: boolean;
  /** The last day on which everything ticked so far is still good, and the
   *  paper that ends first. */
  until: string | null;
  first: PaperResult | null;
  steps: NextStep[];
};

export function checkFolder(
  query: FilingQuery,
  states: Readonly<Record<string, PaperState | undefined>>,
  lived: readonly string[],
  today: string,
): FolderCheck {
  const results = buildFolder(query, lived).map((paper) => checkPaper(paper, states[paper.id] ?? {}, query));
  const ready = results.filter((result) => result.ready).length;
  const ending = results
    .filter((result) => result.ready && result.until !== null)
    .sort((a, b) => a.until!.localeCompare(b.until!));
  const steps = results
    .flatMap((result) =>
      result.problems.map((problem): NextStep => {
        const from = "from" in problem && problem.from && problem.from > today ? problem.from : null;
        return { result, problem, from };
      }),
    )
    // What can be done now first, then by day; otherwise the order of the list.
    .sort((a, b) => (a.from ?? "").localeCompare(b.from ?? ""));
  return {
    results,
    ready,
    complete: ready === results.length,
    until: ending[0]?.until ?? null,
    first: ending[0] ?? null,
    steps,
  };
}

/** The order of the list and of the windows: from home, from the new country,
 *  then what a person prepares alone. */
export const inListOrder = (results: readonly PaperResult[]): PaperResult[] =>
  (["home", "there", "you"] as const).flatMap((from) => results.filter((result) => result.paper.from === from));

export const recordCountry = (paper: Paper) => (paper.country ? regionName(paper.country) : null);

import { checkFolder, type FilingQuery, type FolderCheck, type PaperState } from "@/lib/paper-check";
import { addDays } from "@/lib/residence/deadlines";
import { buildTimetable, parseTimetableQuery } from "@/lib/timetable";

// The example of the check on the home page: a student with everything in the
// folder and one paper that looks fine today and is too old on the day they
// apply. Counted by the same engine, so it can never disagree with the check.

export type PaperExample = {
  query: FilingQuery;
  check: FolderCheck;
  /** The day the criminal record was issued. */
  issued: string;
  /** How old it is on the day the student applies, and how old it may be. */
  days: number;
  limit: number;
  /** The first day on which a new one is worth ordering. */
  orderFrom: string;
};

/** Nine days too old: it happens to people who start early. */
const AGE = 99;

export function paperExample(today: string, passport: string): PaperExample {
  const plan = (from: string) =>
    buildTimetable(parseTimetableQuery(new URLSearchParams({ from, to: "SK", for: "study" }), today, { from }), today);
  // A passport that needs no permit has no papers to hand in: Ukraine then.
  const own = plan(passport);
  const from = own.kind === "dated" ? passport : "UA";
  const fileBy = own.kind === "dated" ? own.fileBy : plan("UA").fileBy;
  const on = fileBy && fileBy > today ? fileBy : addDays(today, 120);
  const query: FilingQuery = { from, to: "SK", purpose: "study", who: "student", on };
  const issued = addDays(on, -AGE);
  const have: PaperState = { have: true };
  const states: Record<string, PaperState> = {
    form: have,
    passport: { have: true, until: addDays(on, 1200) },
    admission: have,
    fee: have,
    [`record:${from}`]: { have: true, issued, stamp: "yes", translated: "yes" },
  };
  const check = checkFolder(query, states, [], today);
  for (const { problems } of check.results) {
    for (const problem of problems) {
      if (problem.kind === "too-old") {
        return { query, check, issued, days: problem.days, limit: problem.limit, orderFrom: problem.from };
      }
    }
  }
  throw new Error("The example has to show a paper that is too old");
}

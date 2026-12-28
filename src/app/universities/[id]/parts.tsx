import type { ReactNode } from "react";
import Link from "next/link";
import { AlertCircle, ArrowUpRight, CheckCircle2, CircleDashed, ExternalLink } from "lucide-react";

import { AdmissionSources } from "@/components/AdmissionSources";
import { HouseWindow } from "@/components/house/HouseWindow";
import house from "@/components/house/House.module.css";
import { thirdCountryStudySource } from "@/data/study-residence-links";
import type { Locale } from "@/i18n/config";
import { findCountryPage } from "@/lib/country-list";
import { coverageRows } from "@/lib/coverage";
import { decisionTimes } from "@/lib/decision-times";
import { feeText, openDeadline } from "@/lib/deadline-list";
import type { DueGroup } from "@/lib/document-due";
import { paint, unlitAt } from "@/lib/house";
import { planPagePath } from "@/lib/plan-pages";
import { hasPlanPage } from "@/lib/plan-steps";
import { formatProgramDegree } from "@/lib/profile-options";
import { daysText } from "@/lib/timetable-format";
import type { AdmissionProgram, MatchCheck, OfficialSource } from "@/types/admission";

import styles from "./UniversityPage.module.css";

export function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00Z`));
}

/** The facts one asks for first, on the wall under the name of the
 *  programme. The last day to apply hangs on an enamel plate. */
export function KeyFacts({ program, closed }: { program: AdmissionProgram; closed: boolean }) {
  const { application } = program;
  const fee = feeText(program);
  return (
    <dl className={styles.key}>
      {closed ? (
        <div>
          <dt>Application deadline</dt>
          <dd>
            <span>{formatDate(application.deadline)}</span>, <span>closed</span>
          </dd>
        </div>
      ) : (
        <div className={house.plate}>
          <dt>Apply by</dt>
          <dd>{formatDate(application.deadline)}</dd>
        </div>
      )}
      {fee ? (
        <div data-long={fee.length > 24 || undefined}>
          <dt>Application fee</dt>
          <dd>{fee}</dd>
        </div>
      ) : null}
      <div>
        <dt>Teaching language</dt>
        <dd>{program.instructionLanguages.map((language) => language.name).join(", ")}</dd>
      </div>
    </dl>
  );
}

/** One part of the requirements: a heading, a line about it and its rows. */
export function Block({ title, text, children }: { title: string; text?: ReactNode; children: ReactNode }) {
  return (
    <section className={styles.block}>
      <h3>{title}</h3>
      {text ? <p className={styles.about}>{text}</p> : null}
      {children}
    </section>
  );
}

type Cited = { id: string; sourceIds: readonly string[] };

/** Where a row was read. One page for everything is named once, under the
 *  rows; of several each row gives the numbers in the list at the end. */
function Refs({ ids, sources }: { ids: readonly string[]; sources: readonly OfficialSource[] }) {
  if (sources.length < 2) return null;
  return (
    <span className={styles.refs}>
      {sources.map((source, index) =>
        ids.includes(source.id) ? (
          <a
            key={source.id}
            href={source.url}
            target="_blank"
            rel="noopener noreferrer"
            title={source.title}
            aria-label={source.title}
          >
            {index + 1}
          </a>
        ) : null,
      )}
    </span>
  );
}

function OnlySource({ sources }: { sources: readonly OfficialSource[] }) {
  return sources.length === 1 ? <AdmissionSources sourceIds={[sources[0].id]} sources={sources} /> : null;
}

/** Rules as rows: what it is on the left, what the faculty says on the right. */
export function Rules({
  items,
  sources,
}: {
  items: ReadonlyArray<Cited & { title: string; text: string; status?: MatchCheck["status"] }>;
  sources: readonly OfficialSource[];
}) {
  return (
    <>
      <dl className={styles.rows}>
        {items.map((item) => (
          <div key={item.id}>
            <dt>
              {item.status ? <StatusMark status={item.status} /> : null}
              <span>{item.title}</span>
            </dt>
            <dd>
              <p>
                <span>{item.text}</span> <Refs ids={item.sourceIds} sources={sources} />
              </p>
            </dd>
          </div>
        ))}
      </dl>
      <OnlySource sources={sources} />
    </>
  );
}

function StatusMark({ status }: { status: MatchCheck["status"] }) {
  const Icon = status === "met" ? CheckCircle2 : status === "missing" ? AlertCircle : CircleDashed;
  return <Icon size={19} aria-hidden="true" data-status={status} />;
}

/** The papers of a programme, each under the day it is due. */
export function DocumentDays({ groups, sources }: { groups: readonly DueGroup[]; sources: readonly OfficialSource[] }) {
  return (
    <>
      <dl className={styles.rows}>
        {groups.map((group) => (
          <div key={`${group.when}-${group.items[0].id}`}>
            <dt>{group.when}</dt>
            <dd>
              <ul className={styles.papers}>
                {group.items.map((item) => (
                  <li key={item.id}>
                    <h4>{item.title}</h4>
                    <p>
                      <span>{item.description}</span> <Refs ids={item.sourceIds} sources={sources} />
                    </p>
                    {item.conditional ? <p>Conditional: only if this entrance route is confirmed.</p> : null}
                  </li>
                ))}
              </ul>
            </dd>
          </div>
        ))}
      </dl>
      <OnlySource sources={sources} />
    </>
  );
}

/** The official pages everything above was read on. */
export function SourceLinks({
  sources,
  numbered = false,
}: {
  sources: ReadonlyArray<Pick<OfficialSource, "title" | "url" | "checkedAt"> & { publisher?: string }>;
  /** The rows above refer to these pages by number. */
  numbered?: boolean;
}) {
  const List = numbered ? "ol" : "ul";
  return (
    <List className={styles.sources}>
      {sources.map((source) => (
        <li key={source.url}>
          <a href={source.url} target="_blank" rel="noopener noreferrer">
            {source.title}
            <ExternalLink size={14} aria-hidden="true" />
          </a>
          <small>
            {source.publisher ? (
              <>
                <span>{source.publisher}</span>, checked {formatDate(source.checkedAt)}
              </>
            ) : (
              <>checked {formatDate(source.checkedAt)}</>
            )}
          </small>
        </li>
      ))}
    </List>
  );
}

/**
 * Every programme of the university whose rules we have read, under its
 * faculty and its last day. `field` comes first when the visitor came for it.
 */
export function CheckedProgrammes({
  programs,
  field,
  today,
  href,
}: {
  programs: readonly AdmissionProgram[];
  field: string | null;
  today: string;
  href: (program: AdmissionProgram) => string;
}) {
  const groups = new Map<string, { faculty: string; deadline: string | null; own: boolean; items: AdmissionProgram[] }>();
  for (const program of programs) {
    const deadline = openDeadline(program, today)?.deadline ?? null;
    const own = program.category === field;
    const key = [program.faculty, deadline, own].join("|");
    const group = groups.get(key);
    if (group) group.items.push(program);
    else groups.set(key, { faculty: program.faculty, deadline, own, items: [program] });
  }
  const sorted = [...groups.values()].sort(
    (a, b) => Number(b.own) - Number(a.own) || (a.deadline ?? "9").localeCompare(b.deadline ?? "9"),
  );
  return (
    <ul className={styles.programmes}>
      {sorted.map((group) => (
        <li key={[group.faculty, group.deadline, group.own].join("|")}>
          {group.deadline ? (
            <p className={house.plate}>
              Apply by <strong>{formatDate(group.deadline)}</strong>
            </p>
          ) : (
            <p className={styles.closed}>Closed</p>
          )}
          <div>
            <h4>{group.faculty}</h4>
            <ul>
              {group.items.map((program) => (
                <li key={program.id}>
                  <Link href={href(program)}>{program.programName}</Link>
                  <small>
                    <span>{formatProgramDegree(program)}</span>,{" "}
                    <span>{program.instructionLanguages.map((language) => language.name).join(", ")}</span>
                  </small>
                </li>
              ))}
            </ul>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Universities of the same country whose rules we have read: the way on from
 *  a university about which we know nothing yet. */
export function CheckedNearby({ programs, today }: { programs: readonly AdmissionProgram[]; today: string }) {
  const byUniversity = new Map<string, AdmissionProgram[]>();
  for (const program of programs) {
    byUniversity.set(program.universityId, [...(byUniversity.get(program.universityId) ?? []), program]);
  }
  const universities = [...byUniversity]
    .map(([id, items]) => ({
      id,
      name: items[0].universityName,
      city: items[0].city,
      count: items.length,
      deadline: items.flatMap((program) => openDeadline(program, today)?.deadline ?? []).sort()[0] ?? null,
    }))
    .sort((a, b) => (a.deadline ?? "9").localeCompare(b.deadline ?? "9") || a.name.localeCompare(b.name));
  return (
    <ul className={styles.programmes}>
      {universities.map((university) => (
        <li key={university.id}>
          {university.deadline ? (
            <p className={house.plate}>
              Apply by <strong>{formatDate(university.deadline)}</strong>
            </p>
          ) : (
            <p className={styles.closed}>Closed</p>
          )}
          <div>
            <Link href={`/universities/${encodeURIComponent(university.id)}`}>{university.name}</Link>
            <small className={styles.apart}>
              <span>{university.city}</span>
              <span>Programs: {university.count}</span>
            </small>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** What we can say about the permit after admission in this country: our own
 *  plan, or at least the official page. Nothing for a country we do not have. */
export function permitStep(code: string) {
  const country = findCountryPage(code);
  if (!country) return null;
  const level = hasPlanPage(code, "study") ? coverageRows().find((row) => row.code === code)?.levels.study : "links";
  const source = level === "links" ? thirdCountryStudySource(code, country.name) : null;
  if (level === "links" && !source) return null;
  const days = decisionTimes
    .find((item) => item.code === code)
    ?.times.find((time) => time.id === `${code.toLowerCase()}-study`)?.days;
  return { code, level, source, days };
}

/** What comes when the university has said yes, on a piece of the country's
 *  wall. The window is lit where we have checked the steps ourselves. */
export function AfterAdmission({
  step: { code, level, source, days },
  locale,
}: {
  step: NonNullable<ReturnType<typeof permitStep>>;
  locale: Locale;
}) {
  return (
    <aside className={`wall ${styles.after}`} style={paint(code)}>
      <HouseWindow
        set={source ? "closed" : "step"}
        name={source ? unlitAt(0) : "card"}
        sizes="150px"
      />
      <div>
        <h2>After admission</h2>
        {days ? (
          <p className={styles.wait}>
            <span>Decision within</span> <b translate="no">{daysText(days, locale)}</b>
          </p>
        ) : null}
      </div>
      <p>
        <span>Without an EU, EEA or Swiss passport you will usually need a student visa or residence permit too.</span>{" "}
        {level === "dates" ? (
          <span>The plan shows every paper and its last day.</span>
        ) : level === "steps" ? (
          <span>The plan shows the steps in order.</span>
        ) : (
          <span>We have not checked the steps for this country yet, so read the official page.</span>
        )}
      </p>
      {source ? (
        <a href={source.url} target="_blank" rel="noreferrer" className="secondary-button">
          Official page
          <ArrowUpRight size={16} aria-hidden="true" />
        </a>
      ) : (
        <Link href={planPagePath(code, "study", null)} className="secondary-button">
          Open the plan
        </Link>
      )}
    </aside>
  );
}

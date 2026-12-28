import Link from "next/link";
import { CalendarPlus, FileCheck2, ImageDown, ListChecks, TriangleAlert } from "lucide-react";

import { HouseWindow } from "@/components/house/HouseWindow";
import house from "@/components/house/House.module.css";
import type { MovePurpose } from "@/data/move-purposes";
import type { RestrictionNote } from "@/data/russia-belarus";
import { localizedPath, type Locale } from "@/i18n/config";
import { daysText, fullDay, stopDate } from "@/lib/timetable-format";
import { sillThing, unlitAt } from "@/lib/house";
import { countryHref } from "@/lib/country-list";
import { checkPath } from "@/lib/paper-check";
import { planPath } from "@/lib/plan-pages";
import { hasPlanPage } from "@/lib/plan-steps";
import {
  daysLeft,
  nextEvent,
  stopState,
  timetableParams,
  type NextEvent,
  type Stop,
  type Timetable,
} from "@/lib/timetable";

import { ShareTimetable } from "./ShareTimetable";
import styles from "./Timetable.module.css";

const purposeNames: Record<MovePurpose, string> = {
  study: "Study",
  work: "Work",
  family: "Family",
  business: "Business",
};

/** What the big number counts down to. */
const nextTexts: Record<string, string> = {
  apply: "until applications close",
  "apply-first": "until the first application deadline",
  entrance: "until the last entrance date",
  "record-opens": "until you can order the criminal record",
  vacancy: "until your employer must report the job",
  contract: "until the contract must be signed",
  setup: "until the business papers must be ready",
  civil: "until the family papers must be ready",
  record: "until the last day to apply for residence",
  legalise: "until the last day to apply for residence",
  file: "until the last day to apply for residence",
};

const nextKey = ({ stop, opens }: NextEvent) =>
  opens ? "record-opens" : stop.id === "apply" && stop.from ? "apply-first" : stop.id;

/** The visitor's own floor of the house: one window for every step, in
 *  order, with its day on the plate, and a balcony on the day they arrive. */
export function TimetableSheet({
  timetable,
  locale,
  basePath = "/",
  detailed = false,
}: {
  timetable: Timetable;
  locale: Locale;
  /** The page the answers live on: links that change them stay there. */
  basePath?: string;
  /** On the plan page the full steps follow, so no link to them. */
  detailed?: boolean;
}) {
  const { query, kind, today } = timetable;
  const next = nextEvent(timetable);
  const params = timetableParams(query);
  const withAnswers = (patch: Record<string, string>) => {
    const changed = new URLSearchParams(params);
    for (const [name, value] of Object.entries(patch)) changed.set(name, value);
    return `${basePath}?${changed.toString()}`;
  };
  const calendar = new URLSearchParams(params);
  calendar.set("lang", locale);
  // A poster for a phone story, with the visitor's own dates.
  const poster = new URLSearchParams([...params, ["size", "story"], ["lang", locale]]);
  const blocked = kind === "blocked";
  const fileBy = timetable.late ? null : timetable.fileBy;
  const check = kind === "dated" ? checkPath(query, fileBy) : null;

  return (
    <section className={styles.plan} aria-labelledby="timetable-title" data-kind={kind}>
      <header className={styles.head}>
        <div className={styles.route}>
          <h2 id="timetable-title">
            <span>{timetable.fromName}</span>
            <span className={styles.arrow} aria-hidden="true" />
            <span className="sr-only">to</span> <span>{timetable.toName}</span>
          </h2>
          <p>
            <span>{purposeNames[query.purpose]}</span>
            {query.field ? (
              <>
                , <span>{query.field}</span>
              </>
            ) : null}
            , <span translate="no">{fullDay(query.on, locale)}</span>
          </p>
        </div>
        {next && !timetable.late ? (
          <p className={styles.next}>
            <strong translate="no">{daysText(next.days, locale)}</strong>
            <span>{nextTexts[nextKey(next)] ?? "until the next step"}</span>
          </p>
        ) : null}
      </header>

      {timetable.late && timetable.earliest && timetable.decisionDays ? (
        <div className={styles.alert} role="status">
          <TriangleAlert size={22} aria-hidden="true" />
          <div>
            <strong>This date is too close</strong>
            {timetable.fileBy && timetable.fileBy < today ? (
              <p>
                The decision can take {timetable.decisionDays} days, so the papers should already be at the embassy. The
                first day that leaves enough time is <b translate="no">{fullDay(timetable.earliest, locale)}</b>.
              </p>
            ) : (
              <p>
                The employer should already have reported the vacancy. The first day that leaves enough time is{" "}
                <b translate="no">{fullDay(timetable.earliest, locale)}</b>.
              </p>
            )}
            <Link href={withAnswers({ on: timetable.earliest })} scroll={false} className={styles.inlineLink}>
              Use this day
            </Link>
          </div>
        </div>
      ) : null}

      {timetable.warnings.length ? (
        <PassportNotices warnings={blocked ? timetable.warnings.slice(0, 1) : timetable.warnings} />
      ) : null}

      {blocked ? (
        <div className={styles.elsewhere}>
          <p>Look at another country for this passport:</p>
          <div className={styles.actions}>
            {query.to !== "SK" ? (
              // A plan page has its country in the path, not in the answers.
              <Link
                href={detailed ? planPath({ ...query, to: "SK" }) : withAnswers({ to: "SK" })}
                scroll={false}
                className={styles.primary}
              >
                Timetable for Slovakia
              </Link>
            ) : null}
            <Link href={`/match?purpose=${query.purpose}`} className={styles.secondary}>
              Compare the EU countries
            </Link>
          </div>
        </div>
      ) : (
        <div className={styles.body}>
          {/* What to know about these dates stands on the wall after the last window. */}
          <div className={styles.stops}>
            <ol role="list">
              {timetable.stops.map((stop, index) => (
                <StopWindow key={stop.id} stop={stop} index={index} today={today} locale={locale} />
              ))}
            </ol>
            {timetable.notices.length ? (
              <div className={styles.notices}>
                {timetable.notices.map((notice) => (
                  <p key={notice}>{notice}</p>
                ))}
              </div>
            ) : null}
          </div>
          <div className={styles.side}>
            {check ? (
              <div className={styles.check} data-print-hide="">
                <h3>Will your papers be accepted?</h3>
                <p>
                  {fileBy ? (
                    <>
                      Tick the ones you have. We count their age for <b translate="no">{fullDay(fileBy, locale)}</b>, the last
                      day to apply.
                    </>
                  ) : (
                    "Tick the ones you have. We count their age for the day you apply."
                  )}
                </p>
                <Link href={check} className={styles.primary}>
                  <FileCheck2 size={19} aria-hidden="true" />
                  Check my papers
                </Link>
              </div>
            ) : null}
            <div className={styles.actions} data-print-hide="">
              {!detailed && (kind === "dated" || kind === "steps") && hasPlanPage(query.to, query.purpose) ? (
                <Link href={planPath(query)} className={check ? styles.secondary : styles.primary}>
                  <ListChecks size={19} aria-hidden="true" />
                  Every step in detail
                </Link>
              ) : !detailed ? (
                <Link href={countryHref(query.to)} className={styles.primary}>
                  <ListChecks size={19} aria-hidden="true" />
                  More about this country
                </Link>
              ) : null}
              {/* A plain link: phones offer to add the file to the calendar. */}
              <a href={`/timetable.ics?${calendar.toString()}`} className={detailed && !check ? styles.primary : styles.secondary}>
                <CalendarPlus size={18} aria-hidden="true" />
                Add to my calendar
              </a>
              {kind === "dated" || kind === "steps" ? (
                <a href={`/api/timetable-image?${poster.toString()}`} download="docroute-timetable.png" className={styles.secondary}>
                  <ImageDown size={18} aria-hidden="true" />
                  Save as picture
                </a>
              ) : null}
              <ShareTimetable
                path={`${localizedPath(basePath, locale)}?${params.toString()}`}
                title="My timetable for moving to Europe"
              />
            </div>
            <SmallPrint timetable={timetable} locale={locale} />
          </div>
        </div>
      )}
      {blocked ? <SmallPrint timetable={timetable} locale={locale} /> : null}
    </section>
  );
}

function StopWindow({ stop, index, today, locale }: { stop: Stop; index: number; today: string; locale: Locale }) {
  const date = stopDate(stop, locale);
  const state = stopState(stop, today);
  const left = daysLeft(stop, today);
  const arrival = stop.kind === "arrival";
  return (
    <li className={styles.stop} data-kind={stop.kind} data-state={state}>
      {arrival ? (
        <HouseWindow set="arrive" sizes="(max-width: 700px) 92vw, 520px" className={styles.view} />
      ) : state === "missed" ? (
        // The day has passed: this window is shut.
        <HouseWindow set="closed" name={unlitAt(index)} sizes="(max-width: 700px) 112px, 250px" className={styles.view} />
      ) : (
        <HouseWindow set="step" name={sillThing(stop)} sizes="(max-width: 700px) 112px, 250px" className={styles.view} />
      )}
      <div className={styles.what}>
        <p className={`${house.plate} ${styles.when}`}>
          {date ? (
            <span translate="no">
              <b>
                {date.parts.map((part, at) => (
                  <span key={at}>
                    {at > 0 ? " " : null}
                    <span className={styles.unbroken}>{part}</span>
                  </span>
                ))}
              </b>{" "}
              <small>{date.year}</small>
            </span>
          ) : (
            <span className={styles.words}>{stop.when}</span>
          )}
        </p>
        <h3>{stop.href ? <Link href={stop.href}>{stop.title}</Link> : stop.title}</h3>
        {stop.detail ? <p>{stop.detail}</p> : null}
        {stop.where && !arrival ? <p className={styles.where}>{stop.where}</p> : null}
        {state === "missed" ? (
          <p className={styles.missed}>This day has passed.</p>
        ) : stop.kind === "step" && left !== null && left <= 45 ? (
          <p className={styles.soon} translate="no">
            {daysText(left, locale)}
          </p>
        ) : null}
      </div>
    </li>
  );
}

export function PassportNotices({ warnings }: { warnings: readonly RestrictionNote[] }) {
  return (
    <div className={styles.warnings}>
      {warnings.map((warning) => (
        <div key={warning.id} className={styles.alert} role="note">
          <TriangleAlert size={22} aria-hidden="true" />
          <details open={warning.severity === "blocked"}>
            <summary>{warning.title}</summary>
            <p>{warning.description}</p>
            {warning.solution ? (
              <p>
                <b>{warning.severity === "blocked" ? "Exceptions:" : "Solution:"}</b> <span>{warning.solution}</span>
              </p>
            ) : null}
            <p>
              {warning.sources.map((source) => (
                <a key={source.id} href={source.url} target="_blank" rel="noreferrer" className={styles.inlineLink}>
                  {source.publisher}
                </a>
              ))}
            </p>
          </details>
        </div>
      ))}
    </div>
  );
}

function SmallPrint({ timetable, locale }: { timetable: Timetable; locale: Locale }) {
  const publishers = [...new Map(timetable.sources.map((source) => [source.publisher, source])).values()];
  return (
    <div className={styles.smallPrint}>
      {timetable.kind === "dated" && timetable.decisionDays ? (
        <p>
          Counted from the longest official decision time: {timetable.decisionDays} days. For a first permit, applied for from
          abroad.
        </p>
      ) : timetable.kind === "steps" ? (
        <p>This country publishes no fixed decision time that we could check, so some steps have no date.</p>
      ) : null}
      {timetable.checkedAt ? (
        <p>
          Rules checked <span translate="no">{fullDay(timetable.checkedAt, locale)}</span>:{" "}
          {publishers.map((source, index) => (
            <span key={source.id}>
              {index > 0 ? ", " : null}
              <a href={source.url} target="_blank" rel="noreferrer">
                {source.publisher}
              </a>
            </span>
          ))}
        </p>
      ) : null}
    </div>
  );
}

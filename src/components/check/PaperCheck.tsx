"use client";

import { useId } from "react";
import { Printer, X } from "lucide-react";

import { citizenshipCountryOptions } from "@/data/applicant-countries";
import { czechPages, filingSources, type FilingSourceId } from "@/data/filing-papers";
import { regionName } from "@/data/region-names";
import house from "@/components/house/House.module.css";
import { PlusFeature } from "@/components/Plus";
import { useLocale, useT } from "@/i18n/client";
import { useAccess } from "@/hooks/useAccess";
import { usePaperFolder } from "@/hooks/usePaperFolder";
import {
  checkFolder,
  filingOutcome,
  inListOrder,
  recordCountry,
  recordIsShared,
  stampFor,
  type FilingQuery,
  type FolderCheck,
  type NextStep,
} from "@/lib/paper-check";
import { fullDay } from "@/lib/timetable-format";

import styles from "./Check.module.css";
import { OfficeSheet } from "./OfficeSheet";
import { PaperHouse } from "./PaperHouse";
import { PaperRow } from "./PaperRow";
import { PriceQuestion } from "./PriceQuestion";

/** The papers of one application, what the office will say about each of them
 *  on the chosen day, and what to do until then. */
export function PaperCheck({ query, today }: { query: FilingQuery; today: string }) {
  const locale = useLocale();
  const access = useAccess();
  const { folder, setPaper, setLived, clear } = usePaperFolder(query);
  const check = checkFolder(query, folder.papers, folder.lived, today);
  const outcome = filingOutcome(query);
  const page = czechPages[query.purpose];
  const slovak = query.to === "SK";
  const started = folder.lived.length > 0 || Object.keys(folder.papers).length > 0;
  const groups = (
    [
      { from: "home", title: "From home" },
      { from: "there", title: slovak ? "From Slovakia" : "From Czechia" },
      { from: "you", title: "You prepare yourself" },
    ] as const
  ).map((group) => ({ ...group, results: check.results.filter((result) => result.paper.from === group.from) }));
  // The windows of the house follow the list.
  const results = inListOrder(check.results);

  // Open to everyone during the beta (src/lib/access.ts).
  if (!access.plus) {
    return (
      <div className={styles.elsewhere}>
        <PlusFeature feature="check" />
      </div>
    );
  }

  return (
    <>
      <div className={styles.floor} data-print-hide="">
        <section className={styles.papers} aria-labelledby="papers-title">
          <header className={styles.top}>
            <h2 id="papers-title">Tick what you already have</h2>
            <p>
              <span>Your ticks and dates stay in this browser.</span>{" "}
              {started ? (
                <button type="button" onClick={clear}>
                  Clear everything
                </button>
              ) : null}
            </p>
          </header>
          {groups.map((group) =>
            group.results.length ? (
              <section key={group.from} className={styles.group}>
                <h3>{group.title}</h3>
                <ul>
                  {group.results.map((result) => (
                    <PaperRow
                      key={result.paper.id}
                      result={result}
                      query={query}
                      today={today}
                      onChange={(patch) => setPaper(result.paper.id, patch)}
                    />
                  ))}
                </ul>
                {group.results.some((result) => result.paper.country) ? (
                  <Lived query={query} lived={folder.lived} onChange={setLived} />
                ) : null}
              </section>
            ) : null,
          )}
          <p className={styles.bar} data-complete={check.complete || undefined} aria-hidden="true">
            <span>
              {results.map((result) => (
                <i key={result.paper.id} data-ready={result.ready || undefined} />
              ))}
            </span>
            <Count check={check} />
          </p>
        </section>

        <aside className={styles.side} aria-label="Your papers as a house">
          <PaperHouse query={query} results={results} complete={check.complete} locale={locale} />
          <div className={styles.verdict}>
            <p role="status">
              <Count check={check} />
            </p>
            {check.complete ? <Lasts check={check} /> : <p>A window lights up when its paper is in order for that day.</p>}
            <a href="#sheet" className="secondary-button">
              <Printer size={18} aria-hidden="true" />
              The list for the office
            </a>
          </div>
        </aside>
      </div>

      <Steps query={query} check={check} today={today} />

      <section className={styles.know} aria-labelledby="know-title" data-print-hide="">
        <h2 id="know-title">Before you go</h2>
        <div>
          <Fact title="If something is missing" text={outcome.incomplete} source={slovak ? "skAct" : page} />
          <Stamps query={query} check={check} today={today} />
          <div>
            <h3>Translation</h3>
            <p>
              {slovak
                ? "Into Slovak or Czech, by an official translator. A translation made abroad must be confirmed by a Slovak embassy, except one made in Czechia."
                : "Into Czech, by a certified translator."}{" "}
              <Source id={slovak ? "skApplication" : page} />
            </p>
          </div>
          <Fact title="Copies" text={outcome.copies} source={slovak ? "skStudy" : page} />
          <Fact title="Too early to pay for" text={outcome.notYet} source={slovak ? "skApplication" : page} />
        </div>
      </section>

      <OfficeSheet query={query} check={check} today={today} />
      {started ? <PriceQuestion query={query} /> : null}
    </>
  );
}

function Count({ check }: { check: FolderCheck }) {
  return check.complete ? (
    <strong>All papers are ready</strong>
  ) : (
    <strong>
      Ready: <span>{check.ready}</span> of <span>{check.results.length}</span>
    </strong>
  );
}

/** How long the finished folder stays good, if the appointment moves. */
function Lasts({ check }: { check: FolderCheck }) {
  const locale = useLocale();
  if (!check.until || !check.first) return null;
  return (
    <p>
      They stay good until{" "}
      <b translate="no">{fullDay(check.until, locale)}</b>. First to end: <span>{check.first.paper.title}</span>.
    </p>
  );
}

/** More criminal records: one for every country of the last three years. */
function Lived({
  query,
  lived,
  onChange,
}: {
  query: FilingQuery;
  lived: readonly string[];
  onChange: (lived: string[]) => void;
}) {
  const id = useId();
  const locale = useLocale();
  const t = useT();
  const collator = new Intl.Collator(locale);
  const options = citizenshipCountryOptions
    .filter(({ code }) => code !== "ZZ" && code !== query.from && code !== query.to && !lived.includes(code))
    .sort((a, b) => collator.compare(t(a.name), t(b.name)));
  return (
    <div className={styles.lived}>
      <label htmlFor={id}>Did you live in another country in the last three years?</label>
      <p id={`${id}-rule`}>
        {query.to === "SK"
          ? "Count a country where you stayed for more than 90 days within six months."
          : "Count a country where you stayed for more than six months in total."}
      </p>
      <select id={id} aria-describedby={`${id}-rule`} value="" onChange={(event) => onChange([...lived, event.target.value])}>
        <option value="">Add a country</option>
        {options.map((option) => (
          <option key={option.code} value={option.code}>
            {option.name}
          </option>
        ))}
      </select>
      {lived.length ? (
        <ul>
          {lived.map((code) => (
            <li key={code}>
              <span>
                <b>{regionName(code)}</b>{" "}
                {recordIsShared(query.to, code) ? (
                  <span>No paper needed: Slovakia asks for this record itself. You only fill in your details.</span>
                ) : null}
              </span>
              <button type="button" onClick={() => onChange(lived.filter((item) => item !== code))} aria-label={`Remove ${t(regionName(code))}`}>
                <X size={18} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

const silent = new Set(["no-date", "passport-dates", "future"]);

/** What is left, in the order of the days: now, from the day on which a
 *  paper will be fresh enough, and the day of the application. */
function Steps({ query, check, today }: { query: FilingQuery; check: FolderCheck; today: string }) {
  const locale = useLocale();
  const steps = check.steps.filter((step) => !silent.has(step.problem.kind));
  const days = [...new Set(steps.map((step) => step.from))];
  return (
    <section className={styles.steps} aria-labelledby="steps-title" data-print-hide="">
      <h2 id="steps-title">What to do and when</h2>
      <ol>
        {days.map((from) => (
          <li key={from ?? "now"}>
            <p className={`${house.plate} ${styles.when}`}>
              {from ? (
                <>
                  <b translate="no">{fullDay(from, locale)}</b>
                  <small>or later</small>
                </>
              ) : (
                <b>Now</b>
              )}
            </p>
            <ul>
              {steps
                .filter((step) => step.from === from)
                .map((step) => (
                  <Step key={`${step.result.paper.id}-${step.problem.kind}`} step={step} query={query} today={today} />
                ))}
            </ul>
          </li>
        ))}
        <li>
          <p className={`${house.plate} ${styles.when}`}>
            <b translate="no">{fullDay(query.on, locale)}</b>
          </p>
          <ul>
            <li>
              <strong>Apply in person</strong>
              <span>Take the papers, the fee and the list for the office with you.</span>
            </li>
          </ul>
        </li>
      </ol>
    </section>
  );
}

function Step({ step, query, today }: { step: NextStep; query: FilingQuery; today: string }) {
  const { paper } = step.result;
  const { kind } = step.problem;
  const stamp = stampFor(paper, query, today);
  const country = recordCountry(paper);
  const about = (
    <span>
      <span>{paper.title}</span>
      {country ? (
        <>
          : <span>{country}</span>
        </>
      ) : null}
    </span>
  );
  if (kind === "stamp") {
    return (
      <li>
        <strong>{stamp?.kind === "legalisation" ? "Get the legalisation" : "Get the apostille"}</strong>
        {about}
      </li>
    );
  }
  if (kind === "translation") {
    return (
      <li>
        <strong>Get the translation</strong>
        {about}
      </li>
    );
  }
  if (kind === "passport-old" || kind === "passport-ends") {
    return (
      <li>
        <strong>Get a new passport</strong>
      </li>
    );
  }
  return (
    <li>
      <strong>{paper.todo}</strong>
      {country && country !== regionName(query.from) ? <span>{country}</span> : null}
      {kind === "too-old" || kind === "expired" ? <span>The one you have will be too old.</span> : null}
      {stamp || paper.translate ? (
        <span>
          {stamp && paper.translate
            ? stamp.kind === "legalisation"
              ? "Then the legalisation and the translation."
              : "Then the apostille and the translation."
            : stamp
              ? "Then the apostille."
              : "Then the translation, if it is needed."}
        </span>
      ) : null}
    </li>
  );
}

function Source({ id }: { id: FilingSourceId }) {
  const source = filingSources[id];
  return (
    <a href={source.url} target="_blank" rel="noreferrer">
      {source.publisher}
    </a>
  );
}

function Fact({ title, text, source }: { title: string; text: string; source: FilingSourceId }) {
  return (
    <div>
      <h3>{title}</h3>
      <p>
        {text} <Source id={source} />
      </p>
    </div>
  );
}

/** Apostille or legalisation for this passport, and the treaty that may make
 *  it unnecessary. */
function Stamps({ query, check, today }: { query: FilingQuery; check: FolderCheck; today: string }) {
  const own = check.results.map(({ paper }) => (paper.country && paper.country !== query.from ? null : stampFor(paper, query, today))).find(Boolean);
  if (!own) return null;
  const slovak = query.to === "SK";
  return (
    <div>
      <h3>{own.kind === "legalisation" ? "Legalisation" : "Apostille"}</h3>
      <p>
        {own.kind === "legalisation"
          ? "An apostille is not enough for papers from your country. Legalisation goes through the embassy and takes longer."
          : "Official papers from your country need this stamp. The country that issued the paper gives it."}{" "}
        {own.treaty ? null : <Source id={slovak ? "skApplication" : "czStamp"} />}
      </p>
      {own.treaty ? (
        <p>
          A treaty with your country can make it unnecessary, but an office may still ask for it. Ask the embassy before you pay.{" "}
          <Source id={slovak ? "skTreaties" : "czTreaties"} />
        </p>
      ) : null}
    </div>
  );
}

